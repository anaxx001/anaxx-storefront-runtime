import { v as React, M as Link, Qp as useParams } from "../assets/runtime.js";
import { products, money, lineFor, store, orderLink } from "./model.js";
import {
  Reveal,
  useCart,
  NotFound,
  WhatsApp,
  Chevron,
  ArrowRight,
  CloseIcon,
  PlusIcon,
  MinusIcon,
} from "./growth.js";
export const h = React.createElement;
const { useState, useEffect, useRef } = React;
export const box = (className, ...children) =>
  h("div", { className }, ...children);
export const link = (to, text, className = "link-underline") =>
  h(Link, { to, className }, text);
export const image = (src, alt = "", props = {}) =>
  h("img", { src, alt, loading: "lazy", ...props });
export function useTitle(title) {
  useEffect(() => {
    document.title = [title, store.name].filter(Boolean).join(" — ");
  }, [title]);
}
export function chat(message, label, className = "p-card__wa") {
  return store.whatsapp
    ? h(
        "a",
        {
          className,
          href: orderLink(`Hello ${store.name}, ${message}`),
          target: "_blank",
          rel: "noopener noreferrer",
        },
        h(WhatsApp, { width: 16, height: 16 }),
        label,
      )
    : null;
}
const detail = (p) => "/product/" + p.id;
function remaining(p, cart) {
  return (
    p.stock -
    cart.items
      .filter((i) => i.productId === p.id)
      .reduce((sum, i) => sum + i.quantity, 0)
  );
}
function price(p, value, style = "p-card__price") {
  const delta = (value ?? p.minimum) - p.base;
  return box(
    style,
    value == null && p.variants.length > 0 ? "From " : null,
    h("strong", null, money(p.base + delta)),
    p.base < p.price && h("s", null, money(p.price + delta)),
  );
}
function Gallery({ p }) {
  const [index, set] = useState(0);
  const current = p.images[index];
  return box(
    "pdp__gallery",
    box(
      "pdp__main" + (current ? "" : " pdp__main--empty"),
      current ? image(current.src, current.alt || p.name, {
        loading: "eager",
        key: index,
      }) : null,
    ),
    p.images.length > 1 &&
      box(
        "pdp__thumbs",
        p.images.map((item, i) =>
          h(
            "button",
            {
              key: i,
              type: "button",
              onClick: () => set(i),
              "aria-label": `View image ${i + 1}`,
              "aria-pressed": index === i,
              className: index === i ? "is-active" : "",
            },
            image(item.src),
          ),
        ),
      ),
  );
}
function Purchase({ p, quick = false, close }) {
  const cart = useCart();
  const [chosen, choose] = useState({});
  const [qty, setQty] = useState(1);
  const available = remaining(p, cart);
  const count = Math.min(qty, Math.max(1, available));
  const line = lineFor(p, chosen, count);
  const selected = p.variants.map((g) => [
    g,
    g.options.find((o) => o.label === chosen[g.id]),
  ]);
  const estimate =
    p.base +
    selected.reduce(
      (sum, [g, o]) =>
        sum +
        (o?.priceDelta ??
          (g.required
            ? Math.min(
                ...g.options
                  .filter((x) => x.available !== false)
                  .map((x) => x.priceDelta),
                Number.MAX_SAFE_INTEGER,
              )
            : 0)),
      0,
    );
  const add = () => {
    if (!line || available < 1) return;
    cart.addItem(line);
    setQty(1);
    close?.();
    cart.openCart();
  };
  return box(
    "pdp__info",
    h("p", { className: "eyebrow" }, p.categoryName),
    h(
      quick ? "h2" : "h1",
      { id: quick ? "quick-title" : "product-title" },
      p.name,
    ),
    price(p, p.stock ? estimate : p.base, "pdp__price"),
    h("p", { className: "pdp__desc" }, p.description),
    h(
      "p",
      { className: "pdp__stock" },
      !p.stock
        ? "Sold out"
        : available
          ? available <= 2
            ? `Only ${available} left`
            : "In stock"
          : "All available units in bag",
    ),
    p.variants.map((group) =>
      h(
        "fieldset",
        { className: "variant", key: group.id },
        h(
          "legend",
          null,
          group.name,
          group.required ? " · Choose one" : " · Optional",
        ),
        box(
          "variant__options",
          group.options.map((o) =>
            h(
              "button",
              {
                type: "button",
                key: o.label,
                "aria-pressed": chosen[group.id] === o.label,
                disabled: o.available === false,
                className:
                  "variant__opt" +
                  (o.available === false ? " is-disabled" : "") +
                  (chosen[group.id] === o.label ? " is-active" : ""),
                onClick: () =>
                  choose({
                    ...chosen,
                    [group.id]: chosen[group.id] === o.label ? "" : o.label,
                  }),
              },
              o.label,
              o.priceDelta ? " + " + money(o.priceDelta) : "",
              o.available === false ? " · Sold out" : "",
            ),
          ),
        ),
      ),
    ),
    box(
      "pdp__buy",
      box(
        "qty qty--lg",
        h(
          "button",
          {
            "aria-label": "Decrease quantity",
            disabled: count <= 1,
            onClick: () => setQty(count - 1),
          },
          h(MinusIcon, { width: 16, height: 16 }),
        ),
        h("span", { "aria-live": "polite" }, count),
        h(
          "button",
          {
            "aria-label": "Increase quantity",
            disabled: count >= available,
            onClick: () => setQty(count + 1),
          },
          h(PlusIcon, { width: 16, height: 16 }),
        ),
      ),
      h(
        "button",
        {
          className: "btn pdp__add",
          disabled: !line || available < 1,
          onClick: add,
        },
        !p.stock
          ? "Sold out"
          : !available
            ? "Bag limit reached"
            : !line
              ? "Choose options"
              : "Add to bag",
      ),
    ),
    quick
      ? h(
          Link,
          { to: detail(p), onClick: close, className: "pdp__whatsapp" },
          "View full details",
          h(ArrowRight, { width: 15, height: 15, className: "pdp__whatsapp-arrow" }),
        )
      : h(
          React.Fragment,
          null,
          chat(
            `I have a question about ${p.name}.`,
            "Ask about this piece",
            "pdp__whatsapp",
          ),
          Object.keys(p.specs).length > 0 &&
            h(
              "details",
              { open: true, className: "accordion" },
              h("summary", null, "Specifications"),
              h(
                "dl",
                null,
                Object.entries(p.specs).map(([key, val]) =>
                  h("div", { key }, h("dt", null, key), h("dd", null, val)),
                ),
              ),
            ),
          h(
            "details",
            { className: "accordion" },
            h("summary", null, "Delivery & care"),
            h("p", null, store.delivery),
            link("/policies", "Read our policies"),
          ),
        ),
  );
}
function QuickView({ p, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = "";
      trigger?.focus({ preventScroll: true });
    };
  }, []);
  return h(
    "dialog",
    {
      ref,
      className: "quickview",
      "aria-labelledby": "quick-title",
      onCancel: close,
      onClick: (e) => {
        if (e.target === ref.current) close();
      },
    },
    h(
      "button",
      {
        className: "quickview__close",
        onClick: close,
        "aria-label": "Close quick view",
      },
      h(CloseIcon, { width: 18, height: 18 }),
    ),
    h(Gallery, { p }),
    box("quickview__content", h(Purchase, { p, quick: true, close })),
  );
}
function Card({ p, show }) {
  const cart = useCart();
  const available = remaining(p, cart);
  const direct = !p.variants.length;
  const open = () => show(p);
  const enquire = store.whatsapp
    ? chat(
        `I’m interested in ${p.name} (${p.variants.length ? "from " : ""}${money(p.minimum)}). Is it available?`,
        "Ask on WhatsApp",
      )
    : null;
  return h(
    "article",
    { className: "p-card" },
    box(
      "p-card__visual",
      h(
        Link,
        { to: detail(p), className: "p-card__media" + (p.images.length ? "" : " p-card__media--empty") },
        p.images
          .slice(0, 2)
          .map((im, i) =>
            image(im.src, i ? "" : im.alt || p.name, {
              key: i,
              className: i ? "p-card__media-alt" : "",
            }),
          ),
        box(
          "p-card__badges",
          !p.stock
            ? h("span", { className: "badge badge--out" }, "Sold out")
            : p.price > p.base
              ? h("span", { className: "badge badge--sale" }, "Sale")
              : p.isNew
                ? h("span", { className: "badge badge--new" }, "New")
                : null,
        ),
      ),
      h(
        "button",
        {
          className: "p-card__quickview",
          onClick: open,
          "aria-label": `Quick view ${p.name}`,
        },
        "Quick view",
        h(ArrowRight, { width: 14, height: 14, className: "p-card__qv-arrow" }),
      ),
    ),
    box(
      "p-card__body",
      h("p", { className: "p-card__cat" }, p.categoryName),
      h("h3", { className: "p-card__name" }, link(detail(p), p.name, "")),
      price(p),
      h(
        "span",
        { className: "p-card__stock" },
        !p.stock ? "Unavailable" : p.stock <= 2 ? "Low stock" : "In stock",
      ),
      h(
        "button",
        {
          className: "p-card__quick",
          disabled: !available,
          onClick: direct
            ? () => {
                cart.addItem(lineFor(p, {}));
                cart.openCart();
              }
            : open,
        },
        !p.stock
          ? "Sold out"
          : !available
            ? "All in bag"
            : direct
              ? "Add to bag"
              : "Choose options",
      ),
      enquire,
    ),
  );
}
export function Grid({ list }) {
  const [active, show] = useState(null);
  return h(
    React.Fragment,
    null,
    box(
      "p-grid",
      list.map((p, i) =>
        h(Reveal, { key: p.id, delay: (i % 4) * 40 }, h(Card, { p, show })),
      ),
    ),
    active && h(QuickView, { p: active, close: () => show(null) }),
  );
}
export function Product() {
  const { slug } = useParams();
  const p = products.find((x) => x.id === slug);
  useTitle(p?.name || "Product not found");
  const [recent, setRecent] = useState([]);
  useEffect(() => {
    if (!p) return;
    try {
      const key = `hair-growth:${store.id}:recent:v1`;
      const prior = JSON.parse(localStorage.getItem(key) || "[]");
      const entries = prior
        .filter((id) => id !== p.id)
        .map((id) => products.find((item) => item.id === id))
        .filter(Boolean)
        .slice(0, 4);
      localStorage.setItem(
        key,
        JSON.stringify([p.id, ...entries.map((item) => item.id)]),
      );
      setRecent(entries);
    } catch {
      setRecent([]);
    }
  }, [p]);
  if (!p) return h(NotFound);
  const related = products
    .filter((x) => x.id !== p.id && !recent.includes(x))
    .sort(
      (a, b) =>
        Number(b.category === p.category) - Number(a.category === p.category),
    )
    .slice(0, 4);
  return box(
    "container product-page",
    h(
      "nav",
      { className: "crumbs", "aria-label": "Breadcrumb" },
      link("/shop", "Shop", ""),
      " / ",
      link("/shop?category=" + p.category, p.categoryName, ""),
      " / ",
      p.name,
    ),
    h(
      "section",
      { key: p.id, className: "pdp" },
      h(Gallery, { p }),
      h(Purchase, { p }),
    ),
    related.length > 0 &&
      h(
        "section",
        { className: "section" },
        h("h2", null, "You may also like"),
        h(Grid, { list: related }),
      ),
    recent.length > 0 &&
      h(
        "section",
        { className: "section recently-viewed" },
        h("h2", null, "Recently viewed"),
        h(Grid, { list: recent }),
      ),
  );
}
