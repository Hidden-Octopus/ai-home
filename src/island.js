// The island: ground, sea, the little house, a tree, the pond, the lookout and the noticeboard by the gate.
// Everything is made from simple shapes in code, so you can change any of it without a 3D program.
import * as T from '../vendor/three.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mat = (color, more = {}) => new T.MeshStandardMaterial({ color, roughness: .85, flatShading: true, ...more });
export const put = (g, geo, m, x = 0, y = 0, z = 0, f) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; f?.(o); g.add(o); return o; };

// Where things are. x is left/right, z is towards you. Change these to rearrange the island.
export const SPOT = {
  home: { x: -2.9, z: -2.4 }, garden: { x: 2.1, z: 1.0 }, pond: { x: -2.9, z: 2.9 }, lookout: { x: 4.4, z: -4.0 }, gate: { x: -.4, z: 6.2 }, tree: { x: .4, z: -4.6 },
};
// Where your AI stands in each place, and where the camera looks from.
export const STAND = { home: [-2.9, -.95], garden: [2.1, 1.0], pond: [-1.4, 3.7], lookout: [4.3, -3.2], gate: [.9, 5.1] };
export const VIEW = { home: [-1.2, 3.2, 5.8], garden: [2.7, 5, 9.2], pond: [-1.6, 3, 7.4], lookout: [5.8, 3.4, 1.6], gate: [4.6, 3.4, 10.2], all: [0, 9, 19.5] };
// The twelve stones in the garden that things get built on, in a ring.
export const STONES = [...Array(12).keys()].map(i => { const a = i / 12 * Math.PI * 2 + .3; return { x: SPOT.garden.x + 2.35 * Math.cos(a), z: SPOT.garden.z + 2.35 * Math.sin(a) }; });

// Height of the ground anywhere. The island is a soft low hill with a sandy edge; the lookout is a small rise.
export function height(x, z, pond = true) {
  const th = Math.atan2(z, x), r = Math.hypot(x, z) / (1 + .07 * Math.sin(3 * th) + .05 * Math.cos(5 * th + 1));
  let h = r < 7 ? .95 - .25 * (r / 7) ** 2 : r < 9.4 ? .7 - .66 * smooth(7, 9.4, r) : .04 - 1.7 * smooth(9.4, 12, r);
  h += .1 * Math.sin(.9 * x + 1) * Math.cos(.7 * z) * (1 - smooth(6.5, 8, r));
  const l = Math.hypot(x - SPOT.lookout.x, z - SPOT.lookout.z); h += 1.1 * Math.exp(-(l * l) / 3.2);
  if (pond) { const d = Math.hypot(x - SPOT.pond.x, z - SPOT.pond.z); h -= .45 * (1 - smooth(.9, 1.55, d)); }
  return h;
}
export const ground = (x, z) => new T.Vector3(x, height(x, z), z);

