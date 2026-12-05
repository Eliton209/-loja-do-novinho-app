// Loja do Novinho — V2 isolada.
// Consulta o catálogo Wix apenas por leitura pública; nenhuma operação de escrita é usada.
const categories = [
  { name: "Eletrônicos", icon: "📱", subtitle: "Celulares e tecnologia" },
  { name: "Casa, móveis e decoração", icon: "🏠", subtitle: "Conforto para seu espaço" },
  { name: "Cama, mesa e banho", icon: "🛁", subtitle: "Cuidados e utilidades" },
  { name: "Cozinha", icon: "🍳", subtitle: "Praticidade no dia a dia" },
  { name: "Informática", icon: "💻", subtitle: "Tecnologia e produtividade" },
  { name: "Acessórios", icon: "⌚", subtitle: "Itens para todos os estilos" },
  { name: "Moda", icon: "👕", subtitle: "Estilo e novidades" },
  { name: "Ofertas", icon: "🏷️", subtitle: "Achadinhos e oportunidades" },
  { name: "Brinquedos e Diversão", icon: "🧸", subtitle: "Brincadeiras para todas as idades" }
];

const categoryList = document.querySelector("#category-list");
const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#search-input");
const productsTitle = document.querySelector("#products-title");
const resultCount = document.querySelector("#result-count");
const installButton = document.querySelector("#install-app");

let activeCategory = "";
let deferredInstallPrompt = null;
let products = [];
let catalogReady = false;
let activeSearch = "";
let activeQuickFilter = "";

const METRICS_ENDPOINT = "https://cwnkpbwnexzulutpnnoq.supabase.co/functions/v1/store-event-tracking-v2";
const METRICS_SOURCE = "storefront_v2";
const DEVICE_TOKEN_KEY = "ldn_metrics_device_v1";

function getMetricsDeviceToken() {
  try {
    let token = localStorage.getItem(DEVICE_TOKEN_KEY);
    if (!token) {
      token = crypto.randomUUID();
      localStorage.setItem(DEVICE_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return "";
  }
}

function trackStoreEvent(eventType, source = METRICS_SOURCE, details = {}) {
  const deviceToken = getMetricsDeviceToken();
  if (!deviceToken) return;
  fetch(METRICS_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      event_type: eventType,
      source,
      device_token: deviceToken,
      path: location.pathname + location.hash,
      ...details
    }),
    keepalive: true
  }).catch(() => {});
}

const isStandaloneApp = window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
trackStoreEvent("store_open", isStandaloneApp ? "app" : METRICS_SOURCE);
document.addEventListener("click", event => {
  const productCard = event.target.closest(".product-card-clickable");
  const link = event.target.closest("a");
  if (link?.href) {
    let destination;
    try { destination = new URL(link.href); } catch { return; }
    if (destination.origin === location.origin) return;
    if (destination.hostname === "chat.whatsapp.com" || destination.hostname.endsWith("whatsapp.com")) return;
  }
  if (productCard) {
    trackStoreEvent("product_open", isStandaloneApp ? "app" : METRICS_SOURCE, {
      niche: productCard.dataset.niche || activeCategory || "",
      product: productCard.dataset.productName || productCard.querySelector("h3")?.textContent || ""
    });
  } else if (link && (link.rel.includes("sponsored") || link.classList.contains("buy") || link.classList.contains("platform-niche"))) {
    trackStoreEvent("enter_store_click");
  }
});


