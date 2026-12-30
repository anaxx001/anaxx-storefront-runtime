import {
  Qp as useParams,
  v as React,
  Di as DOM,
  ym as Router,
  am as Routes,
  rt as Route,
  Ut as useLocation,
  ri as useNavigate,
  M as Link,
} from "../assets/runtime.js";
import { store, products, categories, collections, money } from "./model.js";
import { apply } from "./theme.js";
import {
  CartProvider,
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
  Star,
  BenefitIcon,
  ArrowRight,
  Chevron,
} from "./growth.js";
import {
  h,
  box,
  image,
  link,
  useTitle,
  Grid,
  Product,
  chat,
} from "./products.js";
const collectionUrl = (name) => "/shop?collection=" + encodeURIComponent(name);
const title = (label, text, body) =>
  box(
    "page-hero",
    box(
      "container page-hero__inner",
      h("p", { className: "eyebrow" }, label),
      h("h1", null, text),
      body && h("p", { className: "page-hero__support" }, body),
    ),
  );
function Empty() {
  return box(
    "store-notice",
    h("h2", null, "The collection is being refreshed"),
    link("/contact", "Contact the studio"),
  );
}
function CategoryRow() {
  return (
    categories.length > 0 &&
    h(
      "section",
      { className: "container", "aria-labelledby": "categories-title" },
      h(
        "h2",
        { id: "categories-title", className: "visually-hidden" },
        "Browse categories",
      ),
      box(
        "c-grid",
        categories.map((c) =>
          h(
            Reveal,
            { className: "c-grid__cell", key: c.id },
            h(
              Link,
              { className: "c-tile", to: "/shop?category=" + c.id },
              c.image ? image(c.image) : box("c-tile__image-empty"),
              box(
                "c-tile__body",
                h("span", { className: "c-tile__name" }, c.name),
              ),
            ),
          ),
        ),
      ),
    )
  );
}
function useGrowthDesktopHero(query = "(min-width: 900px)") {
  const [enabled, setEnabled] = React.useState(() => window.matchMedia(query).matches);
  React.useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setEnabled(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return enabled;
}
function GrowthDesktopHero({ hero, benefits }) {
  const wideDesktop = useGrowthDesktopHero("(min-width: 900px)");
  const desktopImage = hero.desktopImage || hero.image;
  const [bannerFailed, setBannerFailed] = React.useState(false);
  const portraitImage = bannerFailed && hero.desktopImage ? hero.image : desktopImage;
  const banner = wideDesktop && Boolean(hero.desktopImage) && !bannerFailed;
  const [portraitLoaded, setPortraitLoaded] = React.useState(!hero.image);
  const [bannerLoaded, setBannerLoaded] = React.useState(!hero.desktopImage);
  const loaded = banner ? bannerLoaded : portraitLoaded;
  const marks = (benefits || []).slice(0, 3);
  return h(
    "section",
    { className: "growth-desktop-hero" + (banner ? " growth-desktop-hero--banner" : "") + (loaded ? " is-loaded" : "") },
    h(
      "div",
      { className: "growth-desktop-hero__media", style: { perspective: "1px" } },
      banner
        ? h(
            "div",
            { className: "growth-desktop-hero__banner" },
            h("img", {
              className: "growth-desktop-hero__banner-image",
              src: hero.desktopImage,
              alt: hero.alt,
              decoding: "async",
              width: 1920,
              height: 1080,
              ref: (node) => {
                if (node) node.setAttribute("fetchpriority", "high");
              },
              style: { objectPosition: hero.desktopPosition },
              onLoad: () => setBannerLoaded(true),
              onError: () => setBannerFailed(true),
            }),
          )
        : hero.image
        ? h(
            React.Fragment,
            null,
            h("img", {
              className: "growth-desktop-hero__backdrop",
              src: portraitImage,
              alt: "",
              decoding: "async",
              "aria-hidden": "true",
              style: { objectPosition: hero.position },
            }),
            h(
              "div",
              { className: "growth-desktop-hero__portrait" },
              h("img", {
                className: "growth-desktop-hero__image",
                src: portraitImage,
                alt: hero.alt,
                decoding: "async",
                width: 1024,
                height: 1536,
                ref: (node) => {
                  if (node) node.setAttribute("fetchpriority", "high");
                },
                onLoad: () => setPortraitLoaded(true),
                onError: () => setPortraitLoaded(true),
              }),
            ),
          )
        : h("div", { className: "growth-desktop-hero__image-empty" }),
      h("span", { className: "growth-desktop-hero__veil", "aria-hidden": "true" }),
    ),
    h(
      "div",
      { className: "growth-desktop-hero__content" },
      h("p", { className: "growth-desktop-hero__eyebrow" }, hero.eyebrow),
      h(
        "h1",
        { className: "growth-desktop-hero__title" },
        hero.lines.map((line, i) =>
          h(
            "span",
            { className: "growth-desktop-hero__line" + (i === 1 ? " growth-desktop-hero__line--em" : ""), key: i },
            line,
          ),
        ),
      ),
      h("p", { className: "growth-desktop-hero__support" }, hero.description),
      h(
        "div",
        { className: "growth-desktop-hero__ctas" },
        link("/shop", hero.button, "growth-desktop-hero__button growth-desktop-hero__button--light"),
        link("/collections", "Collections", "growth-desktop-hero__button growth-desktop-hero__button--ghost"),
      ),
    ),
    h(
      "div",
      { className: "growth-desktop-hero__foot" },
      h(
        "span",
        { className: "growth-desktop-hero__scroll" },
        h("span", { className: "growth-desktop-hero__scroll-line", "aria-hidden": "true" }),
        "Scroll to explore",
      ),
      h(
        "span",
        { className: "growth-desktop-hero__marks" },
        marks.map((text, i) => h("span", { key: i }, text)),
      ),
    ),
  );
}
function GrowthGalleryHero({ hero, heroFrames }) {
  return h(
    "section",
    { className: "hero is-loaded hero--gallery-" + heroFrames.length },
    h(
      "div",
      { className: "hero__gallery" },
      heroFrames.length
        ? heroFrames.map(([side, src]) =>
            h(
              "div",
              { className: "hero__frame hero__frame--" + side },
              image(src, hero.alt, {
                loading: "eager",
                fetchpriority: "high",
                style: { objectPosition: "center" },
              }),
            ),
          )
        : h("div", { className: "hero__image-empty" }),
    ),
    h("div", { className: "hero__veil" }),
    h(
      "div",
      { className: "hero__content container" },
      h("p", { className: "hero__eyebrow" }, hero.eyebrow),
      h(
        "h1",
        { className: "hero__title" },
        hero.lines.map((line, i) => h("span", { className: "hero__line", key: i }, line)),
      ),
      h("p", { className: "hero__support" }, hero.description),
      h(
        "div",
        { className: "hero__ctas" },
        link("/shop", hero.button, "btn btn--light"),
        link("/collections", "Collections", "btn btn--ghost"),
      ),
    ),
  );
}
function Home() {
  useTitle("");
  const { hero, benefits, promotion } = store;
  const featured = products.filter((p) => p.featured);
  const spotlight = featured.length ? featured : products.slice(0, 4);
  const recent = [...products]
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, 4);
  const heroImages = hero.images || { left: "", center: hero.image || "", right: "" };
  const heroFrames = hero.mobileImage
    ? [["center", hero.mobileImage]]
    : [
        ["left", heroImages.left],
        ["center", heroImages.center || hero.image],
        ["right", heroImages.right],
      ].filter(([, src]) => typeof src === "string" && src);
  const desktopHero = useGrowthDesktopHero();
  return h(
    React.Fragment,
    null,
    desktopHero
      ? h(GrowthDesktopHero, { hero, benefits })
      : h(GrowthGalleryHero, { hero, heroFrames }),
    benefits?.length > 0 &&
      box(
        "marquee hero-trust",
        box(
          "marquee__track",
          h(
            "ul",
            null,
            benefits.map((text, i) => h("li", { key: i }, h(BenefitIcon, { index: i, width: 18, height: 18 }), text)),
          ),
        ),
      ),
    h(CategoryRow),
    h(
      "section",
      { className: "container picks", "aria-labelledby": "bestsellers-title" },
      box(
        "section-head",
        h("h2", { id: "bestsellers-title" }, store.featuredTitle),
        link("/shop", store.featuredLink || "View all"),
      ),
      spotlight.length ? h(Grid, { list: spotlight }) : h(Empty),
    ),
    promotion &&
      h(
        Reveal,
        { className: "container" },
        box(
          "story split-promo",
          image(promotion.image, promotion.alt),
          box(
            "copy",
            h("p", { className: "eyebrow" }, promotion.eyebrow || "In focus"),
            h("h2", null, promotion.title),
            h("p", null, promotion.body),
            link(
              collections.includes(promotion.collection)
                ? collectionUrl(promotion.collection)
                : "/shop",
              promotion.button,
              "btn",
            ),
          ),
        ),
      ),
    recent.length > 0 &&
      box(
        "container picks",
        box(
          "section-head",
          h("h2", null, store.newArrivalsTitle || "New arrivals"),
          link("/shop?filter=new", store.newArrivalsLink || "View new"),
        ),
        h(Grid, { list: recent }),
      ),
    box(
      "container home-note",
      h("h2", null, store.tagline),
      h("p", null, store.description),
      link("/about", store.aboutLink || "Our story"),
    ),
  );
}
const attributes = new Map();
for (const p of products) {
  for (const [key, val] of [
    ...Object.entries(p.specs),
    ...p.variants.flatMap((g) =>
      g.options
        .filter((o) => o.available !== false)
        .map((o) => [g.name, o.label]),
    ),
  ]) {
    if (!attributes.has(key)) attributes.set(key, new Set());
    attributes.get(key).add(val);
  }
}
function Shop() {
  const { search: query } = useLocation(),
    navigate = useNavigate();
  const params = new URLSearchParams(query);
  const get = (key) => params.get(key) || "";
  const [open, toggle] = React.useState(false);
  const [count, setCount] = React.useState(8);
  const update = (key, value) => {
    if (value) params.set(key, value);
    else params.delete(key);
    setCount(8);
    navigate("/shop" + (params.size ? "?" + params : ""), { replace: true });
  };
  const category = categories.find((c) => c.id === get("category"));
  const heading = get("q")
    ? `Results for “${get("q")}”`
    : category?.name || get("collection") || "Shop all hair";
  useTitle(heading);
  const filtered = (get("q") ? search(get("q")) : products).filter((p) => {
    if (
      (get("category") && p.category !== get("category")) ||
      (get("collection") && !p.collections.includes(get("collection")))
    )
      return false;
    if (
      (get("filter") === "new" && !p.isNew) ||
      (get("stock") && !p.stock) ||
      (get("max") && p.minimum > Number(get("max")))
    )
      return false;
    if (
      get("texture") &&
      p.specs.Texture?.toLowerCase() !== get("texture").toLowerCase()
    )
      return false;
    return [...attributes.keys()].every((key) => {
      const value = get("attr:" + key);
      return (
        !value ||
        p.specs[key] === value ||
        p.variants.some(
          (g) =>
            g.name === key &&
            g.options.some((o) => o.available !== false && o.label === value),
        )
      );
    });
  });
  const sorts = {
    category: (a, b) => a.categoryName.localeCompare(b.categoryName),
    "price-asc": (a, b) => a.minimum - b.minimum,
    "price-desc": (a, b) => b.minimum - a.minimum,
    name: (a, b) => a.name.localeCompare(b.name),
    newest: (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
    featured: (a, b) => Number(!!b.featured) - Number(!!a.featured),
  };
  if (Object.hasOwn(sorts, get("sort"))) filtered.sort(sorts[get("sort")]);
  else if (!get("q")) filtered.sort(sorts.featured);
  const select = (label, key, options) =>
    h(
      "label",
      { key },
      label,
      h(
        "select",
        { value: get(key), onChange: (e) => update(key, e.target.value) },
        h("option", { value: "" }, "All"),
        options.map((option) =>
          h("option", { value: option, key: option }, option),
        ),
      ),
    );
  const reset = () => {
    setCount(8);
    navigate("/shop", { replace: true });
  };
  return h(
    React.Fragment,
    null,
    title("The collection", heading, category?.caption),
    box(
      "container shop",
      box(
        "shop__cats",
        [{ id: "", name: "All hair" }, ...categories].map((c) =>
          h(
            "button",
            {
              className:
                "chip" + (get("category") === c.id ? " is-active" : ""),
              key: c.id,
              "aria-pressed": get("category") === c.id,
              onClick: () => update("category", c.id),
            },
            c.name,
          ),
        ),
      ),
      box(
        "growth-shopbar",
        box(
          "growth-shopbar__count",
          `${filtered.length} ${filtered.length === 1 ? "piece" : "pieces"}`,
        ),
        box(
          "growth-shopbar__actions",
          h(
            "button",
            {
              className: "filter-toggle",
              "aria-expanded": open,
              onClick: () => toggle(!open),
            },
            open ? "Hide filters" : "Filters",
            h(Chevron, { width: 15, height: 15, className: "filter-toggle__chev" }),
          ),
          h(
            "label",
            { className: "shop__sort" },
            h(
              "select",
              {
                "aria-label": "Sort products",
                value: get("sort"),
                onChange: (e) => update("sort", e.target.value),
              },
              h("option", { value: "" }, get("q") ? "Relevance" : "Featured"),
              Object.entries({
                "price-asc": "Price: low to high",
                "price-desc": "Price: high to low",
                name: "Name A–Z",
                category: "By category",
                newest: "Newest",
              }).map(([value, label]) =>
                h("option", { key: value, value }, label),
              ),
            ),
          ),
        ),
      ),
      open &&
        box(
          "growth-filters",
          collections.length > 0 &&
            select("Collection", "collection", collections),
          [...attributes].map(([key, options]) =>
            select(key, "attr:" + key, [...options]),
          ),
          h(
            "label",
            null,
            `Max. price (${store.currency})`,
            h("input", {
              type: "number",
              min: 0,
              inputMode: "numeric",
              value: get("max"),
              onChange: (e) => update("max", e.target.value),
            }),
          ),
          h(
            "label",
            null,
            "In stock only",
            h("input", {
              type: "checkbox",
              checked: !!get("stock"),
              onChange: (e) => update("stock", e.target.checked ? "yes" : ""),
            }),
          ),
        ),
      params.size > 0 &&
        h(
          "button",
          { className: "growth-filter-reset", onClick: reset },
          "Clear all filters",
        ),
      !products.length
        ? h(Empty)
        : !filtered.length
          ? box(
              "shop__empty",
              h("h2", null, "No matching pieces"),
              h(
                "button",
                { className: "btn", onClick: reset },
                "Reset filters",
              ),
            )
          : h(Grid, { list: filtered.slice(0, count) }),
      count < filtered.length &&
        box(
          "p-grid__more",
          h(
            "button",
            {
              className: "btn btn--outline",
              onClick: () => setCount(count + 8),
            },
            "Load more pieces",
          ),
        ),
    ),
  );
}
function Collections() {
  useTitle("Collections");
  const groups = collections.map((name) => ({
    name,
    image: products.find((p) => p.collections.includes(name)).images[0].src,
    to: collectionUrl(name),
  }));
  return h(
    React.Fragment,
    null,
    title("Collections", "Find your finish", store.tagline),
    box(
      "container collect",
      box(
        "edits",
        groups.map((g) =>
          h(
            Link,
            { key: g.name, to: g.to },
            image(g.image),
            h(
              "h2",
              null,
              g.name,
              h(ArrowRight, { width: 18, height: 18, className: "edit-arrow" }),
            ),
          ),
        ),
      ),
      h("h2", null, "Shop by category"),
      h(CategoryRow),
      box(
        "collect-guide",
        h("h2", null, "Looking for a particular fit?"),
        link("/shop", "Browse with filters", "btn"),
      ),
    ),
  );
}
function About() {
  useTitle("About");
  const { about } = store;
  return box(
    "container",
    box(
      "story",
      about.image ? image(about.image, about.alt, { loading: "eager" }) : box("story__image-empty"),
      box(
        "copy",
        h("p", { className: "eyebrow" }, "About " + store.name),
        h("h1", null, about.title),
        about.paragraphs.map((text, i) => h("p", { key: i }, text)),
        link("/shop", "Discover the collection", "btn"),
      ),
    ),
  );
}
function FAQ() {
  useTitle("FAQ");
  return h(
    React.Fragment,
    null,
    title("Customer care", "Frequently asked questions"),
    box(
      "container reading",
      store.faq.map(({ question, answer }, i) =>
        h(
          "details",
          { className: "faq", key: i },
          h("summary", null, question),
          h("p", null, answer),
        ),
      ),
      link("/policies", "Delivery & policies"),
    ),
  );
}
function Policies() {
  const { slug } = useParams();
  const items = store.policies.filter((p) => !slug || p.id === slug);
  useTitle(items[0]?.title && slug ? items[0].title : "Policies");
  return items.length
    ? h(
        React.Fragment,
        null,
        title("Customer care", "Store policies"),
        box(
          "container reading",
          items.map((item) =>
            h(
              "section",
              { key: item.id, id: item.id },
              h("h2", null, item.title),
              h("p", null, item.body),
            ),
          ),
          link("/contact", "Contact the studio"),
        ),
      )
    : h(NotFound);
}
function Contact() {
  useTitle("Contact");
  return h(
    React.Fragment,
    null,
    title("Contact", "Talk to the studio", store.contact),
    box(
      "container contact reading",
      box(
        "contact__primary",
        h("h2", null, store.name),
        store.location && h("p", null, store.location),
        store.hours && h("p", null, store.hours),
        store.preview &&
          h("p", null, "Preview studio · Messaging is not connected."),
        box(
          "contact__actions",
          chat(
            "I would like help choosing a piece.",
            "Chat on WhatsApp",
            "btn",
          ),
          store.email &&
            h(
              "a",
              { className: "btn btn--outline", href: "mailto:" + store.email },
              store.email,
            ),
          store.socials.map(([name, url]) =>
            h(
              "a",
              { key: name, className: "btn btn--outline", href: url },
              name,
            ),
          ),
        ),
      ),
      h(
        "section",
        { id: "delivery" },
        h("h2", null, "Delivery"),
        h("p", null, store.delivery),
        link("/policies", "Policies & care"),
      ),
      h(
        "section",
        { id: "ordering" },
        link("/faq", "Frequently asked questions"),
      ),
    ),
  );
}
function Footer() {
  return h(
    "footer",
    { className: "site-footer" },
    box(
      "container",
      box(
        "footer-layout",
        box(
          "footer-brand",
          h("h2", null, store.name),
          h("p", null, store.description),
          chat("I would like some advice.", "WhatsApp", "btn btn--light"),
        ),
        box(
          "footer-links",
          link("/shop", "Shop", ""),
          link("/collections", "Collections", ""),
          link("/about", "About", ""),
          link("/faq", "FAQs", ""),
          link("/contact", "Contact", ""),
        ),
        box(
          "footer-links",
          store.policies.map((p) =>
            h(Link, { key: p.id, to: "/policies/" + p.id }, p.title),
          ),
          store.socials.map(([name, url]) =>
            h("a", { key: name, href: url }, name),
          ),
        ),
      ),
      box(
        "site-footer__bottom",
        `© ${new Date().getFullYear()} ${store.name}`,
        store.footer,
      ),
    ),
  );
}
const routes = {
  "/": Home,
  "/shop": Shop,
  "/product/:slug": Product,
  "/collections": Collections,
  "/about": About,
  "/faq": FAQ,
  "/contact": Contact,
  "/policies": Policies,
  "/policies/:slug": Policies,
  "/checkout": Checkout,
  "*": NotFound,
};
function Shell() {
  const { pathname } = useLocation();
  return h(
    React.Fragment,
    null,
    h("a", { className: "skip-link", href: "#main" }, "Skip to content"),
    h(Announce),
    h(Header),
    h(Scroll),
    h(
      "main",
      { id: "main", key: pathname, tabIndex: -1 },
      h(
        Routes,
        null,
        Object.entries(routes).map(([path, Component]) =>
          h(Route, { key: path, path, element: h(Component) }),
        ),
      ),
    ),
    h(Footer),
    h(Drawer),
    h(Feedback),
    h(Dock),
  );
}
export function mount(root) {
  apply(store);
  DOM.createRoot(root).render(
    h(
      Router,
      { future: { v7_startTransition: true, v7_relativeSplatPath: true } },
      h(CartProvider, null, h(Shell)),
    ),
  );
}
