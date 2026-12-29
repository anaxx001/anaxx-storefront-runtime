// Adapted React components recovered from the supplied production build.
import { v, s, M, wm, ri, Ut } from "../assets/runtime.js";
import {
  store,
  categories,
  products as Z,
  money,
  orderLink,
  restore,
  limit,
  orderMessage,
} from "./model.js";
const branding = {
  ...store,
  wordmark: store.wordmark || store.name,
  wordmarkAccent: store.submark,
};
const contact = { whatsappDisplay: "+" + store.whatsapp };
const categoryById = Object.fromEntries(categories.map((c) => [c.id, c]));
const messages = store.announcements || [];
const storageKey = `hair-growth:${store.id}:cart:v2`;

function openOrder(items, details) {
  window.open(
    orderLink(orderMessage(items, details)),
    "_blank",
    "noopener,noreferrer",
  );
}
function cartReducer(e, t) {
  switch (t.type) {
    case "add": {
      const n = e.find((r) => r.key === t.item.key);
      if (n) {
        const r = Math.min(n.quantity + t.item.quantity, limit(n, e));
        return e.map((l) => (l.key === t.item.key ? { ...l, quantity: r } : l));
      }
      const remaining = limit(t.item, e);
      return remaining > 0
        ? [...e, { ...t.item, quantity: Math.min(t.item.quantity, remaining) }]
        : e;
    }
    case "remove":
      return e.filter((n) => n.key !== t.key);
    case "setQty":
      return e.map((n) =>
        n.key === t.key
          ? { ...n, quantity: Math.min(Math.max(1, t.quantity), limit(n, e)) }
          : n,
      );
    case "clear":
      return [];
    default:
      return e;
  }
}
const CartContext = v.createContext(null);
function CartProvider({ children: e }) {
  const [t, n] = v.useReducer(cartReducer, storageKey, restore),
    [r, l] = v.useState(!1),
    [a, u] = v.useState(null),
    [c, h] = v.useState(null),
    p = v.useRef(void 0),
    g = v.useRef(void 0);
  v.useEffect(() => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify(
          t.map(({ productId, selections, quantity }) => ({
            productId,
            selections,
            quantity,
          })),
        ),
      );
    } catch {}
  }, [t]);
  const x = v.useCallback((_) => {
      (h(_),
        window.clearTimeout(p.current),
        (p.current = window.setTimeout(() => h(null), 3200)));
    }, []),
    /* Dismiss on demand: the toast carries a button now, so it needs a way to
       go away without waiting out the timer. */
    Yt = v.useCallback(() => {
      (h(null), window.clearTimeout(p.current));
    }, []),
    y = v.useCallback(
      (_) => {
        /* Same product and same options already in the bag means this tap
           raised a quantity, not a new line: say which one happened. */
        const O = t.find((R) => R.key === _.key),
          M = O ? O.quantity + _.quantity : _.quantity,
          At = (_.selections || [])
            .map((R) => `${R.variantName}: ${R.option}`)
            .join(" \u00b7 ");
        (n({ type: "add", item: _ }),
          u(_.key),
          window.clearTimeout(g.current),
          (g.current = window.setTimeout(() => u(null), 1800)),
          x({ name: _.name, increased: !!O, quantity: M, options: At }));
      },
      [x, t],
    ),
    w = v.useCallback((_) => n({ type: "remove", key: _ }), []),
    k = v.useCallback((_, P) => n({ type: "setQty", key: _, quantity: P }), []),
    f = v.useCallback(() => n({ type: "clear" }), []),
    d = v.useCallback(() => l(!0), []),
    m = v.useCallback(() => l(!1), []),
    j = v.useMemo(() => t.reduce((_, P) => _ + P.quantity, 0), [t]),
    C = v.useMemo(
      () => t.reduce((_, P) => _ + P.unitPrice * P.quantity, 0),
      [t],
    );
  v.useEffect(
    () => () => {
      (window.clearTimeout(p.current), window.clearTimeout(g.current));
    },
    [],
  );
  const L = {
    items: t.map((line) => ({ ...line, maxQuantity: limit(line, t) })),
    count: j,
    subtotal: C,
    isOpen: r,
    openCart: d,
    closeCart: m,
    addItem: y,
    removeItem: w,
    setQuantity: k,
    clearCart: f,
    lastAdded: a,
    toast: c,
    showToast: x,
    dismissToast: Yt,
  };
  return s.jsx(CartContext.Provider, { value: L, children: e });
}
function useCart() {
  const e = v.useContext(CartContext);
  if (!e) throw new Error("useCart must be used within CartProvider");
  return e;
}
/* Line icons. One grid, one weight, one set of caps, so nothing reads heavier
   than its neighbour. Every path is drawn on 24x24 with a 1.5 stroke and rounded
   joins; keep it that way when adding one. */
