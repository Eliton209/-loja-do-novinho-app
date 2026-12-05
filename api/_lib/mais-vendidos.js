const WIX_CLIENT_ID = "1b146849-2f68-4e15-91ed-fe9284bcabd6";
const WIX_API = "https://www.wixapis.com";

export function normalize(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
export function parseSalesCount(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return 0;
  const normalized = raw.replace(/,/g, ".");
  const withUnit = normalized.match(/(\d+(?:\.\d+)?)\s*(milh(?:ão|ao|ões|oes)|mil|k)\b/i);
  if (withUnit) return Math.round(Number(withUnit[1]) * (withUnit[2].toLowerCase().startsWith("milh") ? 1000000 : 1000));
  const digits = raw.match(/\d[\d.,]*/);
  if (!digits) return 0;
  const txt = digits[0];
  const count = txt.includes(",") ? Number(txt.replace(/\./g, "").replace(",", ".")) : Number(txt.replace(/[.,]/g, ""));
  return Number.isFinite(count) ? Math.round(count) : 0;
}
export function formatPrice(product) {
  let raw = String(product.price ?? "").trim();
  if (!raw) {
    const matches = [...String(product.title ?? "").matchAll(/R\$\s*([\d.]+(?:,\d{1,2})?)/gi)];
    raw = matches.length ? matches[matches.length - 1][1] : "";
  }
  if (!raw) return "Consulte o preço";
  if (/^R\$/i.test(raw)) return raw;
  const number = Number(raw.replace(/[^0-9,.-]/g, "").replace(/\./g, "").replace(",", "."));
  return Number.isFinite(number) && number > 0 ? number.toLocaleString("pt-BR", {style:"currency",currency:"BRL"}) : raw;
}
export function safeUrl(value) {
  try { const url = new URL(String(value ?? "")); return url.protocol === "https:" ? url.href : ""; } catch { return ""; }
}
export function getBestSellingCuratedProducts(items) {
  const eligible = items
    .filter(product => normalize(product.platform).includes("mercado livre") && String(product.salesLabel || "").trim())
    .map(product => ({product, salesLabel:product.salesLabel, salesCount:parseSalesCount(product.salesLabel)}))
    .filter(item => item.salesCount > 50000)
    .sort((a,b) => b.salesCount-a.salesCount);
  const categoryCounts = new Map(), selected = [];
  for (const item of eligible) {
    const category = normalize(item.product.category) || "outros";
    const count = categoryCounts.get(category) || 0;
    if (count >= 2) continue;
    categoryCounts.set(category,count+1);
    selected.push(item);
  }
  return selected;
}
export async function loadCuration() {
  const auth = await fetch(WIX_API + "/oauth2/token", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({clientId:WIX_CLIENT_ID,grantType:"anonymous"})
  });
  if (!auth.ok) throw new Error("Falha na autenticação pública do catálogo Wix.");
  const accessToken = (await auth.json()).access_token;
  const products = [];
  let offset=0,total=Infinity;
  while(offset<total) {
    const response = await fetch(WIX_API + "/data/v2/items/query", {
      method:"POST",
      headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},
      body:JSON.stringify({dataCollectionId:"AffiliateProducts",query:{filter:{published:true},sort:[{fieldName:"_createdDate",order:"DESC"}],paging:{limit:100,offset}},returnTotalCount:true})
    });
    if(!response.ok) throw new Error("Falha ao consultar catálogo Wix ("+response.status+").");
    const page=await response.json();
    const records=Array.isArray(page.dataItems)?page.dataItems:[];
    if(Number.isFinite(page.pagingMetadata?.total)) total=page.pagingMetadata.total;
    for(const record of records) {
      const data=record?.data||{};
      if(data.published!==true) continue;
      products.push({
        title:data.title||"Produto",
        description:data.description||"",
        category:data.category||"",
        platform:data.platform||"",
        price:data.price||"",
        imageUrl:safeUrl(data.imageUrl),
        affiliateUrl:safeUrl(data.affiliateUrl),
        salesLabel:data.salesLabel||""
      });
    }
    if(!records.length) break;
    offset+=records.length;
  }
  return getBestSellingCuratedProducts(products);
}