function renderCategories() {
  categoryList.replaceChildren();
  categories.forEach(({ name, icon, subtitle }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "category-card";
    button.dataset.category = name;
    button.setAttribute("aria-pressed", "false");

    const iconElement = document.createElement("span");
    iconElement.className = "category-icon";
    iconElement.setAttribute("aria-hidden", "true");
    iconElement.textContent = icon;

    const textGroup = document.createElement("span");
    textGroup.className = "category-text";

    const label = document.createElement("span");
    label.className = "category-name";
    label.textContent = name;

    const description = document.createElement("small");
    description.className = "category-description";
    description.textContent = subtitle;

    textGroup.append(label, description);
    button.append(iconElement, textGroup);
    button.addEventListener("click", () => setActiveCategory(name));
    categoryList.append(button);
  });
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function categoryTokens(value) {
  return normalize(value).split(" ").filter(token => token && !["e", "de", "da", "do", "das", "dos"].includes(token));
}

function categoryMatches(product, category) {
  const productTokens = categoryTokens(product.category);
  const selectedTokens = categoryTokens(category);
  if (!productTokens.length || !selectedTokens.length) return false;
  const overlap = selectedTokens.filter(token => productTokens.includes(token)).length;
  // Compara os termos relevantes da categoria, tolerando pontuação, acentos,
  // conectivos e pequenas variações usadas no cadastro do catálogo.
  return overlap === selectedTokens.length || overlap === productTokens.length ||
    overlap / Math.min(productTokens.length, selectedTokens.length) >= 0.75;
}

function productMatchesSearch(product, term) {
  const normalizedTerm = normalize(term);
  if (!normalizedTerm) return true;
  const haystack = normalize([product.title, product.description, product.platform].join(" "));
  return haystack.includes(normalizedTerm);
}

function categoryNameMatchesSearch(category, term) {
  const normalizedTerm = normalize(term);
  return Boolean(normalizedTerm) && normalize(category).includes(normalizedTerm);
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function makeProductCardClickable(card, affiliateUrl) {
  if (!affiliateUrl) return;
  card.classList.add("product-card-clickable");
  card.setAttribute("role", "link");
  card.setAttribute("tabindex", "0");
  card.setAttribute("aria-label", "Abrir oferta: " + String(card.querySelector("h3")?.textContent || "produto"));
  const openOffer = () => window.open(affiliateUrl, "_blank", "noopener,noreferrer");
  card.addEventListener("click", event => {
    // O botão "Ver oferta" já é um link real; evita abrir duas abas.
    if (event.target.closest("a, button")) return;
    openOffer();
  });
  card.addEventListener("keydown", event => {
    if (event.target !== card || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    openOffer();
  });
}

function formatPrice(value) {
  if (value === undefined || value === null || String(value).trim() === "") return "";
  const raw = String(value).trim();
  if (/^R\$/i.test(raw)) return raw;
  const numeric = Number(raw.replace(/[^0-9,.-]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(numeric) && numeric > 0
    ? numeric.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    : raw;
}

function setupProductAdvance(grid, controlsId, itemCount) {
  const controls = document.querySelector("#" + controlsId);
  if (!controls) return;
  controls.hidden = itemCount < 2;
  controls.querySelectorAll("button").forEach(button => {
    button.onclick = () => {
      const card = grid.querySelector(".product-card");
      if (!card) return;
      const direction = button.dataset.direction === "previous" ? -1 : 1;
      grid.scrollBy({
        left: (card.getBoundingClientRect().width + 18) * direction,
        behavior: "smooth"
      });
    };
  });
}

// Produtos ficam parados; o cliente navega manualmente pelo deslize ou pelos botões.
function activateProductMarquee(grid, controlsId) {
  grid.classList.remove("product-marquee");
  grid.style.removeProperty("--marquee-duration");
  setupProductAdvance(grid, controlsId, grid.querySelectorAll(".product-card").length);
}

function parseProductPrice(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : NaN;
  }
  if (value === undefined || value === null || String(value).trim() === "") return NaN;
  const raw = String(value).trim().replace(/[^\d,.-]/g, "");
  let normalized = raw;
  if (raw.includes(",")) {
    normalized = raw.replace(/\./g, "").replace(",", ".");
  } else if (/\.\d{3}$/.test(raw)) {
    normalized = raw.replace(/\./g, "");
  }
  const price = Number(normalized);
  return Number.isFinite(price) && price > 0 ? price : NaN;
}

function getProductPrice(product) {
  const savedPrice = parseProductPrice(product.price);
  if (Number.isFinite(savedPrice)) return savedPrice;
  // Muitos anúncios do catálogo trazem o preço no próprio título, sem preencher
  // o campo price. Usa o valor final após "R$" como alternativa de leitura.
  const matches = [...String(product.title || "").matchAll(/R\$\s*([\d.]+(?:,\d{1,2})?)/gi)];
  return matches.length ? parseProductPrice(matches[matches.length - 1][1]) : NaN;
}

function isPhoneUnder900(product) {
  const title = normalize(product.title);
  const category = normalize(product.category);
  const belongsToElectronics = category.includes("eletronicos");
  const phone = /\b(smartphone|celular|telefone|moto g\d|galaxy [a-z]?\d|iphone)\b/.test(title);
  const accessory = /(?:^| )(power bank|capa|pelicula|suporte|carregador|fone|acessorio|bateria externa|display avulso|tela avulsa)(?: |$)/.test(title);
  const price = getProductPrice(product);
  return belongsToElectronics && phone && !accessory && Number.isFinite(price) && price <= 900;
}

function renderProducts() {
  const categoryMode = Boolean(activeCategory);
  const quickMode = activeQuickFilter === "phones-under-900";
  const grid = document.querySelector(quickMode ? "#quick-phones-grid" : (categoryMode ? "#category-product-grid" : "#product-grid"));
  const section = document.querySelector("#vitrine");
  const count = document.querySelector(quickMode ? "#quick-phones-count" : (categoryMode ? "#category-result-count" : "#result-count"));
  if (!grid || !section || !count) return;

  // O filtro rápido consulta todos os produtos publicados, sem depender
  // do texto usado no campo de categoria do cadastro Wix.
  let visible = quickMode
    ? products.filter(isPhoneUnder900)
    : products.filter(product => !activeCategory || categoryMatches(product, activeCategory));

  // ETAPA 2: depois de identificar e abrir o nicho, procura o termo somente
  // dentro dos produtos daquele nicho. Se o termo foi o próprio nome do nicho
  // (ex.: "cama"), exibe os produtos do nicho em vez de esconder todos.
  if (activeSearch && activeCategory) {
    // Mantém somente os produtos que realmente correspondem à busca.
    // Não volta a exibir todo o nicho quando nenhum produto combina.
    visible = visible.filter(product => productMatchesSearch(product, activeSearch));
  } else if (activeSearch) {
    visible = products.filter(product => productMatchesSearch(product, activeSearch));
  }

  const categoryView = document.querySelector("#category-view");
  categoryView.hidden = !categoryMode;
  const quickModal = document.querySelector("#quick-phones-modal");
  const quickButton = document.querySelector("#quick-phones-filter");
  const quickActions = document.querySelector("#category-quick-actions");
  if (quickModal) quickModal.hidden = !quickMode;
  if (quickButton) quickButton.setAttribute("aria-expanded", String(quickMode));
  if (quickActions) quickActions.hidden = normalize(activeCategory) !== "eletronicos";
  document.body.classList.toggle("category-open", categoryMode);
  section.hidden = categoryMode || !activeSearch;
  if (categoryMode) document.querySelector("#category-products-title").textContent = activeCategory;
  else productsTitle.textContent = activeSearch ? "Resultados da busca" : "Vitrine";
  count.textContent = catalogReady
    ? visible.length + " produto(s)"
    : "Carregando catálogo…";
  grid.replaceChildren();

  if (!catalogReady) {
    const state = document.createElement("div");
    state.className = "catalog-state";
    state.textContent = "Conectando ao catálogo publicado da Loja do Novinho…";
    grid.append(state);
    return;
  }

  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "catalog-state";
    empty.textContent = activeQuickFilter
      ? "No momento, não encontramos celulares publicados por até R$ 900. Confira novamente em breve."
      : "Nenhum produto encontrado nesta categoria ou busca.";
    grid.append(empty);
    return;
  }

  for (const product of visible) {
    const card = document.createElement("article");
    card.className = "product-card";
    card.dataset.productName = String(product.title || "Produto").slice(0, 180);
    card.dataset.niche = String(product.category || activeCategory || "").slice(0, 120);

    const imageUrl = safeHttpsUrl(product.imageUrl);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = String(product.title || "Produto da Loja do Novinho");
      image.loading = "lazy";
      image.decoding = "async";
      card.append(image);
    } else {
      const placeholder = document.createElement("div");
      placeholder.className = "product-placeholder";
      placeholder.textContent = "🛍️";
      card.append(placeholder);
    }

    const body = document.createElement("div");
    body.className = "product-body";

    const platform = document.createElement("span");
    platform.className = "platform";
    platform.textContent = String(product.platform || "Loja parceira");

    const title = document.createElement("h3");
    title.textContent = String(product.title || "Produto");

    body.append(platform, title);

    const salesLabel = product.salesLabel ||
      CURATED_BEST_SELLERS.find(reference => safeHttpsUrl(product.affiliateUrl) === reference.url)?.sales || "";
    if (salesLabel) {
      const proof = document.createElement("div");
      proof.className = "curated-proof";
      const salesBadge = document.createElement("span");
      salesBadge.className = "curated-sales-badge";
      salesBadge.textContent = salesLabel;
      proof.append(salesBadge);
      body.append(proof);
    }

    const numericPrice = getProductPrice(product);
    const price = Number.isFinite(numericPrice)
      ? numericPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : formatPrice(product.price);
    if (price) {
      const priceElement = document.createElement("p");
      priceElement.className = "price";
      priceElement.textContent = price;
      body.append(priceElement);
    }

    const description = document.createElement("p");
    description.className = "desc";
    description.textContent = String(product.description || "Confira detalhes e disponibilidade na loja parceira.");
    body.append(description);

    const affiliateUrl = safeHttpsUrl(product.affiliateUrl);
    makeProductCardClickable(card, affiliateUrl);
    if (affiliateUrl) {
      const link = document.createElement("a");
      link.className = "buy";
      link.href = affiliateUrl;
      link.target = "_blank";
      link.rel = "sponsored nofollow noopener";
      link.textContent = "Ver oferta";
      body.append(link);
    }

    card.append(body);
    grid.append(card);
  }
  activateProductMarquee(grid, categoryMode ? "category-product-controls" : "product-controls");
}


// Referências verificadas nas páginas públicas dos anúncios do Mercado Livre em 05/12/2026.
// Curadoria seletiva: no máximo dois produtos por categoria, sem números estimados.
const CURATED_BEST_SELLERS = [
  { url: "https://meli.la/1DPW2jL", sales: "Mais de 100 mil vendidos", rating: "4,8/5" },
  { url: "https://meli.la/2r75ps6", sales: "Mais de 100 mil vendidos", rating: "4,9/5" },
  { url: "https://meli.la/1x7LCKa", sales: "Mais de 50 mil vendidos", rating: "4,9/5" },
  { url: "https://meli.la/13cUePV", sales: "Mais de 50 mil vendidos", rating: "4,6/5" },
  { url: "https://meli.la/1c5v6az", sales: "Mais de 10 mil vendidos", rating: "4,9/5" },
  { url: "https://meli.la/1ahqofW", sales: "Mais de 10 mil vendidos", rating: "4,8/5" },
  { url: "https://meli.la/1Y4sFrP", sales: "Mais de 10 mil vendidos", rating: "4,9/5" },
  { url: "https://meli.la/1Bwg62w", sales: "Mais de 10 mil vendidos", rating: "4,9/5" },
  { url: "https://meli.la/2QD1JLY", sales: "Mais de 10 mil vendidos", rating: "4,9/5" },
  { url: "https://meli.la/2J5UMA9", sales: "Mais de 10 mil vendidos", rating: "4,5/5" },
  { url: "https://meli.la/32JJ6dr", sales: "Mais de 10 mil vendidos", rating: "4,8/5" }
];

function parseSalesCount(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return 0;
  const normalized = raw.replace(/,/g, ".");
  const withUnit = normalized.match(/(\d+(?:\.\d+)?)\s*(milh(?:ão|ao|ões|oes)|mil|k)\b/i);
  if (withUnit) {
    const amount = Number(withUnit[1]);
    const unit = withUnit[2].toLowerCase();
    return Math.round(amount * (unit.startsWith("milh") ? 1000000 : 1000));
  }
  const digits = raw.match(/\d[\d.,]*/);
  if (!digits) return 0;
  const valueText = digits[0];
  const count = valueText.includes(",")
    ? Number(valueText.replace(/\./g, "").replace(",", "."))
    : Number(valueText.replace(/[.,]/g, ""));
  return Number.isFinite(count) ? Math.round(count) : 0;
}

function getBestSellingCuratedProducts(items) {
  const fallbackByUrl = new Map(CURATED_BEST_SELLERS.map(reference => [reference.url, reference]));
  const eligible = items
    .filter(product => normalize(product.platform).includes("mercado livre"))
    .map(product => {
      const url = safeHttpsUrl(product.affiliateUrl);
      const reference = fallbackByUrl.get(url) || {};
      const salesLabel = product.salesLabel || reference.sales || "";
      const salesCount = parseSalesCount(salesLabel);
      return { product, reference, salesLabel, salesCount };
    })
    .filter(item => item.salesCount >= 10000)
    .sort((a, b) => b.salesCount - a.salesCount);

  // Mantém no máximo dois destaques por categoria e deixa os maiores
  // números de vendas ocuparem as vagas automaticamente.
  const categoryCounts = new Map();
  const selected = [];
  for (const item of eligible) {
    const category = normalize(item.product.category) || "outros";
    const count = categoryCounts.get(category) || 0;
    if (count >= 2) continue;
    categoryCounts.set(category, count + 1);
    selected.push(item);
  }
  return selected;
}

function renderCuradoria() {
  const section = document.querySelector("#curadoria-mercado-livre");
  const grid = document.querySelector("#curated-grid");
  if (!section || !grid) return;

  const featured = getBestSellingCuratedProducts(products);
  section.hidden = !catalogReady || featured.length === 0;
  grid.replaceChildren();
  if (!catalogReady || !featured.length) return;

  for (const { product, reference } of featured) {
    const card = document.createElement("article");
    card.className = "product-card";
    card.dataset.productName = String(product.title || "Produto").slice(0, 180);
    card.dataset.niche = String(product.category || "").slice(0, 120);

    const imageUrl = safeHttpsUrl(product.imageUrl);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = String(product.title || "Produto do Mercado Livre");
      image.loading = "lazy";
      image.decoding = "async";
      card.append(image);
    } else {
      const placeholder = document.createElement("div");
      placeholder.className = "product-placeholder";
      placeholder.textContent = "🛍️";
      card.append(placeholder);
    }

    const body = document.createElement("div");
    body.className = "product-body";
    const platform = document.createElement("span");
    platform.className = "platform";
    platform.textContent = String(product.platform || "Loja parceira");
    const title = document.createElement("h3");
    title.textContent = String(product.title || "Produto");
    body.append(platform, title);
    const salesLabel = product.salesLabel || reference.sales || "";
    if (salesLabel) {
      const proof = document.createElement("div");
      proof.className = "curated-proof";
      const salesBadge = document.createElement("span");
      salesBadge.className = "curated-sales-badge";
      salesBadge.textContent = salesLabel;
      proof.append(salesBadge);
      body.append(proof);
    }

    const numericPrice = getProductPrice(product);
    const price = Number.isFinite(numericPrice)
      ? numericPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : formatPrice(product.price);
    if (price) {
      const priceElement = document.createElement("p");
      priceElement.className = "price";
      priceElement.textContent = price;
      body.append(priceElement);
    }
    const description = document.createElement("p");
    description.className = "desc";
    description.textContent = String(product.description || "Confira detalhes e disponibilidade na loja parceira.");
    body.append(description);

    const affiliateUrl = safeHttpsUrl(product.affiliateUrl);
    makeProductCardClickable(card, affiliateUrl);
    if (affiliateUrl) {
      const link = document.createElement("a");
      link.className = "buy";
      link.href = affiliateUrl;
      link.target = "_blank";
      link.rel = "sponsored nofollow noopener";
      link.textContent = "Ver oferta";
      body.append(link);
    }
    card.append(body);
    grid.append(card);
  }
  activateProductMarquee(grid, "curated-controls");
}

function closeCategoryView() {
  activeCategory = "";
  activeSearch = "";
  activeQuickFilter = "";
  searchInput.value = "";
  categoryList.querySelectorAll("button").forEach(button => {
    button.setAttribute("aria-pressed", "false");
  });
  document.body.classList.remove("category-open", "returned-to-categories");
  renderProducts();
  // Retorna direto ao título e aos nichos, sem animar a passagem pelo banner.
  requestAnimationFrame(() => {
    document.querySelector("#categories-title").scrollIntoView({ behavior: "instant", block: "start" });
  });
}

function registerCategoryHistory() {
  if (!history.state?.ldnCategoryOpen) {
    history.pushState({ ldnCategoryOpen: true }, "", "#nicho");
  }
}

function setActiveCategory(category) {
  registerCategoryHistory();
  document.body.classList.remove("returned-to-categories");
  activeCategory = category;
  trackStoreEvent("niche_open", isStandaloneApp ? "app" : METRICS_SOURCE, { niche: category });
  activeSearch = "";
  activeQuickFilter = "";
  const quickButton = document.querySelector("#quick-phones-filter");
  if (quickButton) {
    quickButton.setAttribute("aria-pressed", "false");
    quickButton.innerHTML = '<span aria-hidden="true">📱</span> Celulares até R$ 900';
  }
  searchInput.value = "";
  categoryList.querySelectorAll("button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.category === activeCategory));
  });
  renderProducts();
  // Ao abrir um nicho, reposiciona a tela no topo da página de produtos.
  // Isso evita manter a rolagem antiga da lista de categorias após ocultá-la.
  // Espera o layout do nicho estabilizar antes de posicionar a tela.
  const scrollToCategoryProducts = () => {
    const categoryView = document.querySelector("#category-view");
    if (!categoryView || categoryView.hidden) return;
    const top = categoryView.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: Math.max(0, top - 12), behavior: "instant" });
  };
  requestAnimationFrame(() => {
    requestAnimationFrame(scrollToCategoryProducts);
    window.setTimeout(scrollToCategoryProducts, 350);
  });
}