const Ie = (e) => ({
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    focusable: "false",
    "aria-hidden": !0,
    ...e,
  }),
  Dd = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("circle", { cx: "10.9", cy: "10.9", r: "6.9" }),
        s.jsx("path", { d: "M19.8 19.8l-4.3-4.3" }),
      ],
    }),
  Om = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", {
          d: "M5.7 8.6h12.6v9a2.1 2.1 0 0 1-2.1 2.1H7.8a2.1 2.1 0 0 1-2.1-2.1v-9z",
        }),
        s.jsx("path", { d: "M9.2 8.6V6.7a2.8 2.8 0 0 1 5.6 0v1.9" }),
      ],
    }),
  Im = (e) =>
    s.jsx("svg", {
      ...Ie(e),
      children: s.jsx("path", { d: "M4 9h16M4 15h16" }),
    }),
  ii = (e) =>
    s.jsx("svg", {
      ...Ie(e),
      children: s.jsx("path", { d: "M6.8 6.8l10.4 10.4M17.2 6.8L6.8 17.2" }),
    }),
  Un = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M4.6 12h14.2" }),
        s.jsx("path", { d: "M13.2 6.6L18.8 12l-5.6 5.4" }),
      ],
    }),
  Oo = (e) =>
    s.jsx("svg", {
      ...Ie(e),
      children: s.jsx("path", { d: "M12 5.4v13.2M5.4 12h13.2" }),
    }),
  $d = (e) =>
    s.jsx("svg", {
      ...Ie(e),
      children: s.jsx("path", { d: "M5.4 12h13.2" }),
    }),
  Os = (e) =>
    s.jsx("svg", {
      ...Ie(e),
      children: s.jsx("path", { d: "M4.8 12.5l4.7 4.6L19.3 7.5" }),
    }),
  ArrowLeft = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M19.4 12H5.2" }),
        s.jsx("path", { d: "M10.8 6.6L5.2 12l5.6 5.4" }),
      ],
    }),
  Chevron = (e) =>
    s.jsx("svg", {
      ...Ie(e),
      children: s.jsx("path", { d: "M6.4 9.6L12 15.2l5.6-5.6" }),
    }),
  Trash = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M4.6 7h14.8" }),
        s.jsx("path", {
          d: "M9.6 7V5.2A1.2 1.2 0 0 1 10.8 4h2.4a1.2 1.2 0 0 1 1.2 1.2V7",
        }),
        s.jsx("path", {
          d: "M6.6 7l.9 12.1a1.6 1.6 0 0 0 1.6 1.5h5.8a1.6 1.6 0 0 0 1.6-1.5L17.4 7",
        }),
        s.jsx("path", { d: "M10.4 11v6M13.6 11v6" }),
      ],
    }),
  Truck = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M3.2 7.2h10.1v9.1H3.2z", rx: "1.4" }),
        s.jsx("path", { d: "M13.3 10h4l3.1 3.2v3.1h-7.1z" }),
        s.jsx("path", { d: "M5.8 5.1h5.8M3.2 10H1.8" }),
        s.jsx("circle", { cx: "7", cy: "18", r: "1.7" }),
        s.jsx("circle", { cx: "17.2", cy: "18", r: "1.7" }),
      ],
    }),
  Texture = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M4 7.2h12.8M5.2 7.2v3.2m3-3.2v2.2m3-2.2v3.2m3-3.2v2.2" }),
        s.jsx("path", { d: "M5.2 15.8c2.1-2.1 4.2-2.1 6.3 0s4.2 2.1 6.3 0" }),
        s.jsx("path", { d: "M18.7 4.1l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" }),
      ],
    }),
  Lengths = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M8 3.8h8v16.4H8z" }),
        s.jsx("path", { d: "M8 7h4M8 10.2h2.5M8 13.4h4M8 16.6h2.5" }),
        s.jsx("path", { d: "M16 7h-2M16 13.4h-2" }),
      ],
    }),
  Support = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M4.2 6.2h11.6a2 2 0 0 1 2 2v6.1a2 2 0 0 1-2 2H9l-4.8 3v-3.2a2 2 0 0 1-2-2V8.2a2 2 0 0 1 2-2z" }),
        s.jsx("path", { d: "M7.2 11.2h.1m3.5 0h.1m3.5 0h.1" }),
        s.jsx("path", { d: "M18 4.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" }),
      ],
    }),
  nt = (e) =>
    s.jsx("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      fill: "currentColor",
      "aria-hidden": "true",
      ...e,
      children: s.jsx("path", {
        d: "M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.9.53 3.68 1.46 5.2L2 22l5.1-1.6a9.83 9.83 0 0 0 4.94 1.32h.01c5.43 0 9.84-4.4 9.84-9.84C21.89 6.4 17.47 2 12.04 2Zm0 17.96h-.01a8.2 8.2 0 0 1-4.16-1.14l-.3-.18-3.02.95.96-2.95-.19-.3a8.13 8.13 0 0 1-1.25-4.5c0-4.52 3.68-8.2 8.2-8.2 2.19 0 4.25.86 5.8 2.4a8.15 8.15 0 0 1 2.4 5.8c0 4.53-3.68 8.21-8.2 8.21Zm4.5-6.15c-.25-.12-1.46-.72-1.68-.8-.23-.09-.39-.13-.55.12-.17.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.37-1.72-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.54-1.33-.75-1.82-.2-.48-.4-.41-.55-.42h-.47c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.17 1.69 2.66 4.1 3.63.57.25 1.02.4 1.37.5.58.19 1.1.16 1.52.1.46-.07 1.42-.58 1.62-1.15.2-.56.2-1.05.14-1.15-.06-.1-.22-.17-.47-.29Z",
      }),
    }),
  Dm = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("rect", { x: "3.5", y: "3.5", width: "17", height: "17", rx: "5" }),
        s.jsx("circle", { cx: "12", cy: "12", r: "4" }),
        s.jsx("circle", {
          cx: "17",
          cy: "7",
          r: "0.9",
          fill: "currentColor",
          stroke: "none",
        }),
      ],
    }),
  $m = (e) =>
    s.jsx("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: "0 0 24 24",
      fill: "currentColor",
      "aria-hidden": "true",
      ...e,
      children: s.jsx("path", {
        d: "M16.6 5.82A5.9 5.9 0 0 0 15.3 3h-2.9v11.3a2.5 2.5 0 1 1-2.5-2.5c.24 0 .47.03.7.1V9.02a5.4 5.4 0 1 0 4.1 5.24V8.9a6.7 6.7 0 0 0 3.7 1.1V7.1a3.8 3.8 0 0 1-1.8-1.28Z",
      }),
    }),
  Is = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", {
          d: "M11.6 3.4l1.9 4.9 4.9 1.9-4.9 1.9-1.9 4.9-1.9-4.9L4.8 10.2l4.9-1.9 1.9-4.9z",
        }),
        s.jsx("path", {
          d: "M17.9 16.1l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9z",
        }),
      ],
    }),
  Home = (e) =>
    s.jsx("svg", {
      ...Ie(e),
      children: s.jsx("path", {
        d: "M4 11.2l8-6.6 8 6.6v7.6a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 18.8v-7.6z",
      }),
    }),
  Hanger = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M12 7.6a2.1 2.1 0 1 1 2.1-2.1" }),
        s.jsx("path", {
          d: "M12 7.6l7.9 6.2a1.1 1.1 0 0 1-.7 2H4.8a1.1 1.1 0 0 1-.7-2l7.9-6.2z",
        }),
      ],
    }),
  Wig = (e) =>
    s.jsxs("svg", {
      ...Ie(e),
      children: [
        s.jsx("path", { d: "M7 10.2a5 5 0 0 1 10 0" }),
        s.jsx("path", { d: "M6.4 10.2h11.2l-.7 3.4a1.3 1.3 0 0 1-1.3 1H8.4a1.3 1.3 0 0 1-1.3-1z" }),
        s.jsx("path", { d: "M8.4 14.6c-.4 2-.9 3.6-1.9 5" }),
        s.jsx("path", { d: "M15.6 14.6c.4 2 .9 3.6 1.9 5" }),
        s.jsx("path", { d: "M12 14.6V20" }),
      ],
    }),
  /* Trust-strip icons follow the reference: quality sparkle, verified shield,
     delivery truck and secure payment wallet. */
  BenefitIcon = ({ index = 0, ...e }) =>
    (index === 0
      ? s.jsx(Is, e)
      : index === 1
        ? s.jsxs("svg", {
            ...Ie(e),
            children: [
              s.jsx("path", { d: "M12 21s7-3.5 7-9V5l-7-2-7 2v7c0 5.5 7 9 7 9z" }),
              s.jsx("path", { d: "m9 12 2 2 4-4" }),
            ],
          })
        : index === 2
          ? s.jsx(Truck, e)
          : index === 3
            ? s.jsxs("svg", {
                ...Ie(e),
                children: [
                  s.jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }),
                  s.jsx("path", { d: "M3 9h18M7 15h4" }),
                ],
              })
            : s.jsx(Is, e)),
  navigation = [
    { label: "Home", to: "/" },
    { label: "Shop", to: "/shop" },
    { label: "Collections", to: "/collections" },
    { label: "About", to: "/about" },
    { label: "FAQ", to: "/faq" },
    { label: "Contact", to: "/contact" },
  ];
