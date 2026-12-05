const SITE = "https://lojadonovinho.com.br";
const TITLE = "🏆 Os 4 Achadinhos Mais Vendidos da Semana | Loja do Novinho";
const DESCRIPTION = "Os campeões de vendas que todo mundo está comprando! Garimpamos os menores preços no Mercado Livre, Shopee, Magalu e Amazon. Toque para ver a lista completa 👇";
const IMAGE_URL = "https://wsrv.nl/?url=https%3A%2F%2Flojadonovinho.com.br%2Fassets%2Flogo-principal.jpeg&output=jpg&w=1200&h=630&fit=contain&bg=white&q=70";

function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function replaceMeta(html, property, value) {
  const tag = '<meta property="' + property + '" content="' + escapeAttribute(value) + '">';
  const propertyPattern = new RegExp("\\bproperty\\s*=\\s*['\"]" + property + "['\"]", "i");
  const existingTag = [...html.matchAll(/<meta\b[^>]*>/gi)]
    .find(([candidate]) => propertyPattern.test(candidate));

  if (existingTag) {
    return html.replace(existingTag[0], tag);
  }

  return html.replace(/<\/head>/i, tag + "\n</head>");
}

function updateMetadata(source) {
  let html = source.replace(
    /<title\b[^>]*>[\s\S]*?<\/title>/i,
    "<title>" + TITLE + "</title>"
  );

  if (!/<title\b[^>]*>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<\/head>/i, "<title>" + TITLE + "</title>\n</head>");
  }

  html = replaceMeta(html, "og:title", TITLE);
  html = replaceMeta(html, "og:description", DESCRIPTION);
  html = replaceMeta(html, "og:image", IMAGE_URL);
  html = replaceMeta(html, "og:url", SITE + "/mais-vendidos");

  return html;
}

function fallbackHtml() {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    "<title>" + TITLE + "</title>" +
    '<meta property="og:title" content="' + escapeAttribute(TITLE) + '">' +
    '<meta property="og:description" content="' + escapeAttribute(DESCRIPTION) + '">' +
    '<meta property="og:image" content="' + escapeAttribute(IMAGE_URL) + '">' +
    '<meta property="og:url" content="' + SITE + '/mais-vendidos">' +
    '</head><body><main><h1>' + TITLE + '</h1>' +
    '<p>' + DESCRIPTION + '</p>' +
    '<p><a href="' + SITE + '/?curadoria=mais-vendidos">Ver os quatro achadinhos mais vendidos</a></p>' +
    '</main><script src="/v2/site/app.js" defer></script></body></html>';
}

module.exports = async function handler(req, res) {
  let html;

  try {
    const response = await fetch("https://lojadonovinho.com.br/index.html");
    if (!response.ok) {
      throw new Error("A home respondeu HTTP " + response.status);
    }

    html = updateMetadata(await response.text());
  } catch (error) {
    console.error("Fallback de /mais-vendidos ativado:", error);
    html = fallbackHtml();
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  return res.end(html);
};