document.querySelector("#quick-phones-filter").addEventListener("click", () => {
  activeQuickFilter = "phones-under-900";
  activeSearch = "";
  searchInput.value = "";
  renderProducts();
});
document.querySelector("#close-quick-phones").addEventListener("click", () => {
  activeQuickFilter = "";
  renderProducts();
});
document.querySelector("#quick-phones-modal").addEventListener("click", event => {
  if (event.target.matches("[data-close-quick-filter]")) {
    activeQuickFilter = "";
      renderProducts();
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && activeQuickFilter) {
    activeQuickFilter = "";
      renderProducts();
  }
});

document.querySelector("#back-to-categories").addEventListener("click", () => {
  if (history.state?.ldnCategoryOpen) {
    history.back();
    return;
  }
  closeCategoryView();
});

window.addEventListener("popstate", () => {
  if (activeCategory) closeCategoryView();
});

searchForm.addEventListener("submit", event => {
  activeQuickFilter = "";
  const quickButton = document.querySelector("#quick-phones-filter");
  if (quickButton) {
    quickButton.setAttribute("aria-pressed", "false");
    quickButton.innerHTML = '<span aria-hidden="true">📱</span> Celulares até R$ 900';
  }
  event.preventDefault();
  activeSearch = searchInput.value.trim();
  activeCategory = "";

  if (activeSearch && catalogReady) {
    // ETAPA 1: identifica o nicho a partir do próprio termo pesquisado ou
    // da categoria dos produtos cujo nome/descrição corresponde à pesquisa.
    const directCategory = categories.find(category => categoryNameMatchesSearch(category.name, activeSearch));
    const productMatches = products.filter(product => productMatchesSearch(product, activeSearch));
    const categoryCounts = categories
      .map(category => ({
        name: category.name,
        count: productMatches.filter(product => categoryMatches(product, category.name)).length
      }))
      .filter(item => item.count > 0)
      .sort((a, b) => b.count - a.count);

    if (directCategory) {
      activeCategory = directCategory.name;
    } else if (categoryCounts.length) {
      activeCategory = categoryCounts[0].name;
    }
    if (activeCategory) registerCategoryHistory();
  }

  categoryList.querySelectorAll("button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.category === activeCategory));
  });

  const feedback = document.querySelector("#search-feedback");
  // A busca só é considerada encontrada quando há produto correspondente.
  // Reconhecer o nome do nicho serve para filtrar, mas não substitui o produto.
  const hasMatches = activeSearch
    ? products.some(product => productMatchesSearch(product, activeSearch))
    : Boolean(activeCategory);

  if (activeSearch && catalogReady && !hasMatches) {
    // Sem resultados: mensagem junto à busca, sem deslocar a página.
    feedback.textContent = "Não encontramos esse produto. Tente outro nome.";
    feedback.hidden = false;
    document.querySelector("#vitrine").hidden = true;
    document.querySelector("#category-view").hidden = true;
    return;
  }

  feedback.hidden = true;
  renderProducts();

  if (activeCategory) {
    document.querySelector("#category-view").scrollIntoView({ behavior: "smooth", block: "start" });
  }
});

