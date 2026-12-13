import io
def rw(p, pairs):
    s = io.open(p, encoding="utf-8").read()
    o = s
    for old, new in pairs:
        if old not in s:
            print("MISS", old[:70].replace("\n", "\\n"))
            continue
        s = s.replace(old, new, 1)
    io.open(p, "w", encoding="utf-8").write(s)
    print("ok" if s != o else "unchanged", p)

rw("src/render/markup.ts", [
# quantity + add to cart inside the overlay
("""      <p class="qv__desc" id="qv-desc"></p>
      <a class="btn btn--solid btn--lg qv__cta" id="qv-cta" href="#" target="_blank" rel="noopener noreferrer">${waIcon(
        16
      )}<span>Order on WhatsApp</span></a>""",
"""      <p class="qv__desc" id="qv-desc"></p>
      <div class="qv__buy">
        <div class="qv__qty" role="group" aria-label="Quantity">
          <button class="qv__step" type="button" data-qv-step="-1" aria-label="Decrease quantity">&minus;</button>
          <span class="qv__count" id="qv-count" aria-live="polite">1</span>
          <button class="qv__step" type="button" data-qv-step="1" aria-label="Increase quantity">+</button>
        </div>
        <button class="btn btn--solid qv__add" type="button" id="qv-add" data-add="" hidden disabled>Add to cart</button>
      </div>
      <a class="btn btn--solid btn--lg qv__cta" id="qv-cta" href="#" target="_blank" rel="noopener noreferrer">${waIcon(
        16
      )}<span>Order on WhatsApp</span></a>"""),
# the island needs the numeric price so the overlay can add to cart
("""    priceLabel: p.priceLabel,
    priceWasLabel: p.priceWasLabel,""",
"""    price: p.priced ? p.price : null,
    priceLabel: p.priceLabel,
    priceWasLabel: p.priceWasLabel,"""),
])

# starter offers quick view too: it is the compact single page, and a card that
# opens a peek is the whole point of it
t = "src/lib/theme.ts"
s = io.open(t, encoding="utf-8").read()
import re
seg = re.search(r"starter:\s*\{[\s\S]*?\n  \}", s)
print(seg.group(0) if seg else "starter block not found")