// Retain keyboard focus inside each modal while it is visible.
function useModalFocus(open, selector) {
  v.useEffect(() => {
    if (!open) return;
    const panel = document.querySelector(selector);
    const origin = document.activeElement;
    const targets = () =>
      [...panel.querySelectorAll("button:enabled,a[href],input")].filter(
        (el) => el.getClientRects().length,
      );
    targets()[0]?.focus({ preventScroll: true });
    function trap(e) {
      if (e.key !== "Tab") return;
      const links = targets();
      const index = links.indexOf(document.activeElement);
      if (index === -1 || index === (e.shiftKey ? 0 : links.length - 1)) {
        e.preventDefault();
        links[e.shiftKey ? links.length - 1 : 0]?.focus();
      }
    }
    document.addEventListener("keydown", trap);
    return () => {
      document.removeEventListener("keydown", trap);
      origin?.focus({ preventScroll: true });
    };
  }, [open, selector]);
}
function MobileMenu({ open: e, onClose: t }) {
  useModalFocus(e, ".mobile-menu__panel");
  const n = Ut();
  return (
    v.useEffect(() => {
      t();
    }, [n.pathname, n.search]),
    v.useEffect(() => {
      if (!e) return;
      const r = (l) => {
        l.key === "Escape" && t();
      };
      return (
        document.addEventListener("keydown", r),
        (document.body.style.overflow = "hidden"),
        () => {
          (document.removeEventListener("keydown", r),
            (document.body.style.overflow = ""));
        }
      );
    }, [e, t]),
    s.jsxs("div", {
      className: `mobile-menu ${e ? "is-open" : ""}`,
      "aria-hidden": !e,
      children: [
        s.jsx("div", { className: "mobile-menu__scrim", onClick: t }),
        s.jsxs("div", {
          className: "mobile-menu__panel",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "Main menu",
          tabIndex: -1,
          children: [
            s.jsxs("div", {
              className: "mobile-menu__top",
              children: [
                s.jsx("span", { className: "eyebrow", children: "Menu" }),
                s.jsx("button", {
                  type: "button",
                  className: "icon-btn",
                  onClick: t,
                  "aria-label": "Close menu",
                  children: s.jsx(ii, { width: 22, height: 22 }),
                }),
              ],
            }),
            s.jsx("nav", {
              "aria-label": "Mobile primary",
              children: s.jsx("ul", {
                className: "mobile-menu__links",
                children: [
                  ...navigation,
                  ...categories.map((c) => ({
                    label: c.name,
                    to: `/shop?category=${c.id}`,
                  })),
                ].map((r, l) =>
                  s.jsx(
                    "li",
                    {
                      style: {
                        transitionDelay: e
                          ? `${Math.min(l * 25, 100)}ms`
                          : "0ms",
                      },
                      children: s.jsx(M, {
                        to: r.to,
                        onClick: t,
                        children: r.label,
                      }),
                    },
                    r.to,
                  ),
                ),
              }),
            }),
            s.jsxs("div", {
              className: "mobile-menu__foot",
              children: [
                s.jsxs("p", {
                  className: "eyebrow",
                  children: store.name,
                }),
                s.jsx("p", { children: branding.tagline }),
                s.jsx(M, {
                  className: "btn btn--outline btn--block",
                  to: "/shop",
                  onClick: t,
                  children: "Shop the collection",
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );
}
function searchScore(e, t) {
  var o, a, u;
  const n = t.toLowerCase().trim();
  if (!n) return 0;
  const r = n.split(/\s+/),
    l = [
      e.name,
      e.shortDescription,
      e.description,
      ((o = categoryById[e.category]) == null ? void 0 : o.name) ?? "",
      e.specs.texture ?? "",
      ...Object.values(e.specs),
      ...e.collections,
      e.specs.laceType ?? "",
      e.specs.colour ?? "",
      ...e.variants.flatMap((c) => c.options.map((h) => h.label)),
    ]
      .join(" ")
      .toLowerCase();
  let i = 0;
  return (
    e.name.toLowerCase().includes(n) && (i += 12),
    (a = e.specs.texture) != null && a.toLowerCase().includes(n) && (i += 6),
    (u = categoryById[e.category]) != null &&
      u.name.toLowerCase().includes(n) &&
      (i += 5),
    r.forEach((c) => {
      l.includes(c) && (i += 2);
    }),
    i
  );
}
function search(e) {
  const t = e.trim();
  return t
    ? Z.map((n) => ({ product: n, score: searchScore(n, t) }))
        .filter((n) => n.score > 0)
        .sort((n, r) => r.score - n.score)
        .map((n) => n.product)
    : [];
}
function SearchPanel({ open: e, onClose: t, onSubmit: n }) {
  useModalFocus(e, ".search-overlay__panel");
  const [r, l] = v.useState(""),
    i = v.useRef(null);
  v.useEffect(() => {
    if (!e) return;
    const a = window.setTimeout(() => {
        var c;
        return (c = i.current) == null ? void 0 : c.focus();
      }, 60),
      u = (c) => {
        c.key === "Escape" && t();
      };
    return (
      document.addEventListener("keydown", u),
      (document.body.style.overflow = "hidden"),
      () => {
        (window.clearTimeout(a),
          document.removeEventListener("keydown", u),
          (document.body.style.overflow = ""));
      }
    );
  }, [e, t]);
  const o = r.trim().length > 1 ? search(r).slice(0, 4) : [];
  return s.jsxs("div", {
    className: `search-overlay ${e ? "is-open" : ""}`,
    "aria-hidden": !e,
    children: [
      s.jsx("div", { className: "search-overlay__scrim", onClick: t }),
      s.jsxs("div", {
        className: "search-overlay__panel",
        role: "dialog",
        "aria-modal": "true",
        "aria-label": "Search",
        children: [
          s.jsxs("form", {
            className: "search-overlay__form",
            onSubmit: (a) => {
              (a.preventDefault(), r.trim() && n(r));
            },
            children: [
              s.jsx(Dd, { width: 20, height: 20 }),
              s.jsx("label", {
                className: "sr-only",
                htmlFor: "site-search",
                children: "Search products",
              }),
              s.jsx("input", {
                id: "site-search",
                ref: i,
                type: "search",
                placeholder: "Search wigs, bundles, textures…",
                value: r,
                onChange: (a) => l(a.target.value),
                autoComplete: "off",
              }),
              s.jsx("button", {
                type: "button",
                className: "icon-btn",
                onClick: t,
                "aria-label": "Close search",
                children: s.jsx(ii, { width: 20, height: 20 }),
              }),
            ],
          }),
          s.jsx("div", {
            className: "search-overlay__body",
            children:
              r.trim().length > 1
                ? o.length > 0
                  ? s.jsxs("ul", {
                      className: "search-results",
                      children: [
                        o.map((a) =>
                          s.jsx(
                            "li",
                            {
                              children: s.jsxs(M, {
                                to: `/product/${a.slug}`,
                                onClick: t,
                                children: [
                                  s.jsx("img", {
                                    src: a.images[0].src,
                                    alt: "",
                                    loading: "lazy",
                                  }),
                                  s.jsxs("span", {
                                    children: [
                                      s.jsx("strong", { children: a.name }),
                                      s.jsx("small", {
                                        children: money(a.minimum),
                                      }),
                                    ],
                                  }),
                                ],
                              }),
                            },
                            a.id,
                          ),
                        ),
                        s.jsx("li", {
                          children: s.jsxs("button", {
                            type: "button",
                            className: "link-underline search-results__all",
                            onClick: () => n(r),
                            children: ["See all results for “", r.trim(), "”"],
                          }),
                        }),
                      ],
                    })
                  : s.jsxs("p", {
                      className: "search-empty",
                      children: [
                        "No matches for “",
                        r.trim(),
                        "”. Try “straight”, “HD lace” or “bundles”.",
                      ],
                    })
                : s.jsxs("div", {
                    className: "search-suggest",
                    children: [
                      s.jsx("p", {
                        className: "eyebrow",
                        children: "Browse by category",
                      }),
                      s.jsx("ul", {
                        children: categories.map((a) =>
                          s.jsx(
                            "li",
                            {
                              children: s.jsx(M, {
                                to: `/shop?category=${a.id}`,
                                onClick: t,
                                children: a.name,
                              }),
                            },
                            a.id,
                          ),
                        ),
                      }),
                    ],
                  }),
          }),
        ],
      }),
    ],
  });
}
function Header() {
  const { count: e, openCart: t, lastAdded: n } = useCart(),
    r = ri(),
    [l, i] = v.useState(!1),
    [o, a] = v.useState(!1),
    [u, c] = v.useState(!1),
    h = v.useRef(0),
    [p, g] = v.useState(!1);
  v.useEffect(() => {
    const y = () => {
      const w = window.scrollY;
      (c(w > 12), w > 260 ? g(w > h.current + 6) : g(!1), (h.current = w));
    };
    return (
      window.addEventListener("scroll", y, { passive: !0 }),
      y(),
      () => window.removeEventListener("scroll", y)
    );
  }, []);
  const x = (y) => {
    (a(!1), r(`/shop?q=${encodeURIComponent(y.trim())}`));
  };
  return s.jsxs(s.Fragment, {
    children: [
      s.jsx("header", {
        className: `site-header ${u ? "is-scrolled" : ""} ${p ? "is-hidden" : ""}`,
        children: s.jsxs("div", {
          className: "site-header__inner",
          children: [
            s.jsx("button", {
              type: "button",
              className: "icon-btn site-header__menu",
              "aria-label": "Open menu",
              "aria-expanded": l,
              onClick: () => i(!0),
              children: s.jsx(Im, { width: 22, height: 22 }),
            }),
            s.jsxs(M, {
              to: "/",
              className: "wordmark",
              "aria-label": `${branding.name} — home`,
              children: [
                store.wordmarkImage
                  ? s.jsx("img", {
                      className: "wordmark__image",
                      src: store.wordmarkImage,
                      alt: branding.name,
                    })
                  : s.jsxs(s.Fragment, {
                      children: [
                        s.jsxs("span", {
                          className: "wordmark__text",
                          children: [
                            branding.wordmark,
                            s.jsx("span", {
                              className: "wordmark__accent",
                              children: branding.wordmarkAccent,
                            }),
                          ],
                        }),
                        s.jsx("span", {
                          className: "wordmark__rule",
                          "aria-hidden": "true",
                        }),
                      ],
                    }),
              ],
            }),
            s.jsx("nav", {
              className: "site-nav",
              "aria-label": "Primary",
              children: s.jsxs("ul", {
                children: [
                  navigation.map((y) =>
                    s.jsx(
                      "li",
                      {
                        children: s.jsx(wm, {
                          to: y.to,
                          className: ({ isActive: w }) =>
                            w ? "is-active" : void 0,
                          end: y.to === "/",
                          children: y.label,
                        }),
                      },
                      y.to,
                    ),
                  ),
                  s.jsxs("li", {
                    className: "site-nav__dropdown",
                    children: [
                      s.jsx("button", {
                        type: "button",
                        className: "site-nav__drop-trigger",
                        onClick: (event) => {
                          const dropdown = event.currentTarget.parentElement;
                          const isOpen = dropdown.classList.toggle("is-open");
                          event.currentTarget.setAttribute("aria-expanded", String(isOpen));
                        },
                        "aria-haspopup": "true",
                        "aria-expanded": "false",
                        children: "Categories",
                      }),
                      s.jsx("div", {
                        className: "site-nav__panel",
                        role: "menu",
                        children: categories.map((y) =>
                          s.jsxs(
                            M,
                            {
                              role: "menuitem",
                              to: `/shop?category=${y.id}`,
                              children: [
                                s.jsx("span", { children: y.name }),
                                s.jsx("small", { children: y.caption }),
                              ],
                            },
                            y.id,
                          ),
                        ),
                      }),
                    ],
                  }),
                ],
              }),
            }),
            s.jsxs("div", {
              className: "site-header__actions",
              children: [
                s.jsx("button", {
                  type: "button",
                  className: "icon-btn",
                  "aria-label": "Search products",
                  onClick: () => a(!0),
                  children: s.jsx(Dd, { width: 21, height: 21 }),
                }),
                s.jsxs("button", {
                  type: "button",
                  className: `icon-btn cart-btn ${n ? "is-bumped" : ""}`,
                  "aria-label": `Open shopping bag, ${e} ${e === 1 ? "item" : "items"}`,
                  onClick: t,
                  children: [
                    s.jsx(Om, { width: 22, height: 22 }),
                    e > 0 &&
                      s.jsx("span", { className: "cart-count", children: e }),
                  ],
                }),
              ],
            }),
          ],
        }),
      }),
      s.jsx(MobileMenu, { open: l, onClose: () => i(!1) }),
      s.jsx(SearchPanel, { open: o, onClose: () => a(!1), onSubmit: x }),
    ],
  });
}
function Announce() {
  const [e, t] = v.useState(0);
  return (
    v.useEffect(() => {
      if (
        messages.length < 2 ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      const r = window.setInterval(() => {
        t((l) => (l + 1) % messages.length);
      }, 5200);
      return () => window.clearInterval(r);
    }, []),
    messages.length === 0
      ? null
      : s.jsx("div", {
          className: "announce",
          role: "region",
          "aria-label": "Store announcements",
          children: s.jsx("div", {
            className: "announce__track",
            children: messages.map((n, r) =>
              s.jsx(
                "p",
                {
                  className: `announce__message ${r === e ? "is-active" : ""}`,
                  "aria-hidden": r === e ? void 0 : !0,
                  children: n,
                },
                n,
              ),
            ),
          }),
        })
  );
}
function Drawer() {
  const {
      items: e,
      subtotal: t,
      count: n,
      isOpen: r,
      closeCart: l,
      removeItem: i,
      setQuantity: o,
    } = useCart(),
    u = v.useRef(null);
  useModalFocus(r, ".cart-drawer__panel");
  return (
    v.useEffect(() => {
      if (!r) return;
      const c = (g) => {
        g.key === "Escape" && l();
      };
      (document.addEventListener("keydown", c),
        (document.body.style.overflow = "hidden"));
      return () => {
        document.removeEventListener("keydown", c);
        document.body.style.overflow = "";
      };
    }, [r, l]),
    s.jsxs("div", {
      className: `cart-drawer ${r ? "is-open" : ""}`,
      "aria-hidden": !r,
      children: [
        s.jsx("div", { className: "cart-drawer__scrim", onClick: l }),
        s.jsxs("aside", {
          className: "cart-drawer__panel",
          ref: u,
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "Shopping bag",
          children: [
            s.jsxs("header", {
              className: "cart-drawer__head",
              children: [
                s.jsxs("div", {
                  children: [
                    s.jsx("p", { className: "eyebrow", children: "Your bag" }),
                    s.jsx("h2", {
                      children:
                        n === 0
                          ? "Empty for now"
                          : `${n} ${n === 1 ? "item" : "items"}`,
                    }),
                  ],
                }),
                s.jsx("button", {
                  type: "button",
                  className: "icon-btn",
                  onClick: l,
                  "aria-label": "Close bag",
                  children: s.jsx(ii, { width: 22, height: 22 }),
                }),
              ],
            }),
            e.length === 0
              ? s.jsxs("div", {
                  className: "cart-empty",
                  children: [
                    s.jsx("p", {
                      children:
                        "Nothing in your bag yet. Start with a piece you have been thinking about.",
                    }),
                    s.jsx(M, {
                      to: "/shop",
                      className: "btn",
                      onClick: l,
                      children: "Shop the collection",
                    }),
                    s.jsx(M, {
                      to: "/collections",
                      className: "link-underline",
                      onClick: l,
                      children: "Browse collections",
                    }),
                  ],
                })
              : s.jsxs(s.Fragment, {
                  children: [
                    s.jsx("ul", {
                      className: "cart-lines",
                      children: e.map((c) =>
                        s.jsxs(
                          "li",
                          {
                            className: "cart-line",
                            children: [
                              s.jsx(M, {
                                to: `/product/${c.slug}`,
                                onClick: l,
                                className: "cart-line__media",
                                children: s.jsx("img", {
                                  src: c.image,
                                  alt: c.name,
                                  loading: "lazy",
                                }),
                              }),
                              s.jsxs("div", {
                                className: "cart-line__body",
                                children: [
                                  s.jsxs("div", {
                                    className: "cart-line__top",
                                    children: [
                                      s.jsx(M, {
                                        to: `/product/${c.slug}`,
                                        onClick: l,
                                        children: c.name,
                                      }),
                                      s.jsx("button", {
                                        type: "button",
                                        className: "cart-line__remove",
                                        onClick: () => i(c.key),
                                        "aria-label": `Remove ${c.name} from bag`,
                                        children: "Remove",
                                      }),
                                    ],
                                  }),
                                  s.jsx("ul", {
                                    className: "cart-line__options",
                                    children: c.selections.map((h) =>
                                      s.jsxs(
                                        "li",
                                        {
                                          children: [
                                            h.variantName,
                                            ": ",
                                            s.jsx("span", {
                                              children: h.option,
                                            }),
                                          ],
                                        },
                                        h.variantId,
                                      ),
                                    ),
                                  }),
                                  s.jsxs("div", {
                                    className: "cart-line__foot",
                                    children: [
                                      s.jsxs("div", {
                                        className: "qty",
                                        role: "group",
                                        "aria-label": `Quantity for ${c.name}`,
                                        children: [
                                          s.jsx("button", {
                                            type: "button",
                                            onClick: () =>
                                              o(c.key, c.quantity - 1),
                                            disabled: c.quantity <= 1,
                                            "aria-label": "Decrease quantity",
                                            children: s.jsx($d, {
                                              width: 14,
                                              height: 14,
                                            }),
                                          }),
                                          s.jsx("span", {
                                            "aria-live": "polite",
                                            children: c.quantity,
                                          }),
                                          s.jsx("button", {
                                            type: "button",
                                            onClick: () =>
                                              o(c.key, c.quantity + 1),
                                            disabled:
                                              c.quantity >= c.maxQuantity,
                                            "aria-label": "Increase quantity",
                                            children: s.jsx(Oo, {
                                              width: 14,
                                              height: 14,
                                            }),
                                          }),
                                        ],
                                      }),
                                      s.jsx("strong", {
                                        children: money(
                                          c.unitPrice * c.quantity,
                                        ),
                                      }),
                                    ],
                                  }),
                                  c.quantity >= c.maxQuantity &&
                                    s.jsx("p", {
                                      className: "cart-line__stock",
                                      children:
                                        "Maximum available quantity reached",
                                    }),
                                ],
                              }),
                            ],
                          },
                          c.key,
                        ),
                      ),
                    }),
                    s.jsxs("footer", {
                      className: "cart-drawer__foot",
                      children: [
                        s.jsxs("div", {
                          className: "cart-subtotal",
                          children: [
                            s.jsx("span", { children: "Subtotal" }),
                            s.jsx("strong", { children: money(t) }),
                          ],
                        }),
                        s.jsx("p", {
                          className: "hint",
                          children: store.delivery,
                        }),
                        s.jsxs(M, {
                          to: "/checkout",
                          className: "btn btn--block",
                          onClick: l,
                          children: [
                            "Checkout",
                            s.jsx(Un, { width: 16, height: 16 }),
                          ],
                        }),
                        s.jsx("button", {
                          type: "button",
                          className: "link-underline cart-continue",
                          onClick: l,
                          children: "Continue shopping",
                        }),
                      ],
                    }),
                  ],
                }),
          ],
        }),
      ],
    })
  );
}
function Reveal({
  children: e,
  as: t = "div",
  delay: n = 0,
  className: r = "",
  id: l,
}) {
  const i = v.useRef(null),
    [o, a] = v.useState(!1);
  return (
    v.useEffect(() => {
      const u = i.current;
      if (!u) return;
      if (
        (typeof window < "u" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
        typeof IntersectionObserver > "u"
      ) {
        a(!0);
        return;
      }
      const h = new IntersectionObserver(
        (p) => {
          p.forEach((g) => {
            g.isIntersecting && (a(!0), h.disconnect());
          });
        },
        { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
      );
      return (h.observe(u), () => h.disconnect());
    }, []),
    s.jsx(t, {
      ref: i,
      id: l,
      className: `reveal ${o ? "is-visible" : ""} ${r}`.trim(),
      style: { "--reveal-delay": `${n}ms` },
      children: e,
    })
  );
}
function showDraft() {
  const panel = document.querySelector(".checkout__preview");
  panel.open = true;
  panel.querySelector("pre").focus();
}
const emptyCustomer = { name: "", phone: "", city: "", address: "", notes: "" };
function Checkout() {
  const { items: e, subtotal: t, count: n, clearCart: r } = useCart(),
    l = ri(),
    [i, o] = v.useState(emptyCustomer),
    [a, u] = v.useState({}),
    [c, h] = v.useState(!1);
  v.useEffect(() => {
    document.title = `Checkout — ${store.name}`;
  }, []);
  const x = (k, f) => {
      const d = { ...i, [k]: f };
      (o(d), u((m) => ({ ...m, [k]: void 0 })));
    },
    y = () => {
      const k = {};
      return (
        i.name.trim().length < 2 &&
          (k.name = "Please enter the name for the order."),
        i.phone &&
          i.phone.replace(/\D/g, "").length < 7 &&
          (k.phone = "Enter a reachable phone number, or leave this blank."),
        u(k),
        Object.keys(k).length === 0
      );
    },
    w = (k) => {
      (k.preventDefault(),
        y() && (store.whatsapp ? (openOrder(e, i), h(!0)) : showDraft()));
    };
  return e.length === 0 && !c
    ? s.jsxs("div", {
        className: "container checkout-empty",
        children: [
          s.jsx("p", { className: "eyebrow", children: "Checkout" }),
          s.jsx("h1", { children: "Your bag is empty" }),
          s.jsx("p", {
            children:
              "Add a piece to your bag and your order summary will appear here.",
          }),
          s.jsxs("div", {
            className: "checkout-empty__actions",
            children: [
              s.jsx(M, {
                to: "/shop",
                className: "btn",
                children: "Shop the collection",
              }),
              s.jsx(M, {
                to: "/collections",
                className: "btn btn--outline",
                children: "Explore collections",
              }),
            ],
          }),
        ],
      })
    : c
      ? s.jsxs("div", {
          className: "container checkout-done",
          children: [
            s.jsx("span", {
              className: "checkout-done__icon",
              "aria-hidden": "true",
              children: s.jsx(nt, { width: 26, height: 26 }),
            }),
            s.jsx("p", { className: "eyebrow", children: "Almost there" }),
            s.jsx("h1", { children: "Your order is ready in WhatsApp" }),
            s.jsxs("p", {
              children: [
                "WhatsApp should have opened with your order details. ",
                s.jsx("strong", { children: "Send the message" }),
                " so the store can confirm availability, delivery cost and payment. Your order is not confirmed until we reply.",
              ],
            }),
            s.jsxs("div", {
              className: "checkout-done__actions",
              children: [
                s.jsxs("a", {
                  className: "btn",
                  href: orderLink(orderMessage(e, i)),
                  target: "_blank",
                  rel: "noopener noreferrer",
                  children: [
                    s.jsx(nt, { width: 16, height: 16 }),
                    "Open WhatsApp again",
                  ],
                }),
                s.jsx("button", {
                  type: "button",
                  className: "btn btn--outline",
                  onClick: () => {
                    (r(), l("/shop"));
                  },
                  children: "Start a new order",
                }),
              ],
            }),
            s.jsxs("p", {
              className: "hint",
              children: [
                "If WhatsApp did not open, message us directly on",
                " ",
                s.jsx("a", {
                  href: orderLink(),
                  target: "_blank",
                  rel: "noopener noreferrer",
                  children: contact.whatsappDisplay,
                }),
                ".",
              ],
            }),
          ],
        })
      : s.jsxs("div", {
          className: "container checkout",
          children: [
            s.jsxs("nav", {
              className: "crumbs",
              "aria-label": "Breadcrumb",
              children: [
                s.jsx(M, { to: "/shop", children: "Shop" }),
                s.jsx("span", { "aria-hidden": "true", children: "/" }),
                s.jsx("span", { "aria-current": "page", children: "Checkout" }),
              ],
            }),
            s.jsxs("header", {
              className: "checkout__head",
              children: [
                s.jsx("p", { className: "eyebrow", children: "Checkout" }),
                s.jsx("h1", {
                  children: store.whatsapp
                    ? "Order via WhatsApp"
                    : "Preview order",
                }),
                s.jsx("p", {
                  children:
                    "Review your selections and delivery details before sending your order request.",
                }),
              ],
            }),
            s.jsxs("div", {
              className: "checkout__grid",
              children: [
                s.jsxs("form", {
                  className: "checkout__form",
                  onSubmit: w,
                  noValidate: !0,
                  children: [
                    s.jsxs("fieldset", {
                      className: "checkout__block",
                      children: [
                        s.jsxs("legend", {
                          children: [
                            s.jsx("span", { children: "01" }),
                            " Your details",
                          ],
                        }),
                        s.jsxs("div", {
                          className: "field",
                          children: [
                            s.jsx("label", {
                              htmlFor: "co-name",
                              children: "Full name *",
                            }),
                            s.jsx("input", {
                              id: "co-name",
                              type: "text",
                              autoComplete: "name",
                              value: i.name,
                              onChange: (k) => x("name", k.target.value),
                              "aria-invalid": !!a.name,
                              "aria-describedby": a.name
                                ? "co-name-error"
                                : void 0,
                              placeholder: "Your full name",
                            }),
                            a.name &&
                              s.jsx("p", {
                                className: "field-error",
                                id: "co-name-error",
                                children: a.name,
                              }),
                          ],
                        }),
                        s.jsxs("div", {
                          className: "field",
                          children: [
                            s.jsx("label", {
                              htmlFor: "co-phone",
                              children: "Phone / WhatsApp (optional)",
                            }),
                            s.jsx("input", {
                              id: "co-phone",
                              type: "tel",
                              inputMode: "tel",
                              autoComplete: "tel",
                              value: i.phone,
                              onChange: (k) => x("phone", k.target.value),
                              "aria-invalid": !!a.phone,
                              "aria-describedby": a.phone
                                ? "co-phone-error"
                                : void 0,
                              placeholder: "Phone number",
                            }),
                            a.phone &&
                              s.jsx("p", {
                                className: "field-error",
                                id: "co-phone-error",
                                children: a.phone,
                              }),
                          ],
                        }),
                      ],
                    }),
                    s.jsxs("fieldset", {
                      className: "checkout__block",
                      children: [
                        s.jsxs("legend", {
                          children: [
                            s.jsx("span", { children: "02" }),
                            " Delivery (optional)",
                          ],
                        }),
                        s.jsxs("div", {
                          className: "field",
                          children: [
                            s.jsx("label", {
                              htmlFor: "co-city",
                              children: "City / state",
                            }),
                            s.jsx("input", {
                              id: "co-city",
                              type: "text",
                              autoComplete: "address-level2",
                              value: i.city,
                              onChange: (k) => x("city", k.target.value),
                              placeholder: "City, region",
                            }),
                          ],
                        }),
                        s.jsxs("div", {
                          className: "field",
                          children: [
                            s.jsx("label", {
                              htmlFor: "co-address",
                              children: "Delivery address",
                            }),
                            s.jsx("input", {
                              id: "co-address",
                              type: "text",
                              autoComplete: "street-address",
                              value: i.address,
                              onChange: (k) => x("address", k.target.value),
                              placeholder: "Street, area, landmark",
                            }),
                          ],
                        }),
                        s.jsxs("div", {
                          className: "field",
                          children: [
                            s.jsx("label", {
                              htmlFor: "co-notes",
                              children: "Order notes",
                            }),
                            s.jsx("textarea", {
                              id: "co-notes",
                              value: i.notes,
                              onChange: (k) => x("notes", k.target.value),
                              placeholder:
                                "Custom colour, install preference, gift note…",
                            }),
                          ],
                        }),
                      ],
                    }),
                    s.jsxs("fieldset", {
                      className: "checkout__block checkout__block--flat",
                      children: [
                        s.jsxs("legend", {
                          children: [
                            s.jsx("span", { children: "03" }),
                            " Review & send",
                          ],
                        }),
                        s.jsx("p", {
                          className: "hint",
                          children: store.whatsapp
                            ? "No payment is taken here. Your order is confirmed by the store after your message."
                            : "Preview only. No WhatsApp number is configured. Review the order message below; nothing will be sent.",
                        }),
                        s.jsxs("button", {
                          type: "submit",
                          className: "btn btn--block checkout__submit",
                          children: [
                            s.jsx(nt, { width: 17, height: 17 }),
                            store.whatsapp
                              ? "Order via WhatsApp"
                              : "Preview order",
                          ],
                        }),
                        s.jsxs("p", {
                          className: "checkout__secure",
                          children: [
                            s.jsx(Os, { width: 13, height: 13 }),
                            " Your details are only used to prepare your message.",
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
                s.jsxs("aside", {
                  className: "checkout__summary",
                  "aria-labelledby": "summary-title",
                  children: [
                    s.jsxs("h2", {
                      id: "summary-title",
                      children: [
                        "Order summary ",
                        s.jsxs("span", {
                          children: [n, " ", n === 1 ? "item" : "items"],
                        }),
                      ],
                    }),
                    s.jsx("ul", {
                      className: "checkout__items",
                      children: e.map((k) =>
                        s.jsxs(
                          "li",
                          {
                            children: [
                              s.jsx("img", {
                                src: k.image,
                                alt: k.name,
                                loading: "lazy",
                              }),
                              s.jsxs("div", {
                                children: [
                                  s.jsx("p", { children: k.name }),
                                  s.jsx("small", {
                                    children: k.selections
                                      .map(
                                        (f) => `${f.variantName}: ${f.option}`,
                                      )
                                      .join(" · "),
                                  }),
                                  s.jsxs("small", {
                                    children: ["Qty ", k.quantity],
                                  }),
                                ],
                              }),
                              s.jsx("strong", {
                                children: money(k.unitPrice * k.quantity),
                              }),
                            ],
                          },
                          k.key,
                        ),
                      ),
                    }),
                    s.jsxs("div", {
                      className: "checkout__totals",
                      children: [
                        s.jsxs("div", {
                          children: [
                            s.jsx("span", { children: "Subtotal" }),
                            s.jsx("strong", { children: money(t) }),
                          ],
                        }),
                        s.jsxs("div", {
                          children: [
                            s.jsx("span", { children: "Delivery" }),
                            s.jsx("span", {
                              children: "Confirmed on WhatsApp",
                            }),
                          ],
                        }),
                      ],
                    }),
                    s.jsxs("details", {
                      className: "checkout__preview",
                      open: !0,
                      children: [
                        s.jsxs("summary", {
                          children: [
                            "Message preview",
                            s.jsx(Chevron, {
                              width: 16,
                              height: 16,
                              className: "preview-chevron",
                            }),
                          ],
                        }),
                        s.jsx("pre", {
                          tabIndex: -1,
                          children: orderMessage(e, i),
                        }),
                      ],
                    }),
                    s.jsx(M, {
                      to: "/shop",
                      className: "link-underline checkout__back",
                      children: "Continue shopping",
                    }),
                  ],
                }),
              ],
            }),
          ],
        });
}
function NotFound() {
  return (
    v.useEffect(() => {
      document.title = `Page not found — ${store.name}`;
    }, []),
    s.jsxs("div", {
      className: "container not-found",
      children: [
        s.jsx("p", { className: "eyebrow", children: "404" }),
        s.jsx("h1", { children: "This page has moved on" }),
        s.jsx("p", {
          children:
            "The link may be out of date. The collection is still where you left it.",
        }),
        s.jsxs("div", {
          className: "not-found__actions",
          children: [
            s.jsx(M, { to: "/", className: "btn", children: "Back home" }),
            s.jsx(M, {
              to: "/shop",
              className: "btn btn--outline",
              children: "Shop all hair",
            }),
          ],
        }),
      ],
    })
  );
}
function Scroll() {
  const { pathname: e, hash: t } = Ut();
  return (
    v.useEffect(() => {
      if (t) {
        const n = document.getElementById(t.slice(1));
        if (n) {
          n.scrollIntoView({ behavior: "auto", block: "start" });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    }, [e, t]),
    null
  );
}
function Feedback() {
  const { toast: e, isOpen: t, openCart: oc, dismissToast: dx } = useCart();
  return s.jsxs(s.Fragment, {
    children: [
      store.whatsapp &&
        s.jsx("a", {
          className: "wa-float",
          href: orderLink(`Hello ${store.name}, I have a question.`),
          target: "_blank",
          rel: "noopener noreferrer",
          "aria-label": `Chat with ${store.name} on WhatsApp at ${contact.whatsappDisplay}`,
          children: s.jsx(nt, { width: 22, height: 22 }),
        }),
      s.jsx("div", {
        className: `toast ${e && !t ? "is-visible" : ""}`,
        role: "status",
        "aria-live": "polite",
        "aria-atomic": "true",
        children: e
          ? s.jsxs(s.Fragment, {
              children: [
                s.jsxs("span", {
                  className: "toast__text",
                  children: [
                    s.jsx("strong", {
                      className: "toast__name",
                      children:
                        typeof e === "string"
                          ? e
                          : e.increased
                            ? `${e.name} \u00b7 quantity ${e.quantity}`
                            : `${e.name} added to your bag`,
                    }),
                    typeof e === "object" && e.options
                      ? s.jsx("span", { className: "toast__opt", children: e.options })
                      : null,
                  ],
                }),
                s.jsx("button", {
                  type: "button",
                  className: "toast__action",
                  onClick: () => {
                    (dx(), oc());
                  },
                  children: "View bag",
                }),
              ],
            })
          : null,
      }),
    ],
  });
}

function Dock() {
  return s.jsxs("nav", {
    className: "mobile-dock",
    "aria-label": "Quick navigation",
    children: [
      s.jsxs(M, {
        to: "/",
        children: [s.jsx(Home, { width: 21, height: 21 }), s.jsx("span", { children: "Home" })],
      }),
      s.jsxs(M, {
        to: "/shop",
        children: [
          s.jsx(Wig, { width: 21, height: 21 }),
          s.jsx("span", { children: "Shop" }),
        ],
      }),
      s.jsxs(M, {
        to: "/collections",
        children: [
          s.jsxs("svg", {
            ...Ie({ width: 21, height: 21 }),
            children: [
              s.jsx("rect", { x: "3.8", y: "3.8", width: "7", height: "7", rx: "1.3" }),
              s.jsx("rect", { x: "13.2", y: "3.8", width: "7", height: "7", rx: "1.3" }),
              s.jsx("rect", { x: "3.8", y: "13.2", width: "7", height: "7", rx: "1.3" }),
              s.jsx("rect", { x: "13.2", y: "13.2", width: "7", height: "7", rx: "1.3" }),
            ],
          }),
          s.jsx("span", { children: "Collections" }),
        ],
      }),
      s.jsxs(M, {
        to: "/contact",
        children: [s.jsx(nt, { width: 21, height: 21 }), s.jsx("span", { children: "Contact" })],
      }),
    ],
  });
}
export {
  CartProvider,
  useCart,
  Header,
  Announce,
  Drawer,
  Checkout,
  NotFound,
  Scroll,
  Feedback,
  Reveal,
  search,
  Dock,
  nt as WhatsApp,
  Is as Star,
  BenefitIcon,
  Chevron,
  Wig,
  ArrowLeft,
  Trash,
  Un as ArrowRight,
  ii as CloseIcon,
  Oo as PlusIcon,
  $d as MinusIcon,
  Texture,
  Lengths,
  Truck,
  Support,
  Dm as Instagram,
};
