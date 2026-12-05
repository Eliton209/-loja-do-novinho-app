import { readFileSync } from "node:fs";
import { loadCuration } from "./_lib/mais-vendidos.js";

const SITE = "https://lojadonovinho.com.br";
const TITLE = "🏆 Os 4 Achadinhos Mais Vendidos da Semana | Loja do Novinho";
const DESCRIPTION = "Os campeões de vendas que todo mundo está comprando! Garimpamos os menores preços no Mercado Livre, Shopee, Magalu e Amazon. Toque para ver a lista completa 👇";
const IMAGE_URL = SITE + "/api/og-mais-vendidos";

function escapeAttribute(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function replaceMeta(html, attribute, value) {
  const escaped = escapeAttribute(value);
  const pattern = new RegExp('<meta\\b(?=[^>]*\\b' + attribute + '=["\\'][^"\\']*["\\'])[^>]*>', "i");
  const tag = '<meta property="' + attribute + '" content="' + escaped + '">';
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace(/<\\/head>/i, tag + "\\n</head>");
}

export default async function handler(req, res) {
  try {
    let html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    html = html.replace(/<title>[^<]*<\\/title>/i, "<title>" + escapeAttribute(TITLE) + "</title>");
    html = replaceMeta(html, "og:title", TITLE);
    html = replaceMeta(html, "og:description", DESCRIPTION);
    html = replaceMeta(html, "og:image", IMAGE_URL);
    html = replaceMeta(html, "og:url", SITE + "/mais-vendidos");

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    res.setHeader("Vary", "Accept-Encoding");
    return res.end(html);
  } catch (error) {
    console.error("Falha ao preparar HTML de /mais-vendidos:", error);
    res.statusCode = 500;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    return res.end("Não foi possível carregar a página Mais Vendidos.");
  }
}