export function island(scene) {
  const g = new T.Group(); scene.add(g);
  // ground with coloured faces: grass on top, sand at the edge, wet sand under the water
  const geo = new T.PlaneGeometry(26, 26, 130, 130); geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position, C = [], grass = new T.Color('#86B868'), grass2 = new T.Color('#6FA45A'), sand = new T.Color('#EAD8A6'), wet = new T.Color('#BFA77C'), tmp = new T.Color(), cb = new T.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), h = height(x, z); P.setY(i, h);
    const n = .5 + .5 * Math.sin(x * 1.7 + z * .9) * Math.cos(z * 1.3 - x * .4);
    const pondEdge = Math.hypot(x - SPOT.pond.x, z - SPOT.pond.z) < 1.35, k = pondEdge ? 0 : Math.min(1, Math.max(0, (h - .38) / .2));
    if (h > .02) tmp.copy(sand).lerp(cb.copy(grass).lerp(grass2, n), k * k * (3 - 2 * k)); else tmp.copy(wet);
    C.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); geo.computeVertexNormals();
  const land = new T.Mesh(geo.toNonIndexed(), new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true })); land.receiveShadow = true; g.add(land);

  // the house
  const H = new T.Group(), hp = ground(SPOT.home.x, SPOT.home.z); H.position.set(hp.x, hp.y - .05, hp.z); g.add(H);
  put(H, new T.BoxGeometry(2.1, 1.5, 1.8), mat('#F3E6CF'), 0, .75, 0);
  const gable = new T.Shape([new T.Vector2(-1.3, 0), new T.Vector2(1.3, 0), new T.Vector2(0, 1.05)]), rg = new T.ExtrudeGeometry(gable, { depth: 2.1, bevelEnabled: false }); rg.translate(0, 0, -1.05);
  put(H, rg, mat('#C9704B'), 0, 1.48, 0);
  put(H, new T.BoxGeometry(.3, .7, .3), mat('#A85A3D'), .6, 2.3, -.3);
  put(H, new T.BoxGeometry(.5, .85, .06), mat('#8A5A3A'), -.35, .43, .91);
  const win = new T.MeshStandardMaterial({ color: '#FFE3A8', emissive: '#FFC56B', emissiveIntensity: 0, roughness: .4 });
  put(H, new T.BoxGeometry(.55, .45, .06), win, .5, .85, .91); put(H, new T.BoxGeometry(.06, .45, .45), win, 1.06, .85, 0);
  put(H, new T.BoxGeometry(.75, .07, .25), mat('#A9825A'), .5, .58, .98);
  const homeLight = new T.PointLight('#FFC27A', 0, 7, 1.6); homeLight.position.set(.5, .9, 1.4); H.add(homeLight);

  // the tree
  const tr = new T.Group(), tp = ground(SPOT.tree.x, SPOT.tree.z); tr.position.copy(tp); g.add(tr);
  put(tr, new T.CylinderGeometry(.14, .22, 1.6, 7), mat('#8B6545'), 0, .8, 0);
  const leaves = new T.Group(); leaves.position.y = 1.7; tr.add(leaves);
  [[0, .2, 0, .95, '#5E9A55'], [.55, -.1, .2, .7, '#6FAE5E'], [-.5, -.05, -.1, .72, '#548C4C'], [.1, .65, -.1, .6, '#7BBA67']].forEach(([x, y, z, r, c]) => put(leaves, new T.IcosahedronGeometry(r, 0), mat(c), x, y, z));

  // the pond
  const pp = ground(SPOT.pond.x, SPOT.pond.z); const pondY = height(SPOT.pond.x, SPOT.pond.z, false) - .17;
  const water = new T.Mesh(new T.CircleGeometry(1.42, 40), new T.MeshStandardMaterial({ color: '#5FB7C9', roughness: .15, metalness: .1, transparent: true, opacity: .88 }));
  water.rotation.x = -Math.PI / 2; water.position.set(pp.x, pondY, pp.z); water.receiveShadow = true; g.add(water);
  [[.9, .5], [-.7, .8], [.3, -1]].forEach(([dx, dz], i) => { const pad = put(g, new T.CircleGeometry(.22, 9), mat('#6DA858', { side: T.DoubleSide }), pp.x + dx * .9, pondY + .01, pp.z + dz * .9, o => o.rotation.x = -Math.PI / 2); pad.castShadow = false; if (i === 0) put(g, new T.SphereGeometry(.07, 8, 6), mat('#F6B6C8'), pad.position.x, pondY + .06, pad.position.z); });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = 1.52 + .08 * Math.sin(i * 3); const p = ground(pp.x + r * Math.cos(a), pp.z + r * Math.sin(a)); put(g, new T.DodecahedronGeometry(.16 + .06 * (i % 3), 0), mat('#A7ADA8'), p.x, p.y + .02, p.z); }

  // the lookout: a bench on the rise, facing the sea
  const lp = ground(SPOT.lookout.x, SPOT.lookout.z), bench = new T.Group(); bench.position.copy(lp); bench.rotation.y = -2.2; g.add(bench);
  put(bench, new T.BoxGeometry(1.5, .1, .45), mat('#A9825A'), 0, .45, 0); for (const x of [-.55, .55]) put(bench, new T.BoxGeometry(.12, .45, .4), mat('#8A9AA3'), x, .22, 0);
  put(bench, new T.BoxGeometry(1.5, .35, .07), mat('#A9825A'), 0, .75, -.2);

  // the gate and the noticeboard, where visitors' notes are pinned
  const gp = ground(SPOT.gate.x, SPOT.gate.z), gate = new T.Group(); gate.position.copy(gp); g.add(gate);
  for (const x of [-1.1, 1.1]) put(gate, new T.CylinderGeometry(.09, .11, 1.5, 7), mat('#8B6545'), x, .75, 0);
  put(gate, new T.BoxGeometry(2.5, .12, .12), mat('#8B6545'), 0, 1.45, 0);
  const board = new T.Group(); board.position.set(1.9, 0, -.4); board.rotation.y = .45; gate.add(board);
  for (const x of [-.45, .45]) put(board, new T.CylinderGeometry(.05, .06, 1.3, 6), mat('#8B6545'), x, .65, 0);
  put(board, new T.BoxGeometry(1.15, .75, .07), mat('#C9A574'), 0, 1.05, 0);
  const head = document.createElement('canvas'); head.width = 256; head.height = 64; const hx = head.getContext('2d'); hx.fillStyle = '#3E2614'; hx.font = '700 40px system-ui, sans-serif'; hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.fillText('NOTES', 128, 34);
  const ht = new T.CanvasTexture(head); ht.colorSpace = T.SRGBColorSpace; put(board, new T.PlaneGeometry(.6, .15), new T.MeshBasicMaterial({ map: ht, transparent: true }), 0, 1.33, .04, o => o.castShadow = false);
  const pins = new T.Group(); pins.position.set(0, .98, .05); board.add(pins);
  // stepping stones from the gate to the door
  for (let i = 1; i < 9; i++) { const t = i / 9, x = SPOT.gate.x + (STAND.home[0] - SPOT.gate.x) * t + .5 * Math.sin(t * 3), z = SPOT.gate.z + (STAND.home[1] + .3 - SPOT.gate.z) * t, p = ground(x, z); put(g, new T.CylinderGeometry(.17, .19, .06, 7), mat('#9E968A'), p.x, p.y + .01, p.z); }
  // the garden's stones
  STONES.forEach(s => { const p = ground(s.x, s.z); put(g, new T.CylinderGeometry(.42, .46, .1, 10), mat('#BDB6A6'), p.x, p.y + .02, p.z); });

  // notes on the board: one little paper per note, up to eight
  const paper = ['#FFF6DC', '#FDE2E4', '#E2F0CB', '#DCEBFA'];
  const setNotes = n => { pins.clear(); for (let i = 0; i < Math.min(8, n); i++) { const x = -.38 + (i % 4) * .25, y = i < 4 ? .14 : -.15; put(pins, new T.PlaneGeometry(.19, .21), mat(paper[i % 4], { side: T.DoubleSide }), x, y, 0, o => { o.rotation.z = .12 * Math.sin(i * 5); o.castShadow = false; }); } };

  return { group: g, win, homeLight, leaves, water, setNotes };
}

