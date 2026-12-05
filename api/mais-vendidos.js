import { loadCuration } from "./_lib/mais-vendidos.js";

const SITE = "https://lojadonovinho.com.br";
const TITLE = "Mais Vendidos - Loja do Novinho";
const DESCRIPTION = "Confira nossa seleção atualizada com as melhores ofertas e produtos mais vendidos!";
const CRAWLERS = /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Discordbot|Pinterest|Googlebot|bingbot|bot|crawler|spider/i;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

async function getProductImage(featured) {
  for (const item of featured) {
    const image = item?.product?.imageUrl;
    if (!image) continue;
    try {
      const response = await fetch(image, { redirect: "follow" });
      const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (!response.ok || !["image/jpeg", "image/png"].includes(type)) continue;
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 0 && bytes.byteLength < 300 * 1024) {
        return { url: response.url || image, type };
      }
    } catch (error) {
      console.warn("Não foi possível validar imagem para Open Graph:", error);
    }
  }
  return null;
}

export default async function handler(req, res) {
  const ua = req.headers["user-agent"] || "";
  if (!CRAWLERS.test(ua)) {
    res.statusCode = 302;
    res.setHeader("Location", SITE + "/#curadoria-mercado-livre");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    return res.end();
  }

  let image = "";
  let imageType = "";
  try {
    const featured = await loadCuration();
    const selected = await getProductImage(featured);
    if (selected) {
      image = selected.url;
      imageType = selected.type;
    }
  } catch (error) {
    console.error("Falha ao carregar imagem da curadoria para prévia social:", error);
  }

  const imageTags = image
    ? `<meta property="og:image" content="${esc(image)}"><meta property="og:image:secure_url" content="${esc(image)}"><meta property="og:image:type" content="${esc(imageType)}"><meta name="twitter:image" content="${esc(image)}">`
    : "";

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${TITLE}</title><meta name="description" content="${DESCRIPTION}"><link rel="canonical" href="${SITE}/mais-vendidos"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Loja do Novinho"><meta property="og:title" content="${TITLE}"><meta property="og:description" content="${DESCRIPTION}"><meta property="og:url" content="${SITE}/mais-vendidos">${imageTags}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${TITLE}"><meta name="twitter:description" content="${DESCRIPTION}"><meta http-equiv="refresh" content="0;url=${SITE}/#curadoria-mercado-livre"></head><body><p>Abrindo a curadoria Mais Vendidos da <a href="${SITE}/#curadoria-mercado-livre">Loja do Novinho</a>…</p></body></html>`;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
  res.status(200).send(html);
}
