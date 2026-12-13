
import { DESIGN_PRESETS, buildTheme, contrast } from '../src/lib/theme.ts';
const hex = (c) => c;
function lum(h){const m=h.replace('#','');const s=m.length===3?m.split('').map(c=>c+c).join(''):m.slice(0,6);
 const v=[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255).map(x=>x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4));
 return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2];}
function mix(a,b,pa){const A=a.replace('#',''),B=b.replace('#','');
 const pa_=pa, out=[0,2,4].map(i=>parseInt(A.slice(i,i+2),16)*pa_+parseInt(B.slice(i,i+2),16)*(1-pa_));
 return '#'+out.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');}
const rows = DESIGN_PRESETS.map((p) => {
  const t = buildTheme(p.id);
  const glass = mix(t.bg, t.bg, 1); // 93% bg over anything: worst case is a white photo behind, so also 93% bg over #fff and over #000
  const overWhite = mix(t.bg, '#ffffff', 0.93);
  const overBlack = mix(t.bg, '#000000', 0.93);
  const overMid   = mix(t.bg, '#7a7a7a', 0.93);
  const text = t.ink;
  const bgWorst = [overWhite, overBlack, overMid].map(c => [c, +contrast(text, c).toFixed(2)]);
  const heroTop = mix(t.ink, '#0b0f16', 0.88);
  const heroBottom = '#0b0f16';
  return { preset: p.id, family: p.family, ink: text, bg: t.bg,
    glass: {overWhite, overBlack, overMid, minRatio: Math.min(...bgWorst.map(x=>x[1]))},
    price: t.accent ?? null,
    priceOnGlass: (() => { try { return +contrast(t.accentText ?? t.accent, overMid).toFixed(2); } catch { return null; } })(),
    hero: { ink: t.heroInk, overTop: +contrast(t.heroInk, heroTop).toFixed(2), overBottom: +contrast(t.heroInk, heroBottom).toFixed(2) } };
});
console.log(JSON.stringify(rows, null, 1));
