// Your AI's body. A small round creature made from spheres: change its colours and what grows on its head
// in home.config.json ("look"), or replace this whole file with your own creature. Keep the same three
// methods (update, goTo, setAsleep) and the rest of the home keeps working.
import * as T from '../vendor/three.js';
import { mat, put, height } from './island.js';

export class Creature {
  constructor(look = {}) {
    const body = look.body || '#7CC4A4', belly = look.belly || '#EAF5E6', cheeks = look.cheeks || '#F4A7A0', size = Math.min(1.6, Math.max(.6, +look.size || 1));
    this.root = new T.Group(); this.root.scale.setScalar(size); this.size = size;
    this.bob = new T.Group(); this.root.add(this.bob);
    const smooth = (c, m = {}) => new T.MeshStandardMaterial({ color: c, roughness: .55, ...m });
    this.body = put(this.bob, new T.SphereGeometry(.5, 48, 32), smooth(body), 0, .5, 0, o => o.scale.set(1, .92, .95));
    put(this.bob, new T.SphereGeometry(.34, 40, 28), smooth(belly), 0, .43, .26, o => o.scale.set(1, .92, .62));
    this.eyes = [-.17, .17].map(x => put(this.bob, new T.SphereGeometry(.075, 16, 12), smooth('#1B2329', { roughness: .2 }), x, .66, .42));
    this.eyes.forEach(e => put(e, new T.SphereGeometry(.025, 8, 6), new T.MeshBasicMaterial({ color: '#ffffff' }), .022, .03, .06));
    [-.29, .29].forEach(x => put(this.bob, new T.CircleGeometry(.07, 16), smooth(cheeks, { transparent: true, opacity: .8 }), x, .55, .43, o => { o.lookAt(o.position.x * 3, .55, 2); o.castShadow = false; }));
    this.feet = [-.2, .2].map(x => put(this.root, new T.SphereGeometry(.13, 14, 10), smooth(body), x, .06, .08, o => o.scale.set(1, .55, 1.3)));
    const top = new T.Group(); top.position.y = .95; this.bob.add(top); this.top = top;
    if (look.top === 'ears') [-1, 1].forEach(s => put(top, new T.ConeGeometry(.12, .3, 12), smooth(body), s * .22, 0, 0, o => o.rotation.z = -s * .35));
    else if (look.top === 'antenna') { put(top, new T.CylinderGeometry(.018, .018, .32, 6), smooth('#3B4A52'), 0, .1, 0); this.glow = put(top, new T.SphereGeometry(.07, 12, 10), smooth('#FFD36E', { emissive: '#FFC14A', emissiveIntensity: 1.4 }), 0, .3, 0); }
    else if (look.top !== 'none') { put(top, new T.CylinderGeometry(.02, .025, .16, 6), smooth('#5E8F4E'), 0, .02, 0); [-1, 1].forEach(s => put(top, new T.SphereGeometry(.11, 12, 8), mat('#79B45E'), s * .11, .12, 0, o => { o.scale.set(1.4, .35, .7); o.rotation.z = s * .5; })); }
    this.root.traverse(o => { if (o.isMesh) o.receiveShadow = false; }); // round shapes shadowing themselves look speckled
    this.zs = []; this.t = Math.random() * 10; this.blink = 2; this.asleep = false; this.hop = 0;
    this.pos = new T.Vector3(); this.to = new T.Vector3(); this.face = 0; this.faceTo = 0;
  }
  place(x, z) { this.pos.set(x, height(x, z), z); this.to.copy(this.pos); this.root.position.copy(this.pos); }
  goTo(x, z) { this.to.set(x, height(x, z), z); }
  setAsleep(a) { this.asleep = !!a; }
  // dt: seconds since last frame. calm: true for people who prefer less motion.
  update(dt, calm = false) {
    this.t += dt; const t = this.t, d = new T.Vector3().subVectors(this.to, this.pos); d.y = 0; const far = d.length();
    if (far > .05) { // hop along to where it's going
      const step = Math.min(far, dt * 1.6); d.normalize(); this.pos.addScaledVector(d, step); this.pos.y = height(this.pos.x, this.pos.z);
      this.faceTo = Math.atan2(d.x, d.z); this.hop += dt * 7;
    } else { this.faceTo = Math.sin(t * .23) * .5; this.hop = 0; }
    let a = this.faceTo - this.face; a = Math.atan2(Math.sin(a), Math.cos(a)); this.face += a * Math.min(1, dt * 5); this.root.rotation.y = this.face;
    const jump = far > .05 && !calm ? Math.abs(Math.sin(this.hop)) * .28 : 0; this.root.position.set(this.pos.x, this.pos.y + jump, this.pos.z);
    const breath = this.asleep ? .04 * Math.sin(t * 1.4) : .025 * Math.sin(t * 2.6); this.body.scale.set(1 + breath, .92 - breath, .95 + breath * .5);
    this.bob.position.y = calm ? 0 : (this.asleep ? 0 : .02 * Math.sin(t * 2.6));
    this.bob.rotation.z = this.asleep ? .08 : .04 * Math.sin(t * 1.1);
    this.top.rotation.z = .12 * Math.sin(t * 1.7);
    this.blink -= dt; if (this.blink < -.16) this.blink = 1.6 + Math.random() * 4;
    const shut = this.asleep ? 1 : this.blink < 0 ? 1 : 0; this.eyes.forEach(e => e.scale.y = shut ? .12 : 1);
    if (this.glow) this.glow.material.emissiveIntensity = 1.1 + .4 * Math.sin(t * 3);
    // little z's while asleep
    if (this.asleep && (!this.zs.length || this.zs[this.zs.length - 1].userData.age > 1.1) && this.zs.length < 3) this.zs.push(zed(this.root.parent));
    for (const z of this.zs) { z.userData.age += dt; const k = z.userData.age; z.position.set(this.root.position.x + .3 + .25 * Math.sin(k * 2), this.root.position.y + 1.1 * this.size + k * .45, this.root.position.z); z.material.opacity = Math.max(0, 1 - k / 3.2); z.scale.setScalar(.25 + k * .08); }
    this.zs = this.zs.filter(z => { if (z.userData.age > 3.2 || !this.asleep && z.userData.age > .3) { z.parent?.remove(z); return false; } return true; });
  }
}

let zTex;
function zed(parent) {
  if (!zTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.font = '700 52px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('z', 32, 34); zTex = new T.CanvasTexture(c); }
  const s = new T.Sprite(new T.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false })); s.userData.age = 0; parent.add(s); return s;
}
