const SITE = "https://lojadonovinho.com.br";
const TITLE = "🏆 Os 4 Achadinhos Mais Vendidos da Semana | Loja do Novinho";
const DESCRIPTION = "Os campeões de vendas que todo mundo está comprando! Garimpamos os menores preços no Mercado Livre, Shopee, Magalu e Amazon. Toque para ver a lista completa 👇";
const IMAGE_URL = SITE + "/api/og-mais-vendidos";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[character]));
}

function replaceMeta(html, property, value) {
  const pattern = new RegExp('<meta\\b(?=[^>]*\\bproperty=["\\']' + property + '["\\'])[^>]*>', "i");
  const replacement = '<meta property="' + property + '" content="' + escapeHtml(value) + '">';
  if (pattern.test(html)) return html.replace(pattern, replacement);
  return html.replace(/<\/head>/i, replacement + "\n</head>");
}

module.exports = async function handler(req, res) {
  try {
    const resHtml = await fetch(SITE);
    if (!resHtml.ok) throw new Error("A página inicial respondeu HTTP " + resHtml.status);
    let html = await resHtml.text();
    html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, "<title>" + escapeHtml(TITLE) + "</title>");
    html = replaceMeta(html, "og:title", TITLE);
    html = replaceMeta(html, "og:description", DESCRIPTION);
    html = replaceMeta(html, "og:image", IMAGE_URL);
    html = replaceMeta(html, "og:url", SITE + "/mais-vendidos");
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.end(html);
  } catch (error) {
    console.error("Falha ao montar HTML de /mais-vendidos:", error);
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end("Não foi possível carregar a página Mais Vendidos.");
  }
};