// The sea all round, with gentle waves made in the shader.
export function sea(scene) {
  const U = { t: { value: 0 }, deep: { value: new T.Color('#2E8FA6') }, shallow: { value: new T.Color('#7FD3D3') }, far: { value: new T.Color('#BFE6EE') } };
  const m = new T.ShaderMaterial({
    uniforms: U, transparent: true,
    vertexShader: 'uniform float t;varying vec3 w;void main(){vec3 p=position;p.y+=.06*sin(.6*p.x+t*1.1)+.05*cos(.5*p.z+t*.9)+.025*sin(1.7*p.x+1.3*p.z+t*2.);vec4 q=modelMatrix*vec4(p,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: 'uniform vec3 deep,shallow,far;uniform float t;varying vec3 w;void main(){float r=length(w.xz);vec3 c=mix(shallow,deep,smoothstep(9.,16.,r));float s=smoothstep(.55,1.,sin(.8*w.x+.3*w.z+t*.7)*sin(.6*w.z-.2*w.x-t*.5));c+=s*.03;float foam=1.-smoothstep(.0,.35,abs(r-10.6-.15*sin(atan(w.z,w.x)*5.+t)));c=mix(c,vec3(1.),foam*.35*smoothstep(9.,10.,r));c=mix(c,far,smoothstep(30.,140.,r));gl_FragColor=vec4(c,mix(.82,1.,smoothstep(9.5,12.4,r)));\n#include <colorspace_fragment>\n}',
  });
  const s = new T.Mesh(new T.PlaneGeometry(400, 400, 160, 160), m); s.rotation.x = -Math.PI / 2; s.position.y = -.02; scene.add(s);
  return U;
}
