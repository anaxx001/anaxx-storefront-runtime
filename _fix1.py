import io, sys, re
p = "src/render/markup.ts"
s = io.open(p, encoding="utf-8").read()
orig = s

def sub(old, new, count=1):
    global s
    if old not in s:
        print("MISS:", old[:70].replace("\n", "\\n"))
        return
    s = s.replace(old, new, count)

# 1. story() must never render
sub('''export function story(vm: ViewModel): string {
  if (!vm.counts.products) return '';''',
'''/**
 * REMOVED FROM THE PUBLIC RENDER.
 *
 * This block explained the runtime to shoppers ("The store", "Nothing hidden,
 * nothing added.", "This is the live catalogue, not a mock-up.", catalogue
 * statistics, "One message" / "From the store" and a repeated "Shop the
 * collection" close). None of it is vendor copy, so the section is deleted
 * from the page rather than hidden with CSS. The body below is kept inert and
 * deprecated only so no stale caller can resurrect it silently.
 */
export function story(_vm: ViewModel): string {
  return '';
}

/** @deprecated was rendered as the old "story" band; unreachable now. */
function legacyStory(vm: ViewModel): string {
  if (!vm.counts.products) return '';''')

# 2. bands(): pickup hours only, store-supplied, no consult, no static copy
sub('''export function bands(vm: ViewModel): string {
  /*
   * Placeholder copy is a preview-only thing: a live identity must not sprout
   * demo copy it never had. The owner's OWN pickup text (migration_010) is not
   * placeholder, so it is allowed on the live page.
   */
  if (!vm.preview && vm.bands.pickupSource !== 'store') return '';
  const { consult, pickup, consultUrl } = vm.bands;
  return `<section class="band" id="consult" aria-labelledby="consult-title">
  <div class="wrap band__inner">
    <p class="eyebrow">${esc(consult.eyebrow)}</p>
    <h2 class="band__title" id="consult-title">${esc(consult.title)}</h2>
    <p class="band__lede">${esc(consult.lede)}</p>
    ${
      consultUrl
        ? `<a class="btn btn--ghost" href="${esc(consultUrl)}" target="_blank" rel="noopener noreferrer">${waIcon(
            16
          )}<span>${esc(consult.cta)}</span></a>`
        : ''
    }
  </div>
</section>
<section class="band" id="pickup" aria-labelledby="pickup-title">
  <div class="wrap band__inner">
    <p class="eyebrow">${esc(pickup.eyebrow)}</p>
    <h2 class="band__title" id="pickup-title">${esc(pickup.title)}</h2>
    ${pickup.lede ? `<p class="band__lede">${esc(pickup.lede)}</p>` : ''}
    ${pickup.note ? `<p class="band__note">${esc(pickup.note)}</p>` : ''}
  </div>
</section>`;
}''',
'''/**
 * Public information bands.
 *
 * Two rules decide this section, and both come straight from the audit:
 *   - the skin-consultation band is gone. It was a skincare template hardcoded
 *     into a shared runtime, so a scarf shop was offering consultations.
 *   - only the store's own public hours (stores.pickup_note) render. The admin
 *     free-text field that once held an internal note is not read at all, and
 *     there is no static Port Harcourt address to fall back on.
 * No content, no section: not an empty heading, not filler.
 */
export function bands(vm: ViewModel): string {
  const hours = vm.bands.pickupSource === 'store' ? vm.bands.pickup.hours.trim() : '';
  if (!hours) return '';
  return `<section class="band" id="pickup" aria-labelledby="pickup-title">
  <div class="wrap band__inner">
    <p class="eyebrow">Visit ${esc(vm.name)}</p>
    <h2 class="band__title" id="pickup-title">Pickup and opening hours</h2>
    <p class="band__note">${esc(hours)}</p>
  </div>
</section>`;
}''')

# 3. contactBand: no runtime explainer, no three-step list
sub('''        <p class="eyebrow closing__eyebrow">Ordering</p>
        <h2 class="closing__title" id="contact-title">${
          url ? 'One message, then it is on its way' : 'This store has no WhatsApp number yet'
        }</h2>
        <p class="closing__lede">${
          url
            ? `Every order goes straight to ${vm.name} as a WhatsApp message. Three steps, no checkout page.`
            : 'Ordering stays off until the store adds a WhatsApp number to its profile. The catalogue is still open to browse.'
        }</p>
        ${
          steps.length
            ? `<ol class="steps">${steps
                .map(
                  ([title, desc], i) =>
                    `<li class="steps__i"><span class="steps__n" aria-hidden="true">${
                      i + 1
                    }</span><span class="steps__c"><strong>${esc(title)}</strong><span>${esc(
                      desc
                    )}</span></span></li>`
                )
                .join('')}</ol>`
            : ''
        }''',
'''        <p class="eyebrow closing__eyebrow">Contact</p>
        <h2 class="closing__title" id="contact-title">${
          url ? `Message ${esc(vm.name)}` : 'This store has no WhatsApp number yet'
        }</h2>
        <p class="closing__lede">${
          url
            ? `Send your order on WhatsApp. ${esc(
                vm.name
              )} confirms availability, delivery and payment in the chat.`
            : 'Ordering stays off until the store adds a WhatsApp number to its profile. The catalogue is still open to browse.'
        }</p>''')

# steps array no longer used
sub('''  const steps: Array<[string, string]> = url
    ? [
        [
          'Build the bag',
          cart
            ? 'Add every piece you want as you browse. The bag keeps them on this device until you send.'
            : 'Open the piece you want and use the WhatsApp button on its card.',
        ],
        [
          'Send one message',
          cart
            ? 'Checkout turns the bag into a single WhatsApp message: every piece, every price, already written.'
            : 'WhatsApp opens with that piece and its price already written for you.',
        ],
        [
          'Confirm with the store',
          `Delivery and payment are agreed in that chat with ${vm.name}. No account, no forms, nothing paid online.`,
        ],
      ]
    : [];

''', '')

io.open(p, "w", encoding="utf-8").write(s)
print("changed:", s != orig)
