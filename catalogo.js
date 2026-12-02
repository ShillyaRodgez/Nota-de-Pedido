function enhanceProductCatalog(addToOrder) {
  "use strict";

  const catalog = document.getElementById("productCatalog");
  const editor = document.getElementById("catalogEditor");
  if (typeof editor.showModal !== "function") return;

  const storageKey = "rodgez.catalogo.v1";
  const count = document.getElementById("catalogCount");
  const search = document.getElementById("catalogSearch");
  const results = document.getElementById("catalogResults");
  const catalogMessage = document.getElementById("catalogMessage");
  const editorForm = document.getElementById("catalogEditorForm");
  const editorTitle = document.getElementById("catalogEditorTitle");
  const editorError = document.getElementById("catalogEditorError");
  const nameField = document.getElementById("catalogProductName");
  const codeField = document.getElementById("catalogProductCode");
  const priceField = document.getElementById("catalogProductPrice");
  const removeButton = document.getElementById("catalogRemoveProduct");
  const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  let products = readProducts();
  let editingId = null;
  let visibleProducts = [];

  function readProducts() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(stored) ? stored.filter(function (product) {
        return product && typeof product.id === "string" && typeof product.description === "string" &&
          typeof product.code === "string" && typeof product.unitPrice === "string";
      }) : [];
    } catch (error) {
      return [];
    }
  }

  function saveProducts(nextProducts) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextProducts));
      products = nextProducts;
      return true;
    } catch (error) {
      editorError.textContent = "O navegador não conseguiu salvar o catálogo.";
      return false;
    }
  }

  function searchText(value) {
    return value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function parsePrice(value) {
    const amount = value.trim().replace(/^R\$\s*/i, "");
    const brazilian = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/;
    const decimalPoint = /^\d+\.\d{1,2}$/;
    let normalized;
    if (brazilian.test(amount)) normalized = amount.replace(/\./g, "").replace(",", ".");
    else if (decimalPoint.test(amount)) normalized = amount;
    else return null;
    const number = Number(normalized);
    return Number.isSafeInteger(Math.round(number * 100)) ? number.toFixed(2) : null;
  }

  function rowButton(text, label, className, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn " + className;
    button.textContent = text;
    button.setAttribute("aria-label", label);
    button.addEventListener("click", handler);
    return button;
  }

  function productRow(product) {
    const row = document.createElement("li");
    row.className = "catalog-result";
    const summary = document.createElement("div");
    const name = document.createElement("strong");
    const meta = document.createElement("small");
    name.textContent = product.description;
    const price = currency.format(Number(product.unitPrice));
    meta.textContent = product.code ? product.code + " · " + price : price;
    summary.append(name, meta);

    const actions = document.createElement("div");
    actions.className = "catalog-result-actions";
    actions.append(
      rowButton("Editar", "Editar " + product.description, "btn-link", function () { openEditor(product); }),
      rowButton("Adicionar", "Adicionar " + product.description + " ao pedido", "btn-soft", function () { addToOrder(product); })
    );
    row.append(summary, actions);
    return row;
  }

  function render(message = "") {
    const query = searchText(search.value.trim());
    visibleProducts = products.filter(function (product) {
      return searchText(product.description + " " + product.code).includes(query);
    }).sort(function (a, b) {
      return a.description.localeCompare(b.description, "pt-BR");
    });
    count.textContent = products.length === 1 ? "1 produto" : products.length + " produtos";
    if (!products.length) message = message || "Cadastre um produto para preencher mais rápido os próximos pedidos.";
    else if (!visibleProducts.length) message = message || "Nenhum produto encontrado.";
    catalogMessage.textContent = message;
    results.replaceChildren(...visibleProducts.map(productRow));
  }

  function openEditor(product) {
    editingId = product?.id ?? null;
    editorTitle.textContent = product ? "Editar produto" : "Cadastrar produto";
    editorError.textContent = "";
    nameField.value = product?.description ?? "";
    codeField.value = product?.code ?? "";
    priceField.value = product ? product.unitPrice.replace(".", ",") : "";
    nameField.setCustomValidity("");
    priceField.setCustomValidity("");
    removeButton.hidden = !product;
    editor.showModal();
    nameField.focus();
  }

  function finish(message) {
    editor.close();
    search.value = "";
    render(message);
    search.focus({ preventScroll: true });
  }

  editorForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const description = nameField.value.trim();
    const unitPrice = parsePrice(priceField.value);
    if (!description) {
      nameField.setCustomValidity("Informe a descrição do produto.");
      nameField.reportValidity();
      return;
    }
    if (unitPrice === null) {
      priceField.setCustomValidity("Digite um valor válido, como 29,90.");
      priceField.reportValidity();
      return;
    }

    const next = readProducts();
    const position = next.findIndex(function (product) { return product.id === editingId; });
    if (editingId && position === -1) {
      editorError.textContent = "Este produto já foi excluído do catálogo.";
      return;
    }
    const product = {
      id: editingId ?? crypto.getRandomValues(new Uint32Array(2)).join("-"),
      description,
      code: codeField.value.trim(),
      unitPrice
    };
    if (position === -1) next.push(product);
    else next[position] = product;
    if (saveProducts(next)) finish("Produto salvo no catálogo.");
  });

  removeButton.addEventListener("click", function () {
    const next = readProducts();
    const product = next.find(function (entry) { return entry.id === editingId; });
    if (!product || !window.confirm("Excluir “" + product.description + "” do catálogo? Os itens já inseridos nos pedidos serão mantidos.")) return;
    if (saveProducts(next.filter(function (entry) { return entry.id !== editingId; }))) {
      finish("Produto excluído do catálogo.");
    }
  });

  nameField.addEventListener("input", function () { nameField.setCustomValidity(""); });
  priceField.addEventListener("input", function () { priceField.setCustomValidity(""); });
  document.getElementById("catalogEditorClose").addEventListener("click", function () { editor.close(); });
  document.getElementById("catalogNewProduct").addEventListener("click", function () { openEditor(); });
  search.addEventListener("input", function () { render(); });
  search.addEventListener("keydown", function (event) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (search.value.trim() && visibleProducts.length === 1) addToOrder(visibleProducts[0]);
  });
  window.addEventListener("storage", function (event) {
    if (event.key !== storageKey && event.key !== null) return;
    products = readProducts();
    render();
  });
  render();
  catalog.hidden = false;
}
