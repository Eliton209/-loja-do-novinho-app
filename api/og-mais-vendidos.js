import React from "react";
import { loadCuration, formatPrice } from "./_lib/mais-vendidos.js";

export const config = { runtime: "edge" };

const SITE = "https://lojadonovinho.com.br";
const FALLBACK_URL = "https://wsrv.nl";

function imageProxy(source) {
  const safe = new URL(String(source || SITE + "/assets/logo-principal.jpeg"), SITE);
  safe.protocol = "https:";
  return "https://wsrv.nl/?url=" + encodeURIComponent(safe.href) + "&output=png&w=350&h=350&fit=contain&bg=white";
}

function shortTitle(value) {
  const title = String(value || "Achadinho da Loja do Novinho").trim();
  return title.length > 52 ? title.slice(0, 49).trimEnd() + "…" : title;
}

export default async function handler() {
  try {
    const selected = (await loadCuration()).slice(0, 4);
    if (selected.length !== 4) {
      console.error("A curadoria não retornou quatro produtos para o mosaico OG.");
      return Response.redirect(FALLBACK_URL, 302);
    }

    const cards = selected.map((entry, index) => {
      const product = entry?.product;
      if (!product) throw new Error("Produto ausente na posição " + (index + 1));
      return React.createElement("div", {
        key: String(index),
        style: {
          display: "flex", flexDirection: "column", alignItems: "center",
          width: "258px", height: "440px", padding: "14px",
          background: "#ffffff", border: "1px solid #dce5f0",
          borderRadius: "18px", overflow: "hidden"
        }
      },
        React.createElement("img", {
          src: imageProxy(product.imageUrl),
          width: 220,
          height: 220,
          style: { display: "flex", objectFit: "contain", background: "#ffffff", borderRadius: "10px" }
        }),
        React.createElement("div", {
          style: {
            display: "flex", height: "88px", overflow: "hidden",
            marginTop: "12px", color: "#173b68", fontSize: "19px",
            fontWeight: 700, lineHeight: 1.2, textAlign: "center"
          }
        }, shortTitle(product.title)),
        React.createElement("div", {
          style: {
            display: "flex", marginTop: "auto", color: "#b77908",
            fontSize: "24px", fontWeight: 800
          }
        }, formatPrice(product))
      );
    });

    const markup = React.createElement("div", {
      style: {
        display: "flex", flexDirection: "column", width: "100%", height: "100%",
        padding: "25px 32px", background: "#f3f6fb",
        fontFamily: "Arial, sans-serif"
      }
    },
      React.createElement("div", {
        style: {
          display: "flex", justifyContent: "center", alignItems: "center",
          color: "#173b68", fontSize: "31px", fontWeight: 900,
          marginBottom: "18px"
        }
      }, "🏆 OS 4 ACHADINHOS MAIS VENDIDOS"),
      React.createElement("div", {
        style: { display: "flex", flexDirection: "row", gap: "12px", flex: 1 }
      }, ...cards),
      React.createElement("div", {
        style: {
          display: "flex", justifyContent: "center", marginTop: "12px",
          color: "#173b68", fontSize: "18px", fontWeight: 700
        }
      }, "Loja do Novinho · Ofertas selecionadas para você")
    );

    const { ImageResponse } = await import("@vercel/og");
    return await new ImageResponse(markup, { width: 1200, height: 630 });
  } catch (error) {
    console.error("Falha ao gerar mosaico OG dos mais vendidos:", error);
    return Response.redirect(FALLBACK_URL, 302);
  }
}