searchInput.addEventListener("input", () => {
  if (!searchInput.value.trim()) {
    activeSearch = "";
    document.querySelector("#search-feedback").hidden = true;
    document.querySelector("#vitrine").hidden = false;
    renderProducts();
  }
});

// O botão fica oculto somente quando a vitrine já está instalada (standalone).
const standaloneDisplayMode = window.matchMedia("(display-mode: standalone)");

function syncInstallButtonVisibility() {
  const isStandalone = standaloneDisplayMode.matches || window.navigator.standalone === true;
  installButton.hidden = isStandalone;
}

syncInstallButtonVisibility();
standaloneDisplayMode.addEventListener?.("change", syncInstallButtonVisibility);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  syncInstallButtonVisibility();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  installButton.hidden = true;
  trackStoreEvent("install_confirmed", "app");
});

function isIOSDevice() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isSafariOnIOS() {
  const ua = navigator.userAgent;
  return /Safari/i.test(ua) &&
    !/(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA|FBAN|FBAV|Instagram|Line|MicroMessenger)/i.test(ua);
}

function showIOSInstallGuide() {
  let dialog = document.querySelector("#ios-install-guide");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "ios-install-guide";
    dialog.setAttribute("aria-labelledby", "ios-install-title");
    dialog.innerHTML = `
      <style>
        #ios-install-guide { width: min(92vw, 430px); max-width: 430px; max-height: 88vh; overflow: auto; padding: 0; border: 0; border-radius: 22px; color: #123b73; box-shadow: 0 20px 60px rgba(0,25,65,.28); font-family: inherit; }
        #ios-install-guide::backdrop { background: rgba(5,22,48,.62); }
        #ios-install-guide .ios-guide-content { padding: 24px 21px 20px; }
        #ios-install-guide h2 { margin: 0 34px 9px 0; color: #123b73; font-size: 1.28rem; line-height: 1.25; }
        #ios-install-guide p { margin: 0 0 15px; line-height: 1.5; color: #385675; font-size: .96rem; }
        #ios-install-guide ol { display: grid; gap: 12px; margin: 16px 0 18px; padding: 0; list-style: none; }
        #ios-install-guide li { display: grid; grid-template-columns: 34px 1fr; gap: 10px; align-items: start; line-height: 1.45; font-size: .94rem; }
        #ios-install-guide .ios-step { display: grid; width: 30px; height: 30px; place-items: center; border-radius: 50%; background: #e8f2ff; color: #123b73; font-weight: 800; }
        #ios-install-guide .ios-guide-close { position: absolute; top: 13px; right: 14px; width: 34px; height: 34px; border: 0; border-radius: 50%; background: #eef4fb; color: #123b73; font-size: 1.35rem; cursor: pointer; }
        #ios-install-guide .ios-guide-action { display: block; width: 100%; min-height: 46px; margin-top: 10px; padding: 11px 15px; border: 0; border-radius: 999px; background: #123b73; color: white; font: inherit; font-weight: 750; cursor: pointer; }
        #ios-install-guide .ios-guide-secondary { background: #edf4fc; color: #123b73; }
        #ios-install-guide .ios-guide-note { margin-top: 13px; font-size: .82rem; color: #61758b; }
      </style>
      <div class="ios-guide-content">
        <button class="ios-guide-close" type="button" aria-label="Fechar">×</button>
        <h2 id="ios-install-title">Instale a Loja do Novinho no iPhone</h2>
        <p id="ios-install-intro"></p>
        <ol id="ios-install-steps">
          <li><span class="ios-step">1</span><span>Toque em <strong>Compartilhar</strong> — o ícone de um quadrado com uma seta para cima.</span></li>
          <li><span class="ios-step">2</span><span>Na lista de opções, toque em <strong>Adicionar à Tela de Início</strong>. Se necessário, role a lista para baixo.</span></li>
          <li><span class="ios-step">3</span><span>Confirme tocando em <strong>Adicionar</strong>, no canto superior.</span></li>
        </ol>
        <p class="ios-guide-note">O ícone da Loja do Novinho ficará na tela inicial do iPhone, como um aplicativo.</p>
        <button class="ios-guide-action" id="ios-guide-done" type="button">Entendi</button>
        <button class="ios-guide-action ios-guide-secondary" id="ios-guide-copy" type="button" hidden>Copiar endereço da loja</button>
      </div>`;
    document.body.appendChild(dialog);
    dialog.querySelector(".ios-guide-close").addEventListener("click", () => dialog.close());
    dialog.querySelector("#ios-guide-done").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.querySelector("#ios-guide-copy").addEventListener("click", async event => {
      const button = event.currentTarget;
      const address = window.location.href;
      try {
        await navigator.clipboard.writeText(address);
      } catch (_) {
        const field = document.createElement("textarea");
        field.value = address;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        try { document.execCommand("copy"); } catch (_) {}
        field.remove();
      }
      button.textContent = "Endereço copiado! Abra o Safari e cole o link.";
    });
  }

  const usingSafari = isSafariOnIOS();
  const intro = dialog.querySelector("#ios-install-intro");
  const steps = dialog.querySelector("#ios-install-steps");
  const copyButton = dialog.querySelector("#ios-guide-copy");
  const doneButton = dialog.querySelector("#ios-guide-done");

  if (usingSafari) {
    intro.textContent = "Você já está no Safari. Siga estes três passos para colocar a loja na tela inicial:";
    steps.hidden = false;
    copyButton.hidden = true;
    doneButton.textContent = "Entendi";
  } else {
    intro.textContent = "Para instalar no iPhone, primeiro abra este mesmo endereço no Safari. Toque abaixo para copiar o link e depois cole-o na barra de endereço do Safari:";
    steps.hidden = true;
    copyButton.hidden = false;
    copyButton.textContent = "Copiar endereço da loja";
    doneButton.textContent = "Fechar";
  }

  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

