// The archive uses dark ink for actions and light backgrounds. Retain hue,
// but move unsafe user colours into contrast-safe ranges for these roles.
function tone(color, target, light) {
  if (!/^#[0-9a-f]{6}$/i.test(color))
    throw Error("Use #RRGGBB for theme colours");
  const channels = color
    .slice(1)
    .match(/../g)
    .map((c) => parseInt(c, 16));
  const linear = (n) =>
    n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  for (let step = 0; step <= 100; step++) {
    const rgb = channels.map((n) =>
      Math.round(n + ((light ? 255 - n : -n) * step) / 100),
    );
    const y = rgb.reduce(
      (v, n, i) => v + linear(n / 255) * [0.2126, 0.7152, 0.0722][i],
      0,
    );
    if (light ? y >= target : y <= target)
      return "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
  }
}
export function apply(store) {
  const storeIdentity = String(store.id || "") + " " + String(store.name || "");
  document.documentElement.classList.toggle(
    "store-chichi-galore",
    /chichi[\s-]*galore/i.test(storeIdentity),
  );
  const { primary, secondary, background, surface, heading, body } =
    store.theme;
  const vars = {
    espresso: tone(primary, 0.095, false),
    "espresso-soft": tone(primary, 0.042, false),
    champagne: tone(secondary, 0.69, true),
    "champagne-deep": tone(primary, 0.115, false),
    rose: tone(secondary, 0.57, true),
    beige: tone(secondary, 0.83, true),
    ivory: tone(background, 0.92, true),
    white: tone(surface, 0.94, true),
  };
  if (heading === "classic") vars["font-display"] = "Georgia,serif";
  if (heading === "modern") vars["font-display"] = "var(--font-body)";
  if (body === "system") vars["font-body"] = "system-ui,sans-serif";
  for (const [name, value] of Object.entries(vars))
    document.documentElement.style.setProperty("--" + name, value);
  document.querySelector('meta[name="theme-color"]').content = vars.espresso;
  document.querySelector("meta[name=description]").content = store.description;
  if (store.logo) document.querySelector("link[rel=icon]").href = store.logo;
  for (const [name, content] of Object.entries({
    title: store.name,
    description: store.description,
    image: new URL(store.hero.image, location.origin).href,
    site_name: store.name,
  })) {
    const meta = document.createElement("meta");
    meta.setAttribute("property", "og:" + name);
    meta.content = content;
    document.head.append(meta);
  }
}
