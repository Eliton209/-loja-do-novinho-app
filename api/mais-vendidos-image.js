import React from "react";
import { ImageResponse } from "@vercel/og";
import { loadCuration, formatPrice } from "./_lib/mais-vendidos.js";

const h = React.createElement;

export default async function handler(req, res) {
  try {
    const items = (await loadCuration()).slice(0, 4);
    const cards = items.map(({ product, salesLabel }, index) =>
      h("div", {
        key: String(index),
        style: {
          width: "266px", height: "430px", background: "#ffffff", borderRadius: "18px",
          padding: "14px", display: "flex", flexDirection: "column", boxSizing: "border-box",
          border: "1px solid #e2e8f0"
        }
      },
        product.imageUrl
          ? h("img", { src: product.imageUrl, width: 236, height: 205, style: { objectFit: "contain", borderRadius: "12px", background: "#f8fafc" } })
          : h("div", { style: { width: "236px", height: "205px", background: "#f1f5f9", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 52 } }, "🛍️"),
        h("div", { style: { marginTop: "12px", fontSize: 18, lineHeight: 1.25, fontWeight: 700, color: "#17233b", height: "48px", overflow: "hidden" } }, String(product.title || "Produto").slice(0, 65)),
        h("div", { style: { marginTop: "10px", fontSize: 26, fontWeight: 800, color: "#c87908" } }, formatPrice(product)),
        h("div", { style: { marginTop: "8px", fontSize: 17, color: "#334155", fontWeight: 700 } }, String(salesLabel || "") + " vendidos")
      )
    );

    const element = h("div", {
      style: {
        width: "1200px", height: "630px", display: "flex", flexDirection: "column",
        background: "#f3f5f8", padding: "24px 28px", fontFamily: "Arial, sans-serif"
      }
    },
      h("div", { style: { display: "flex", flexDirection: "column", height: "104px", justifyContent: "center" } },
        h("div", { style: { fontSize: 31, fontWeight: 800, color: "#17233b" } }, "LOJA DO NOVINHO"),
        h("div", { style: { fontSize: 19, fontWeight: 700, color: "#bd790c", marginTop: "5px" } }, "MAIS VENDIDOS • ACHADINHOS QUE JÁ CONQUISTARAM CLIENTES")
      ),
      h("div", { style: { display: "flex", gap: "16px", height: "438px", alignItems: "center" } },
        ...(cards.length ? cards : [h("div", { style: { display: "flex", fontSize: 28, color: "#17233b", padding: "40px" } }, "Confira a curadoria Mais Vendidos na Loja do Novinho")])
      ),
      h("div", { style: { display: "flex", height: "30px", alignItems: "end", fontSize: 14, color: "#64748b" } }, "Produtos da vitrine • Consulte disponibilidade e preço no parceiro")
    );

    const image = new ImageResponse(element, { width: 1200, height: 630 });
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");
    return res.status(200).send(Buffer.from(await image.arrayBuffer()));
  } catch (error) {
    console.error("Falha ao gerar prévia Mais Vendidos:", error);
    return res.status(500).json({ error: "Não foi possível gerar a imagem da curadoria." });
  }
}
