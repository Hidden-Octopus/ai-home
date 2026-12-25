// Things your AI can build on the garden stones. One small function each: add your own, then add its name
// to KINDS in tools/life.mjs so your AI is allowed to build it.
import * as T from '../vendor/three.js';
import { mat, put } from './island.js';

const WOOD = '#A9825A', STONE = '#8A9AA3';
const glow = c => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2, roughness: .4 });

function board(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#F4E8CC'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#22302F'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let s = 72; s >= 30; s -= 6) {
    x.font = `600 ${s}px system-ui, -apple-system, "Segoe UI", sans-serif`; const L = []; let l = '';
    for (const w of String(text).split(' ')) { const n = l ? l + ' ' + w : w; if (x.measureText(n).width > 450 && l) { L.push(l); l = w; } else l = n; } L.push(l);
    if (s > 30 && (L.length * s * 1.2 > 220 || L.some(q => x.measureText(q).width > 460))) continue;
    L.forEach((q, i) => x.fillText(q, 256, 128 + (i - (L.length - 1) / 2) * s * 1.2, 470)); break;
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export const THINGS = {
  lantern(g, c) { put(g, new T.CylinderGeometry(.05, .07, 1.4, 8), mat(WOOD), 0, .7, 0); put(g, new T.CylinderGeometry(.22, .18, .06, 10), mat('#3C4A52'), 0, 1.4, 0); const b = put(g, new T.SphereGeometry(.18, 16, 12), glow(c), 0, 1.62, 0); b.castShadow = false; g.userData.lamp = b; put(g, new T.ConeGeometry(.28, .2, 10), mat('#3C4A52'), 0, 1.88, 0); },
  bench(g, c) { put(g, new T.BoxGeometry(1.3, .1, .45), mat(WOOD), 0, .45, 0); for (const x of [-.45, .45]) put(g, new T.BoxGeometry(.13, .45, .38), mat(STONE), x, .22, 0); put(g, new T.BoxGeometry(.45, .09, .4), mat(c, { roughness: .95 }), .3, .54, 0); },
  arch(g, c) { put(g, new T.TorusGeometry(.75, .12, 8, 24, Math.PI), mat(STONE), 0, .05, 0); for (let i = 1; i < 8; i++) { const a = i * Math.PI / 8; put(g, new T.SphereGeometry(.1 + .04 * (i % 3), 10, 8), mat(c), .82 * Math.cos(a), .05 + .82 * Math.sin(a), .1 * (i % 2 ? 1 : -1)); } },
  chime(g, c) { for (const x of [-.45, .45]) put(g, new T.CylinderGeometry(.04, .05, 1.4, 7), mat(WOOD), x, .7, 0); put(g, new T.CylinderGeometry(.04, .04, 1.1, 7), mat(WOOD), 0, 1.38, 0, m => m.rotation.z = Math.PI / 2); g.userData.sway = []; for (let i = 0; i < 4; i++) { const h = new T.Group(); h.position.set(-.27 + i * .18, 1.34, 0); put(h, new T.CylinderGeometry(.035, .035, .4 + i * .08, 8), mat(c, { metalness: .45, roughness: .35 }), 0, -.3 - i * .04, 0); g.add(h); g.userData.sway.push(h); } },
  sign(g, c, name) { put(g, new T.CylinderGeometry(.05, .06, 1, 7), mat(WOOD), 0, .5, -.03); put(g, new T.BoxGeometry(1.25, .66, .06), mat(c), 0, 1.1, 0); put(g, new T.PlaneGeometry(1.15, .56), new T.MeshStandardMaterial({ map: board(name || 'Hello'), roughness: .9 }), 0, 1.1, .035); },
  stack(g) { [[.42, .2], [.34, .18], [.26, .16], [.17, .14]].reduce((y, [r, h], i) => { put(g, new T.SphereGeometry(r, 14, 10), mat(i % 2 ? '#A7B4BA' : STONE), .04 * Math.sin(i * 2.2), y + h * .8, .04 * Math.cos(i * 3), m => m.scale.y = h / r); return y + h * 1.62; }, 0); },
  flower(g, c) { for (let k = 0; k < 3; k++) { const f = new T.Group(); f.position.set(.22 * Math.cos(k * 2.1), 0, .22 * Math.sin(k * 2.1)); f.scale.setScalar(.8 + .25 * k); g.add(f); put(f, new T.CylinderGeometry(.025, .03, .7, 6), mat('#5E8F4E'), 0, .35, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; put(f, new T.SphereGeometry(.09, 10, 8), mat(c), .1 * Math.cos(a), .72, .1 * Math.sin(a), o => o.scale.set(1, .45, 1)); } put(f, new T.SphereGeometry(.06, 10, 8), mat('#FFD86E'), 0, .76, 0); } },
  sapling(g, c) { put(g, new T.CylinderGeometry(.06, .09, .9, 6), mat('#8B6545'), 0, .45, 0); [[0, 1.05, 0, .42], [.22, .88, .1, .3], [-.2, .9, -.08, .32]].forEach(([x, y, z, r]) => put(g, new T.IcosahedronGeometry(r, 0), mat(c), x, y, z)); },
};
