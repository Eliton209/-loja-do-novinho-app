import { loadCuration } from "./_lib/mais-vendidos.js";

const SITE = "https://lojadonovinho.com.br";
const TITLE = "Mais Vendidos - Loja do Novinho";
const DESCRIPTION = "Confira nossa seleção atualizada com as melhores ofertas e produtos mais vendidos!";
const FALLBACK_IMAGE = SITE + "/assets/logo-principal.jpeg";
const CRAWLERS = /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|TelegramBot|Slackbot|Discordbot|Pinterest|Googlebot|bingbot|bot|crawler|spider/i;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}

function httpsSource(source) {
  const url = new URL(String(source || FALLBACK_IMAGE), SITE);
  url.protocol = "https:";
  return url.href;
}

function optimizedImageUrl(source) {
  const secureSource = httpsSource(source);
  return "https://wsrv.nl/?url=" + encodeURIComponent(secureSource) + "&output=jpg&w=1200&h=630&fit=contain&bg=white&q=70";
}

export default async function handler(req, res) {
  const ua = req.headers["user-agent"] || "";
  const isCrawler = CRAWLERS.test(ua);

  // Visitantes comuns seguem diretamente para a curadoria, sem página intermediária.
  if (!isCrawler) {
    res.statusCode = 302;
    res.setHeader("Location", SITE + "/#curadoria-mercado-livre");
    res.setHeader("Cache-Control", "no-store");
    return res.end();
  }

  let sourceImage = FALLBACK_IMAGE;
  try {
    const featured = await loadCuration();
    const firstProductImage = featured.find(item => item?.product?.imageUrl)?.product?.imageUrl;
    if (firstProductImage) sourceImage = firstProductImage;
  } catch (error) {
    console.error("Falha ao carregar imagem da curadoria; usando logo:", error);
  }

  const image = optimizedImageUrl(sourceImage);
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<link rel="canonical" href="${SITE}/mais-vendidos">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Loja do Novinho">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:url" content="${SITE}/mais-vendidos">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:secure_url" content="${esc(image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${TITLE}">
<meta name="twitter:description" content="${DESCRIPTION}">
<meta name="twitter:image" content="${esc(image)}">
</head>
<body>
<p>Confira os produtos mais vendidos da <a href="${SITE}/#curadoria-mercado-livre">Loja do Novinho</a>.</p>
</body>
</html>`;

  // Robôs recebem HTML 200 diretamente: sem Location e sem meta refresh.
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Vary", "User-Agent");
  return res.end(html);
}
