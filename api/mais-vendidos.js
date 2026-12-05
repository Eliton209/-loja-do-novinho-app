const SITE = "https://lojadonovinho.com.br";
const TITLE = "🏆 Os 4 Achadinhos Mais Vendidos da Semana | Loja do Novinho";
const DESCRIPTION = "Os campeões de vendas que todo mundo está comprando! Garimpamos os menores preços no Mercado Livre, Shopee, Magalu e Amazon. Toque para ver a lista completa 👇";
const IMAGE_URL = "https://wsrv.nl/?url=https%3A%2F%2Flojadonovinho.com.br%2Fassets%2Flogo-principal.jpeg&output=jpg&w=1200&h=630&fit=contain&bg=white&q=70";

function escapeAttribute(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function replaceMeta(html, property, value) {
  const tagPattern = new RegExp('<meta\\b(?=[^>]*\\bproperty=["\\\']' + property + '["\\\'])[^>]*>', "i");
  const tag = '<meta property="' + property + '" content="' + escapeAttribute(value) + '">';
  if (tagPattern.test(html)) return html.replace(tagPattern, tag);
  return html.replace(/<head\\b[^>]*>/i, match => match + "\n" + tag);
}

function updateMetadata(source) {
  let html = source.replace(/<title\\b[^>]*>[\\s\\S]*?<\\/title>/i, "<title>" + TITLE + "</title>");
  html = replaceMeta(html, "og:title", TITLE);
  html = replaceMeta(html, "og:description", DESCRIPTION);
  html = replaceMeta(html, "og:image", IMAGE_URL);
  html = replaceMeta(html, "og:url", SITE + "/mais-vendidos");
  return html;
}

module.exports = async function handler(req, res) {
  let html;
  try {
    const response = await fetch("https://lojadonovinho.com.br/");
    if (!response.ok) throw new Error("Home respondeu HTTP " + response.status);
    html = updateMetadata(await response.text());
  } catch (error) {
    console.error("Falha ao buscar a home para /mais-vendidos:", error);
    html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + TITLE +
      '</title><meta property="og:title" content="' + escapeAttribute(TITLE) +
      '"><meta property="og:description" content="' + escapeAttribute(DESCRIPTION) +
      '"><meta property="og:image" content="' + escapeAttribute(IMAGE_URL) +
      '"><meta property="og:url" content="' + SITE +
      '/mais-vendidos"></head><body><a href="' + SITE +
      '/">Ver os achadinhos da Loja do Novinho</a></body></html>';
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.end(html);
};