installButton.addEventListener("click", async () => {
  if (isIOSDevice()) {
    showIOSInstallGuide();
    return;
  }
  if (!deferredInstallPrompt) {
    resultCount.textContent = "Para instalar, abra o menu do navegador e escolha “Adicionar à tela inicial” ou “Instalar aplicativo”.";
    return;
  }
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  try {
    await promptEvent.prompt();
    await promptEvent.userChoice;
  } finally {
    syncInstallButtonVisibility();
  }
});

renderCategories();
renderProducts();

import("./catalog.js")
  .then(({ loadPublishedProducts }) => loadPublishedProducts())
  .then(items => {
    products = items;
    catalogReady = true;
    renderProducts();
    renderCuradoria();
  })
  .catch(error => {
    catalogReady = true;
    const grid = document.querySelector("#product-grid");
    const state = document.createElement("div");
    state.className = "catalog-state";
    state.textContent = "Não foi possível carregar o catálogo agora. Tente novamente mais tarde.";
    grid.replaceChildren(state);
    renderCuradoria();
    console.error("Falha na leitura do catálogo Wix:", error);
  });

// Registra o service worker na raiz para controlar a vitrine e permitir o modo instalado.
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(error => {
      console.warn("Não foi possível registrar o service worker:", error);
    });
  });
}
