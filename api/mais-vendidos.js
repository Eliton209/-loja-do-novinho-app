import { loadCuration, formatPrice } from "./_lib/mais-vendidos.js";

const SITE = "https://lojadonovinho.com.br";
const CRAWLERS = /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Discordbot|Pinterest|Googlebot|bingbot/i;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

export default async function handler(req, res) {
  const ua = req.headers["user-agent"] || "";
  if (!CRAWLERS.test(ua)) {
    res.statusCode = 302;
    res.setHeader("Location", SITE + "/#mais-vendidos");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    return res.end();
  }

  try {
    const featured = await loadCuration();
    const image = SITE + "/api/mais-vendidos-image";
    const title = "Mais Vendidos | Loja do Novinho";
    const description = featured.length
      ? "Confira os produtos mais vendidos do Mercado Livre selecionados pela Loja do Novinho, com preços e quantidade de vendas."
      : "Confira a seleção de produtos mais vendidos na Loja do Novinho.";
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${SITE}/#mais-vendidos"><meta property="og:type" content="website"><meta property="og:site_name" content="Loja do Novinho"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${SITE}/mais-vendidos"><meta property="og:image" content="${image}"><meta property="og:image:secure_url" content="${image}"><meta property="og:image:type" content="image/svg+xml"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${image}"><meta http-equiv="refresh" content="0;url=${SITE}/#mais-vendidos"></head><body><p>Abrindo a curadoria Mais Vendidos da <a href="${SITE}/#mais-vendidos">Loja do Novinho</a>…</p></body></html>`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    res.status(200).send(html);
  } catch (error) {
    const fallback = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Mais Vendidos | Loja do Novinho</title><meta property="og:title" content="Mais Vendidos | Loja do Novinho"><meta property="og:description" content="Veja a curadoria Mais Vendidos na Loja do Novinho."><meta property="og:url" content="${SITE}/mais-vendidos"><meta http-equiv="refresh" content="0;url=${SITE}/#mais-vendidos"></head><body><a href="${SITE}/#mais-vendidos">Abrir Mais Vendidos</a></body></html>`;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.status(200).send(fallback);
  }
}
