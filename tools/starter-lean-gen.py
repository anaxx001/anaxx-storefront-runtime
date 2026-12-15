import json

s = open('public/wig-starter/assets/index-eeFaJRRL.js').read()


def span(start_anchor, end_anchor, lead_comma=False):
    i = s.find(start_anchor)
    assert i > 0, start_anchor
    if lead_comma:
        i -= 1
    j = s.find(end_anchor, i + len(start_anchor))
    assert j > 0, end_anchor
    return s[i:j + len(end_anchor)]


cuts = []


def add(name, old, new):
    n = s.count(old)
    print("%s: occurrences=%d len=%d" % (name, n, len(old)))
    assert n == 1, name
    cuts.append([old, new])


add("routes",
    span('s.jsx(tt,{path:"/collections",element:s.jsx(ng,{})}),',
         's.jsx(tt,{path:"/contact",element:s.jsx(sg,{})}),'),
    '')

add("dock-collections",
    span('s.jsxs(R,{to:"/collections",children:[s.jsxs("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:"1.6","aria-hidden":"true",children:[s.jsx("rect",{x:"3.5",y:"4.5"',
         's.jsx("span",{children:"Collections"})]})', True),
    '')

add("dock-chat",
    span('s.jsxs(R,{to:"/contact",children:[s.jsx(et,{width:22,height:22})',
         's.jsx("span",{children:"Chat"})]})', True),
    '')

add("menu-ad",
    'Ad=[{label:"Home",to:"/"},{label:"Shop",to:"/shop"},{label:"Collections",to:"/collections"},{label:"About",to:"/about"},{label:"Contact",to:"/contact"}]',
    'Ad=[{label:"Home",to:"/"},{label:"Shop",to:"/shop"}]')

add("footer-house",
    's.jsxs("div",{children:[s.jsx("h3",{children:"The house"}),s.jsx("ul",{children:$i.house.map(e=>s.jsx("li",{children:s.jsx(R,{to:e.to,children:e.label})},e.label))})]}),',
    '')

add("footer-info",
    's.jsxs("div",{children:[s.jsx("h3",{children:"Information"}),s.jsx("ul",{children:$i.policies.map(e=>s.jsx("li",{children:s.jsx(R,{to:e.to,children:e.label})},e.label))})]}),',
    '')

add("hero-secondary",
    'secondaryCta:{label:"Explore Collections",to:"/collections"}',
    'secondaryCta:{label:"View all products",to:"/shop"}')

add("story-link",
    'link:{label:"Read our story",to:"/about"}',
    'link:{label:"Shop all hair",to:"/shop"}')

head = """/**
 * Starter-only trim, applied to the template bundle as it is served.
 *
 * public/wig-starter/ is copied byte for byte from the approved template and
 * must stay identical on disk, so the lean page set is enforced here instead:
 * each entry is an exact slice of the shipped bundle, replaced once while the
 * response is built. Nothing is re-bundled and no file on disk changes.
 *
 * What it removes, for Starter only: the /collections, /about and /contact
 * routes, their dock tabs and menu entries, and the footer columns that
 * pointed at them. Nav and footer then link only at pages that exist: home,
 * shop, product, bag, wishlist, WhatsApp.
 *
 * Every slice is asserted at serve time, so a future template bump that
 * renames one fails loudly instead of shipping a half cut.
 */
export const STARTER_LEAN_CUTS: ReadonlyArray<readonly [string, string]> = [
"""

body = "".join("  [%s, %s],\n" % (json.dumps(o), json.dumps(n)) for o, n in cuts)
open('src/wig/starter-lean.ts', 'w').write(head + body + "];\n")
print("wrote src/wig/starter-lean.ts with %d cuts" % len(cuts))

t = s
for o, n in cuts:
    t = t.replace(o, n, 1)
print("--- residual references after cuts")
for kw in ['"/collections"', '"/about"', '"/contact"', '/contact#']:
    print(kw, t.count(kw))
print("dock children after cut:", t[t.find('className:"mobile-dock"') - 60: t.find('className:"mobile-dock"') + 1400].count('s.jsxs(R'))
