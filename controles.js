function enhanceOrderControls(form) {
  "use strict";

  if (typeof HTMLElement.prototype.showPopover !== "function") return function () {};

  const paths = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h2m3 0h2"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    previous: '<path d="m14 6-6 6 6 6"/>',
    next: '<path d="m10 6 6 6-6 6"/>'
  };
  const monthFormat = new Intl.DateTimeFormat("pt-BR", {
    month: "long", year: "numeric", timeZone: "UTC"
  });
  const dayFormat = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "full", timeZone: "UTC"
  });

  function icon(name) {
    return '<svg class="order-picker-icon" viewBox="0 0 24 24" aria-hidden="true">' + paths[name] + '</svg>';
  }

  function createButton(className, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    if (label) button.setAttribute("aria-label", label);
    return button;
  }

  function createPanel(field, suffix, className, role) {
    const panel = document.createElement("div");
    panel.id = field.id + suffix;
    panel.className = "order-picker-panel " + className;
    panel.setAttribute("popover", "auto");
    panel.setAttribute("role", role);
    field.after(panel);
    return panel;
  }

  function linkPopover(panel, button, anchor, options) {
    button.setAttribute("popovertarget", panel.id);
    button.setAttribute("aria-controls", panel.id);
    button.setAttribute("aria-haspopup", panel.getAttribute("role"));
    button.setAttribute("aria-expanded", "false");

    function position() {
      if (!panel.matches(":popover-open")) return;
      const rect = anchor.getBoundingClientRect();
      const viewport = document.documentElement;
      const margin = 8;
      const gap = 6;
      const width = Math.min(viewport.clientWidth - 2 * margin, options.maxWidth, Math.max(rect.width, options.minWidth));
      const roomBelow = viewport.clientHeight - rect.bottom - margin - gap;
      const roomAbove = rect.top - margin - gap;
      if (rect.bottom <= 0 || rect.top >= viewport.clientHeight) {
        panel.hidePopover();
        return;
      }
      panel.style.width = width + "px";
      const above = roomBelow < panel.scrollHeight + 2 && roomAbove > roomBelow;
      panel.style.maxHeight = Math.max(0, above ? roomAbove : roomBelow) + "px";
      panel.style.left = Math.max(margin, Math.min(rect.left, viewport.clientWidth - width - margin)) + "px";
      panel.style.top = (above ? rect.top - gap - panel.offsetHeight : rect.bottom + gap) + "px";
      panel.classList.add("is-positioned");
    }

    panel.addEventListener("beforetoggle", function (event) {
      const open = event.newState === "open";
      button.setAttribute("aria-expanded", String(open));
      if (open) options.prepare();
      else {
        panel.classList.remove("is-positioned");
        button.removeAttribute("aria-activedescendant");
      }
    });
    panel.addEventListener("toggle", function (event) {
      if (event.newState !== "open") return;
      position();
      if (panel.matches(":popover-open")) options.opened();
    });
    window.addEventListener("resize", position);
    document.addEventListener("scroll", function (event) {
      if (!panel.contains(event.target)) position();
    }, true);
    return position;
  }

  function changeField(field, value) {
    if (field.value === value) return;
    field.value = value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function selectDropdown(field, minWidth = 192) {
    const label = field.labels[0];
    const button = createButton("order-picker-trigger");
    button.id = field.id + "Picker";
    button.setAttribute("role", "combobox");
    button.innerHTML = "<span></span>" + icon("down");
    const valueLabel = button.firstElementChild;
    field.before(button);
    field.hidden = true;

    const panel = createPanel(field, "Options", "order-select-options", "listbox");
    if (label) {
      label.id = field.id + "Label";
      label.htmlFor = button.id;
      valueLabel.id = field.id + "Value";
      button.setAttribute("aria-labelledby", label.id + " " + valueLabel.id);
      panel.setAttribute("aria-labelledby", label.id);
    } else {
      const name = field.getAttribute("aria-label");
      button.setAttribute("aria-label", name);
      panel.setAttribute("aria-label", name);
    }
    const choices = Array.from(field.options, function (option, index) {
      const choice = document.createElement("div");
      choice.id = field.id + "Option" + index;
      choice.className = "order-select-option";
      choice.setAttribute("role", "option");
      choice.textContent = option.text;
      choice.addEventListener("click", function () { commit(index); });
      panel.append(choice);
      return choice;
    });
    let active = 0;

    function sync() {
      valueLabel.textContent = field.selectedOptions[0]?.text || "Selecione";
      choices.forEach(function (choice, index) {
        choice.setAttribute("aria-selected", String(index === field.selectedIndex));
      });
    }

    function highlight(index) {
      choices[active].classList.remove("is-active");
      active = Math.max(0, Math.min(choices.length - 1, index));
      const choice = choices[active];
      choice.classList.add("is-active");
      button.setAttribute("aria-activedescendant", choice.id);
      choice.scrollIntoView({ block: "nearest" });
    }

    function commit(index) {
      changeField(field, field.options[index].value);
      sync();
      panel.hidePopover();
      button.focus({ preventScroll: true });
    }

    linkPopover(panel, button, button, {
      minWidth, maxWidth: 460,
      prepare: sync,
      opened: function () { highlight(field.selectedIndex); }
    });

    button.addEventListener("keydown", function (event) {
      const open = panel.matches(":popover-open");
      if (open && event.key === "Tab") {
        panel.hidePopover();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!open) panel.showPopover();
        else highlight(active + (event.key === "ArrowDown" ? 1 : -1));
      } else if (open && (event.key === "Home" || event.key === "End")) {
        event.preventDefault();
        highlight(event.key === "Home" ? 0 : choices.length - 1);
      } else if (open && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        commit(active);
      }
    });
    return sync;
  }

  function dateFromParts(year, month, day) {
    const date = new Date(0);
    date.setUTCFullYear(year, month, day);
    return date;
  }

  function today() {
    const now = new Date();
    return dateFromParts(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function iso(date) {
    return date.toISOString().slice(0, 10);
  }

  function parseDate(text) {
    const value = text.trim();
    if (!value) return "";
    const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
    if (!parts) return null;
    const [, day, month, year] = parts.map(Number);
    const date = dateFromParts(year, month - 1, day);
    return year > 0 && date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? iso(date) : null;
  }

  function moveMonths(date, delta) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + delta;
    const lastDay = dateFromParts(year, month + 1, 0).getUTCDate();
    return dateFromParts(year, month, Math.min(date.getUTCDate(), lastDay));
  }

  function dateDropdown(field) {
    const label = field.labels[0];
    const trigger = document.createElement("div");
    trigger.className = "order-picker-trigger order-date-trigger";
    const entry = document.createElement("input");
    entry.type = "text";
    entry.className = "order-date-entry";
    entry.id = field.id + "Entry";
    entry.placeholder = "dd/mm/aaaa";
    entry.autocomplete = "off";
    entry.maxLength = 10;
    label.htmlFor = entry.id;

    const button = createButton("order-picker-icon-button", "Abrir calendário de " + label.textContent.trim().toLowerCase());
    button.innerHTML = icon("calendar");
    trigger.append(entry, button);
    field.before(trigger);
    field.hidden = true;

    const error = document.createElement("p");
    error.id = field.id + "Error";
    error.className = "field-help order-date-error";
    error.setAttribute("role", "status");
    entry.setAttribute("aria-describedby", error.id);
    field.after(error);

    const panel = createPanel(field, "Calendar", "order-calendar", "dialog");
    panel.setAttribute("aria-label", "Calendário de " + label.textContent.trim().toLowerCase());
    panel.innerHTML =
      '<div class="order-calendar-head">' +
        '<button class="order-picker-icon-button" type="button" aria-label="Mês anterior">' + icon("previous") + '</button>' +
        '<div class="order-calendar-month" aria-live="polite"></div>' +
        '<button class="order-picker-icon-button" type="button" aria-label="Próximo mês">' + icon("next") + '</button>' +
      '</div>' +
      '<div class="order-calendar-grid"></div>' +
      '<div class="order-calendar-footer">' +
        '<button class="order-calendar-action" type="button">Limpar</button>' +
        '<button class="order-calendar-action" type="button">Hoje</button>' +
      '</div>';
    const [previous, next, clear, chooseToday] = panel.querySelectorAll("button");
    const monthTitle = panel.querySelector(".order-calendar-month");
    const grid = panel.querySelector(".order-calendar-grid");
    const weekdayRow = document.createElement("div");
    weekdayRow.className = "order-calendar-row";
    weekdayRow.setAttribute("aria-hidden", "true");
    ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].forEach(function (day) {
      const name = document.createElement("span");
      name.className = "order-calendar-weekday";
      name.textContent = day;
      weekdayRow.append(name);
    });
    let active = today();

    function showError(invalid) {
      entry.setAttribute("aria-invalid", String(invalid));
      error.textContent = invalid ? "Digite uma data válida no formato dd/mm/aaaa." : "";
    }

    function sync() {
      entry.value = field.value.split("-").reverse().join("/");
      showError(false);
    }

    function commit(value) {
      changeField(field, value);
      sync();
      panel.hidePopover();
      button.focus({ preventScroll: true });
    }

    function focusDay() {
      grid.querySelector('[tabindex="0"]')?.focus();
    }

    function renderCalendar(date, focus) {
      const year = date.getUTCFullYear();
      if (year < 1 || year > 9999) return;
      active = date;
      const month = active.getUTCMonth();
      const firstDay = dateFromParts(year, month, 1);
      const newTitle = monthFormat.format(firstDay);
      if (newTitle !== monthTitle.textContent) monthTitle.textContent = newTitle;
      const weekStart = 1 - firstDay.getUTCDay();
      const lastDay = dateFromParts(year, month + 1, 0).getUTCDate();
      const weeks = Math.ceil((firstDay.getUTCDay() + lastDay) / 7);
      const selected = field.value;
      const current = iso(today());
      grid.replaceChildren(weekdayRow);
      for (let week = 0; week < weeks; week++) {
        const row = document.createElement("div");
        row.className = "order-calendar-row";
        for (let weekday = 0; weekday < 7; weekday++) {
          const day = dateFromParts(year, month, weekStart + week * 7 + weekday);
          const value = iso(day);
          const dayButton = createButton("order-calendar-day", dayFormat.format(day));
          dayButton.dataset.day = value;
          dayButton.textContent = day.getUTCDate();
          dayButton.tabIndex = day.getTime() === active.getTime() ? 0 : -1;
          dayButton.disabled = day.getUTCFullYear() < 1 || day.getUTCFullYear() > 9999;
          dayButton.setAttribute("aria-pressed", String(value === selected));
          dayButton.classList.toggle("is-other-month", day.getUTCMonth() !== month);
          if (value === current) dayButton.setAttribute("aria-current", "date");
          row.append(dayButton);
        }
        grid.append(row);
      }
      if (panel.matches(":popover-open")) positionCalendar();
      if (focus) focusDay();
    }

    const positionCalendar = linkPopover(panel, button, trigger, {
      minWidth: 286, maxWidth: 350,
      prepare: function () {
        renderCalendar(field.value ? new Date(field.value + "T00:00:00Z") : today(), false);
      },
      opened: focusDay
    });
    previous.addEventListener("click", function () { renderCalendar(moveMonths(active, -1), false); });
    next.addEventListener("click", function () { renderCalendar(moveMonths(active, 1), false); });
    clear.addEventListener("click", function () { commit(""); });
    chooseToday.addEventListener("click", function () { commit(iso(today())); });
    grid.addEventListener("click", function (event) {
      const day = event.target.closest("[data-day]");
      if (day && !day.disabled) commit(day.dataset.day);
    });
    grid.addEventListener("keydown", function (event) {
      const weekday = active.getUTCDay();
      const dayOffsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday };
      if (Object.prototype.hasOwnProperty.call(dayOffsets, event.key)) {
        event.preventDefault();
        renderCalendar(dateFromParts(active.getUTCFullYear(), active.getUTCMonth(), active.getUTCDate() + dayOffsets[event.key]), true);
      } else if (event.key === "PageUp" || event.key === "PageDown") {
        event.preventDefault();
        const direction = event.key === "PageUp" ? -1 : 1;
        renderCalendar(moveMonths(active, direction * (event.shiftKey ? 12 : 1)), true);
      }
    });
    panel.addEventListener("focusout", function (event) {
      if (event.relatedTarget && !panel.contains(event.relatedTarget) && event.relatedTarget !== button) {
        panel.hidePopover();
      }
    });

    function finishEntry() {
      const value = parseDate(entry.value);
      if (value === null) showError(true);
      else {
        changeField(field, value);
        sync();
      }
    }

    entry.addEventListener("input", function (event) {
      event.stopPropagation();
      showError(false);
      const value = parseDate(entry.value);
      if (value !== null) changeField(field, value);
    });
    entry.addEventListener("change", function (event) {
      event.stopPropagation();
    });
    entry.addEventListener("blur", finishEntry);
    entry.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        finishEntry();
      } else if (event.altKey && event.key === "ArrowDown") {
        event.preventDefault();
        button.focus();
        panel.showPopover();
      }
    });
    return sync;
  }

  const sync = [
    dateDropdown(form.elements.orderDate),
    dateDropdown(form.elements.deliveryDate),
    selectDropdown(form.elements.orderStatus),
    selectDropdown(form.elements.discountType, 0),
    selectDropdown(form.elements.deliveryMethod),
    selectDropdown(form.elements.paymentMethod)
  ];
  return function () {
    sync.forEach(function (update) { update(); });
  };
}
