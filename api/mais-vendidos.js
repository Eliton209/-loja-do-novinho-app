import { readFileSync } from "node:fs";

const SITE = "https://lojadonovinho.com.br";
const TITLE = "🏆 Os 4 Achadinhos Mais Vendidos da Semana | Loja do Novinho";
const DESCRIPTION = "Os campeões de vendas que todo mundo está comprando! Garimpamos os menores preços no Mercado Livre, Shopee, Magalu e Amazon. Toque para ver a lista completa 👇";
const IMAGE_URL = SITE + "/api/og-mais-vendidos";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

function replaceOpenGraphTag(html, property, value) {
  const escapedProperty = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp('<meta\\b(?=[^>]*\\bproperty=["\\']' + escapedProperty + '["\\'])[^>]*>', "i");
  const replacement = '<meta property="' + property + '" content="' + escapeHtml(value) + '">';
  if (pattern.test(html)) return html.replace(pattern, replacement);
  return html.replace(/<\\/head>/i, replacement + "\\n</head>");
}

export default function handler(req, res) {
  try {
    let html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    html = html.replace(/<title\\b[^>]*>[\\s\\S]*?<\\/title>/i, "<title>" + escapeHtml(TITLE) + "</title>");
    html = replaceOpenGraphTag(html, "og:title", TITLE);
    html = replaceOpenGraphTag(html, "og:description", DESCRIPTION);
    html = replaceOpenGraphTag(html, "og:image", IMAGE_URL);
    html = replaceOpenGraphTag(html, "og:url", SITE + "/mais-vendidos");

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.end(html);
  } catch (error) {
    console.error("Falha ao preparar HTML de /mais-vendidos:", error);
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end("Não foi possível carregar a página Mais Vendidos.");
  }
}
