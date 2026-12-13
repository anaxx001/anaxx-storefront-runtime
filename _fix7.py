import io, re
def rw(p, pairs, count=1):
    s=io.open(p,encoding="utf-8").read(); o=s
    for old,new in pairs:
        if old not in s: print("MISS",p,old[:60].replace("\n","\\n")); continue
        s=s.replace(old,new) if count==0 else s.replace(old,new,count)
    io.open(p,"w",encoding="utf-8").write(s); print("ok" if s!=o else "unchanged",p)

# 1. closing panel: no numbered ordering steps (generic explainer copy)
m="src/render/markup.ts"
s=io.open(m,encoding="utf-8").read()
start=s.index('<ol class="steps"')
end=s.index('</ol>',start)+len('</ol>')
print("steps chars removed:",end-start)
s=s[:start]+s[end:]
io.open(m,"w",encoding="utf-8").write(s)

# 2. price-honesty: pins the old static consult/pickup copy
rw("tests/price-honesty.test.ts",[(
"""describe('consult and pickup bands', () => {
  it('render in preview with the static copy and a consult link', () => {
    const v = vm(store(), [product()], true);
    const html = bands(v);
    expect(html).toContain('Ask about your skin concern');
    expect(html).toContain('Rukpokwu-Eneka Road, Port Harcourt');
    expect(html).toContain('Delivery fee and coverage are confirmed per order');
    expect(html).toContain('https://wa.me/2348140458027?text=');
  });

  it('stay off a live store page so live identities do not change', () => {
    const v = vm(store({ status: 'live' }), [product()], false);
    expect(bands(v)).toBe('');
  });

  it('an owner-typed pickup line does render live, with no placeholder copy around it', () => {
    const v = vm(
      store({
        status: 'live',
        pickup_line: 'Pickup: 12 Aba Road, Port Harcourt',
        pickup_note: 'Weekdays 10am to 6pm, call before you come.',
      }),
      [product()],
      false
    );
    const html = bands(v);
    expect(html).toContain('Pickup: 12 Aba Road, Port Harcourt');
    expect(html).toContain('Weekdays 10am to 6pm');
    // the default consult band is still there; the default pickup placeholder
    // address and delivery sentence are not.
    expect(html).not.toContain('Rukpokwu-Eneka Road, Port Harcourt');
    expect(html).not.toContain('Delivery fee and coverage are confirmed per order');
  });

  it('falls back to the default pickup copy on a draft when the store has none', () => {
    const v = vm(store({ status: 'draft', pickup_line: null, pickup_note: null }), [product()], true);
    expect(bands(v)).toContain('Rukpokwu-Eneka Road, Port Harcourt');
  });
});""",
"""describe('pickup band: owner hours only, nothing invented', () => {
  it('renders nothing at all when the store has no pickup hours', () => {
    for (const preview of [true, false]) {
      const v = vm(store({ pickup_note: null, pickup_line: null }), [product()], preview);
      expect(bands(v)).toBe('');
    }
  });

  it('renders the store hours and nothing else, live', () => {
    const v = vm(
      store({ status: 'live', pickup_note: 'Weekdays 10am to 6pm, call before you come.' }),
      [product()],
      false
    );
    const html = bands(v);
    expect(html).toContain('Weekdays 10am to 6pm');
    expect(html).not.toContain('Rukpokwu-Eneka Road, Port Harcourt');
    expect(html).not.toContain('Ask about your skin concern');
  });

  it('never renders pickup_line: it is the owner-admin free-text field', () => {
    const internal = "You didn't leave me much to work with, should customers drop by you school perhaps??";
    const v = vm(store({ status: 'live', pickup_line: internal, pickup_note: 'Sat 9am to 2pm' }), [product()], false);
    const html = bands(v);
    expect(html).not.toContain("didn't leave me much to work with");
    expect(html).not.toContain('school');
    expect(html).toContain('Sat 9am to 2pm');
  });

  it('carries no consult block on any tier', () => {
    const v = vm(store({ status: 'live', pickup_note: 'Mon to Fri 9 to 5' }), [product()], true);
    const html = bands(v);
    expect(html).not.toContain('consult');
    expect(html).not.toContain('skin');
  });
});""")])

rw("tests/footer-panel.test.ts",[(
"""    expect(html).toContain('class="steps"');
    expect(html.match(/class="steps__n"/g)).toHaveLength(3);
    expect(html).toContain('Build the bag');
    expect(html).toContain('Send one message');
    expect(html).toContain('Confirm with the store');
""","""    // no numbered ordering explainer: that was internal/editorial copy
    expect(html).not.toContain('class="steps"');
    expect(html).not.toContain('Send one message');
"""),("""    expect(html).toContain('closing__panel--flat');
    expect(html).not.toContain('closing__media');
    expect(html).toContain('class="steps"');""","""    expect(html).toContain('closing__panel--flat');
    expect(html).not.toContain('closing__media');
    expect(html).not.toContain('class="steps"');""")])
