import io
p = "src/client/app.js"
s = io.open(p, encoding="utf-8").read()
orig = s

# 1. pull the quick view block out of growth() — growth returns early when the
#    page has no #product-grid, which is exactly the growth LANDING page, so the
#    buttons there were dead.
start = s.index("  /* quick view — dialog content is built with textContent only */")
end = s.index("    dialog.addEventListener('close', () => {", start)
end = s.index("    });\n  }\n}", end) + len("    });\n  }\n}")
block = s[start:end]
print("extracted", len(block), "chars")
s = s[:start] + "}\n" + s[end:]
# the growth function now ends right after the previous listener; drop the stray brace
s = s.replace("  });\n\n}\n\n/* ── 3. cart", "  });\n}\n\n/* ── 3. cart", 1)

io.open(p, "w", encoding="utf-8").write(s)

body = block
# de-indent by two spaces (it was inside growth())
lines = []
for ln in body.split("\n"):
    lines.append(ln[2:] if ln.startswith("  ") else ln)
body = "\n".join(lines)
# it opened with `const dialog = ...` and closes with the block's own `}` —
# rebuild as a standalone function that does not depend on growth()'s locals
body = body.replace(
    "/* quick view — dialog content is built with textContent only */",
    """/**
 * Quick view. Wired on every storefront page, not inside growth(): growth()
 * bails out when the page has no #product-grid, and the growth landing page
 * renders featured cards instead of a grid, so binding the dialog there left
 * every Quick View button on that page clicking into nothing.
 *
 * Product data comes from the #anaxx-products JSON island the server emits
 * whenever the package offers quick view. Dialog content is built with
 * textContent only (no innerHTML of store data).
 */
function quickView() {
  const dialog = doc.getElementById('quick-view');
  const dataEl = doc.getElementById('anaxx-products');
  if (!dialog || typeof dialog.showModal !== 'function' || !dataEl) return;

  let data = [];
  try {
    const parsed = JSON.parse(dataEl.textContent || '[]');
    if (Array.isArray(parsed)) data = parsed;
  } catch {
    data = [];
  }
  if (!data.length) return;
""",
    1,
)
body = body.replace(
    "const $ = (id) => doc.getElementById(id);",
    """const $ = (id) => doc.getElementById(id);
  let qty = 1;

  const step = (delta) => {
    qty = Math.min(99, Math.max(1, qty + delta));
    const count = $('qv-count');
    if (count) count.textContent = String(qty);
    const add = $('qv-add');
    if (add) add.dataset.qty = String(qty);
  };

  doc.addEventListener('click', (event) => {
    const hit = event.target.closest('[data-qv-step]');
    if (!hit) return;
    event.preventDefault();
    step(Number(hit.dataset.qvStep) === -1 ? -1 : 1);
  });""",
    1,
)

# fill(): also drive the qty/add controls from the product's real attributes
body = body.replace(
    """    $('qv-desc').textContent = product.description || '';""",
    """    $('qv-desc').textContent = product.description || '';
    qty = 1;
    const count = $('qv-count');
    if (count) count.textContent = '1';
    const add = $('qv-add');
    if (add) {
      const buyable = !product.outOfStock && product.price !== null && product.price !== undefined;
      add.hidden = !buyable;
      add.disabled = !buyable;
      if (buyable) {
        add.dataset.add = product.id;
        add.dataset.name = product.name;
        add.dataset.price = String(product.price);
        add.dataset.priced = '1';
        add.dataset.priceLabel = product.priceLabel || '';
        add.dataset.qty = '1';
      }
    }""",
    1,
)
body = body.replace(
    """      if (product.outOfStock || !product.order) {
        cta.hidden = true;""",
    """      if (product.outOfStock || !product.order) {
        cta.hidden = true;""",
    1,
)

# close on Escape (native, but make the scroll lock explicit) and restore qty
body = body.replace(
    """  dialog.addEventListener('close', () => {
    doc.body.style.overflow = '';
    if (opener && doc.contains(opener)) opener.focus();
  });""",
    """  dialog.addEventListener('close', () => {
    doc.body.style.overflow = '';
    qty = 1;
    if (opener && doc.contains(opener)) opener.focus();
  });
  dialog.addEventListener('cancel', () => {
    /* Escape: let the dialog close, then the close handler restores state. */
    doc.body.style.overflow = '';
  });""",
    1,
)

# 2. boot(): quick view is tier-independent now
s = io.open(p, encoding="utf-8").read()
s = s.replace("  tabbarActive();\n", "  quickView();\n  tabbarActive();\n", 1)

# 3. add-to-cart honours an explicit quantity (quick view stepper)
s = s.replace(
    "const next = addLine(lines, { ...line, qty: 1 });",
    "const wanted = Math.max(1, Math.min(99, Number(add.dataset.qty) || 1));\n    const next = addLine(lines, { ...line, qty: wanted });",
    1,
)

s = s.rstrip("\n") + "\n\n" + body.rstrip("\n") + "\n"
io.open(p, "w", encoding="utf-8").write(s)
print("done")
