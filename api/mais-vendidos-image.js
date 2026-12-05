import { loadCuration, formatPrice } from "./_lib/mais-vendidos.js";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[ch]));
}
export default async function handler(req, res) {
  try {
    const items = (await loadCuration()).slice(0, 4);
    const cards = items.map((item, index) => {
      const p = item.product;
      const x = 34 + index * 292;
      const image = p.imageUrl
        ? `<image href="${esc(p.imageUrl)}" x="${x+12}" y="174" width="260" height="210" preserveAspectRatio="xMidYMid meet"/>`
        : `<text x="${x+142}" y="280" text-anchor="middle" font-size="46">🛍️</text>`;
      return `<rect x="${x}" y="150" width="280" height="390" rx="18" fill="#ffffff"/><clipPath id="clip${index}"><rect x="${x+12}" y="162" width="256" height="230" rx="12"/></clipPath><g clip-path="url(#clip${index})">${image}</g><text x="${x+16}" y="425" font-family="Arial,sans-serif" font-size="17" font-weight="700" fill="#17233b">${esc(p.title).slice(0,44)}${String(p.title).length>44?"…":""}</text><text x="${x+16}" y="466" font-family="Arial,sans-serif" font-size="24" font-weight="700" fill="#d97706">${esc(formatPrice(p))}</text><text x="${x+16}" y="505" font-family="Arial,sans-serif" font-size="17" fill="#334155">${esc(item.salesLabel)} vendidos</text>`;
    }).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#f4f6fa"/><rect width="1200" height="126" fill="#17233b"/><text x="40" y="58" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="#ffffff">LOJA DO NOVINHO</text><text x="40" y="98" font-family="Arial,sans-serif" font-size="22" fill="#fbbf24">MAIS VENDIDOS • ACHADINHOS QUE JÁ CONQUISTARAM CLIENTES</text>${cards || '<text x="600" y="330" text-anchor="middle" font-family="Arial,sans-serif" font-size="28" fill="#17233b">Confira a curadoria Mais Vendidos</text>'}<text x="40" y="600" font-family="Arial,sans-serif" font-size="16" fill="#64748b">Produtos selecionados na vitrine • Consulte disponibilidade e preço no parceiro</text></svg>`;
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    res.status(200).send(svg);
  } catch (error) {
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.status(500).send('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#17233b"/><text x="60" y="150" fill="white" font-size="42">Loja do Novinho • Mais Vendidos</text></svg>');
  }
}
