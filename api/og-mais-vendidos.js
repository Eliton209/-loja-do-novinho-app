import React from "react";
import { ImageResponse } from "@vercel/og";
import { loadCuration, formatPrice } from "./_lib/mais-vendidos.js";

export const config = { runtime: "edge" };

const SITE = "https://lojadonovinho.com.br";
const FALLBACK_IMAGE = SITE + "/assets/logo-principal.jpeg";

function proxiedImage(source) {
  let imageUrl = FALLBACK_IMAGE;
  try {
    const parsed = new URL(String(source || FALLBACK_IMAGE), SITE);
    parsed.protocol = "https:";
    imageUrl = parsed.href;
  } catch {}
  return "https://wsrv.nl/?url=" + encodeURIComponent(imageUrl) + "&output=png&w=350&h=350&fit=contain&bg=white";
}

function shortTitle(value) {
  const title = String(value || "Achadinho da Loja do Novinho").trim();
  return title.length > 54 ? title.slice(0, 51).trimEnd() + "…" : title;
}

export default async function handler() {
  let selected = [];
  try {
    selected = (await loadCuration()).slice(0, 4);
  } catch (error) {
    console.error("Não foi possível carregar a curadoria para a imagem OG:", error);
  }

  const cards = Array.from({ length: 4 }, (_, index) => {
    const product = selected[index]?.product;
    const title = shortTitle(product?.title);
    const price = product ? formatPrice(product) : "Confira na loja";
    const photo = proxiedImage(product?.imageUrl);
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
        src: photo, width: 220, height: 220,
        style: { objectFit: "contain", background: "#ffffff", borderRadius: "10px" }
      }),
      React.createElement("div", {
        style: {
          display: "flex", height: "88px", overflow: "hidden",
          marginTop: "12px", color: "#173b68", fontSize: "19px",
          fontWeight: 700, lineHeight: 1.2, textAlign: "center"
        }
      }, title),
      React.createElement("div", {
        style: {
          display: "flex", marginTop: "auto", color: "#b77908",
          fontSize: "24px", fontWeight: 800
        }
      }, price)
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

  return new ImageResponse(markup, { width: 1200, height: 630 });
}
