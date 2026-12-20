// Replace only this loader with Folk's public, store-scoped read adapter if needed.
async function load(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw Error(`Unavailable: ${path}`);
  return response.json();
}
export const [store, catalogue] = await Promise.all([
  load("/data/store.json"),
  load("/data/catalogue.json"),
]);
function check(test, field) {
  if (!test) throw Error("Invalid configuration: " + field);
}
const id = (value) =>
  typeof value === "string" &&
  !(value in Object.prototype) &&
  /^[a-z0-9][a-z0-9-]*$/.test(value);
function unique(rows, field = "id") {
  check(
    Array.isArray(rows) &&
      new Set(rows.map((row) => row[field])).size === rows.length,
    "duplicate " + field,
  );
  if (field === "id") rows.forEach((row) => check(id(row.id), "id"));
}
const safeUrl = (url) =>
  typeof url === "string" &&
  (/^\/(?!\/)/.test(url) || /^https:\/\//.test(url)) &&
  !/[\\\s]/.test(url);
const heroPositions = new Set([
  "50% 50%",
  "50% 35%",
  "50% 65%",
  "50% 20%",
  "50% 80%",
  "35% 50%",
  "65% 50%",
]);
check(
  id(store.id) && store.name && typeof store.preview === "boolean",
  "store",
);
const label = (value) => typeof value === "string" && value.trim();
check(
  store.hero?.lines?.length &&
    store.hero.lines.every(label) &&
    store.about?.paragraphs?.length &&
    store.about.paragraphs.every(label),
  "editorial text",
);
check(
  Array.isArray(store.faq) &&
    store.faq.length &&
    store.faq.every((f) => label(f.question) && label(f.answer)),
  "FAQ",
);
check(
  label(store.delivery) &&
    label(store.description) &&
    label(store.currency) &&
    label(store.locale),
  "store details",
);
check(
  safeUrl(store.hero.image) &&
    safeUrl(store.about.image) &&
    (!store.hero.desktopImage || safeUrl(store.hero.desktopImage)) &&
    (!store.hero.mobileImage || safeUrl(store.hero.mobileImage)) &&
    (!store.hero.desktopPosition || heroPositions.has(store.hero.desktopPosition)) &&
    (!store.promotion || safeUrl(store.promotion.image)),
  "campaign images",
);
if (store.hero.images) {
  check(
    ["left", "center", "right"].every((side) =>
      !store.hero.images[side] || safeUrl(store.hero.images[side]),
    ),
    "hero gallery images",
  );
}
store.whatsapp = store.preview
  ? ""
  : String(store.whatsapp || "").replace(/[ +()-]/g, "");
check(
  store.preview || /^[1-9]\d{7,14}$/.test(store.whatsapp),
  "international WhatsApp number",
);
store.socials = Object.entries(store.socials || {}).filter(
  ([, url]) => safeUrl(url) && url.startsWith("https://"),
);
if (store.email)
  check(/^[^\s?@]+@[^\s?@]+\.[^\s?@]+$/.test(store.email), "email");
store.policies = [
  { id: "delivery", title: "Delivery", body: store.delivery },
  ...(store.policies || []),
];
unique(store.policies);
export const categories = catalogue.categories;
unique(categories);
unique(catalogue.products);
check(
  categories.every((c) => label(c.name) && safeUrl(c.image)),
  "category",
);
if (store.logo) check(safeUrl(store.logo), "logo");
if (store.wordmarkImage) check(safeUrl(store.wordmarkImage), "wordmark image");
const fmt = new Intl.NumberFormat(store.locale, {
  style: "currency",
  currency: store.currency,
  minimumFractionDigits: 0,
});
export const money = (n) => fmt.format(n);
export const orderLink = (text) =>
  store.whatsapp
    ? `https://wa.me/${store.whatsapp}${text ? "?text=" + encodeURIComponent(text) : ""}`
    : undefined;
const amount = (n) => Number.isSafeInteger(n) && n >= 0;
export const products = catalogue.products
  .filter((p) => p.visible !== false)
  .map((p) => {
    const category = categories.find((c) => c.id === p.category);
    check(
      category &&
        p.name &&
        Array.isArray(p.collections || []) &&
        (p.collections || []).every((c) => typeof c === "string") &&
        amount(p.stock) &&
        amount(p.price),
      p.id,
    );
    const images = (p.images || []).map((i) =>
      typeof i === "string" ? { src: i, alt: p.name } : i,
    );
    check(
      images.length && images.every((i) => safeUrl(i.src)),
      p.id + " images",
    );
    const variants = p.variants || [];
    unique(variants);
    let minimum = p.salePrice ?? p.price;
    check(amount(minimum) && minimum <= p.price, "price");
    let available = p.available !== false;
    for (const group of variants) {
      unique(group.options, "label");
      check(group.name && group.options.length, "variant");
      group.required = group.required !== false;
      for (const option of group.options) {
        option.priceDelta ??= 0;
        check(
          typeof option.label === "string" &&
            option.label.trim() &&
            amount(option.priceDelta),
          "variant option",
        );
      }
      const valid = group.options.filter((o) => o.available !== false);
      if (group.required) {
        if (!valid.length) available = false;
        else minimum += Math.min(...valid.map((o) => o.priceDelta));
      }
    }
    const specs = p.specs || {};
    check(
      Object.values(specs).every((v) => typeof v === "string"),
      "specs",
    );
    return {
      ...p,
      slug: p.id,
      stock: available ? p.stock : 0,
      categoryName: category.name,
      images,
      variants,
      specs,
      collections: p.collections || [],
      minimum,
      base: p.salePrice ?? p.price,
    };
  });
export const collections = [...new Set(products.flatMap((p) => p.collections))];
export function lineFor(p, values, quantity = 1) {
  if (!p?.stock || !Number.isSafeInteger(quantity) || quantity < 1) return null;
  let unitPrice = p.base;
  const selections = [];
  for (const group of p.variants) {
    const label = values[group.id];
    if (!label && !group.required) continue;
    const option = group.options.find(
      (o) => o.label === label && o.available !== false,
    );
    if (!option) return null;
    selections.push({
      variantId: group.id,
      variantName: group.name,
      option: option.label,
    });
    unitPrice += option.priceDelta;
  }
  return {
    key: JSON.stringify([p.id, selections.map((o) => [o.variantId, o.option])]),
    productId: p.id,
    slug: p.id,
    name: p.name,
    image: p.images[0].src,
    selections,
    quantity,
    unitPrice,
    maxQuantity: p.stock,
  };
}
export function limit(line, items) {
  return (
    line.maxQuantity -
    items.reduce(
      (n, i) =>
        n +
        (i.productId === line.productId && i.key !== line.key ? i.quantity : 0),
      0,
    )
  );
}
// Rebuild trusted prices and selections from the current public catalogue on reload.
export function restore(key) {
  const result = [];
  try {
    for (const saved of JSON.parse(localStorage.getItem(key) || "[]")) {
      const p = products.find((p) => p.id === saved?.productId);
      if (!p || !Array.isArray(saved.selections)) continue;
      const values = Object.fromEntries(
        saved.selections.map((s) => [s.variantId, s.option]),
      );
      const line = lineFor(p, values, saved.quantity);
      if (
        !line ||
        line.selections.length !== saved.selections.length ||
        result.some((i) => i.key === line.key)
      )
        continue;
      line.quantity = Math.min(line.quantity, limit(line, result));
      if (line.quantity > 0) result.push(line);
    }
  } catch {}
  return result;
}
export function orderMessage(e, t) {
  const n = e.reduce((l, i) => l + i.unitPrice * i.quantity, 0),
    r = [];
  return (
    r.push(`*${store.name} — New Order*`),
    r.push(""),
    r.push(`Name: ${t.name || "—"}`),
    t.phone && r.push(`Phone: ${t.phone}`),
    r.push(""),
    r.push("*Order*"),
    r.push(""),
    e.forEach((l, i) => {
      (r.push(`${i + 1}. ${l.name}`),
        l.selections.forEach((o) => {
          r.push(`   • ${o.variantName}: ${o.option}`);
        }),
        r.push(
          `   Qty: ${l.quantity} × ${money(l.unitPrice)} = ${money(l.unitPrice * l.quantity)}`,
        ),
        r.push(""));
    }),
    r.push(`*Subtotal: ${money(n)}*`),
    r.push(store.delivery),
    (t.city || t.address) &&
      (r.push(""),
      r.push("*Delivery*"),
      t.city && r.push(`City: ${t.city}`),
      t.address && r.push(`Address: ${t.address}`)),
    t.notes && (r.push(""), r.push("*Notes*"), r.push(t.notes)),
    r.push(""),
    r.push(
      "Please confirm availability and total, including delivery. Thank you.",
    ),
    r.join(`
`)
  );
}
