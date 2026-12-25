// Sky and light that follow the clock: morning, day, sunset, night with stars and fireflies.
import * as T from '../vendor/three.js';

// [hour, sky top, horizon, sun colour, sun strength, ambient, sea deep, sea shallow, night (0..1)]
const KEYS = [
  [0, '#0B1630', '#1E2C50', '#7C8CC8', .15, .35, '#123049', '#1F4E63', 1],
  [5, '#1A2348', '#4B4F7A', '#9AA0D8', .2, .4, '#163A55', '#2A5E70', .9],
  [6.5, '#6FA6D6', '#F6C59A', '#FFC690', 1.4, .8, '#2F7FA0', '#6CC0C6', .2],
  [8, '#5DB0E8', '#CFEAF4', '#FFF2DC', 2.4, 1.15, '#2E8FA6', '#7FD3D3', 0],
  [16.5, '#5DB0E8', '#D6ECF2', '#FFF0D6', 2.3, 1.1, '#2E8FA6', '#7FD3D3', 0],
  [18.5, '#6C7FC0', '#FFB27A', '#FF9E6A', 1.5, .75, '#2C6E92', '#6AB5BE', .25],
  [19.6, '#2C3366', '#C9768A', '#E88A78', .6, .5, '#1C4767', '#3A7D8E', .65],
  [21, '#0B1630', '#1E2C50', '#7C8CC8', .15, .35, '#123049', '#1F4E63', 1],
  [24, '#0B1630', '#1E2C50', '#7C8CC8', .15, .35, '#123049', '#1F4E63', 1],
];
const ca = new T.Color(), cb = new T.Color();
export function mood(hour) {
  const h = ((hour % 24) + 24) % 24; let i = 0; while (KEYS[i + 1][0] <= h && i < KEYS.length - 2) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = (h - a[0]) / (b[0] - a[0]), col = j => new T.Color(ca.set(a[j]).lerp(cb.set(b[j]), k)), num = j => a[j] + (b[j] - a[j]) * k;
  return { top: col(1), horizon: col(2), sun: col(3), strength: num(4), ambient: num(5), deep: col(6), shallow: col(7), night: num(8), hour: h };
}

export function sky(scene, small) {
  const U = { top: { value: new T.Color() }, horizon: { value: new T.Color() }, glow: { value: new T.Color() }, sunDir: { value: new T.Vector3(0, 1, 0) } };
  const dome = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,horizon,glow,sunDir;varying vec3 p;void main(){vec3 c=mix(horizon,top,smoothstep(-.02,.55,p.y));float g=pow(max(0.,dot(p,normalize(sunDir))),12.);c+=g*glow*.55;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
  })); scene.add(dome);
  // stars
  const sp = []; for (let i = 0; i < 700; i++) { const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * .9); sp.push(250 * Math.sin(v) * Math.cos(u), 250 * Math.cos(v), 250 * Math.sin(v) * Math.sin(u)); }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
  const stars = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: small ? 1.4 : 1.1, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false })); scene.add(stars);
  // fireflies
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,240,170,1)'); g.addColorStop(.35, 'rgba(255,220,120,.6)'); g.addColorStop(1, 'rgba(255,200,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); })();
  const N = 40, fp = new Float32Array(N * 3), seeds = [...Array(N)].map(() => [Math.random() * 6.28, 1.5 + Math.random() * 5.5, .4 + Math.random()]);
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(fp, 3));
  const flies = new T.Points(fg, new T.PointsMaterial({ map: dot, size: .32, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); scene.add(flies);
  // a few clouds drifting by
  const clouds = new T.Group(); scene.add(clouds); const cm = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, transparent: true, opacity: .92 });
  for (let i = 0; i < 6; i++) { const c = new T.Group(); for (let j = 0; j < 4; j++) { const m = new T.Mesh(new T.IcosahedronGeometry(1.2 + Math.random() * .9, 0), cm); m.position.set(j * 1.5 - 2.2, Math.random() * .6, Math.random() * .8); m.scale.y = .6; c.add(m); } const a = i / 6 * Math.PI * 2; c.position.set(45 * Math.cos(a), 14 + 6 * Math.random(), 45 * Math.sin(a)); c.lookAt(0, c.position.y, 0); c.userData.a = a; clouds.add(c); }
  const hemi = new T.HemisphereLight('#dff4ff', '#a99a72', 1), sun = new T.DirectionalLight('#ffffff', 2); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 60 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; scene.add(hemi, sun, sun.target);
  const fog = new T.Fog('#cfeaf4', 40, 150); scene.fog = fog;

  return function update(hour, t, seaU) {
    const m = mood(hour); U.top.value.copy(m.top); U.horizon.value.copy(m.horizon); U.glow.value.copy(m.sun);
    // the sun (or moon) crosses the sky from east to west
    const day = ((m.hour - 6) / 13) * Math.PI, up = Math.sin(day), dir = m.night > .6 ? new T.Vector3(-.4, .8, .45) : new T.Vector3(Math.cos(day) * .9, Math.max(.18, up), .45);
    U.sunDir.value.copy(dir); sun.position.copy(dir).multiplyScalar(30); sun.color.copy(m.sun); sun.intensity = m.strength;
    hemi.intensity = m.ambient; hemi.color.copy(m.horizon).lerp(new T.Color('#ffffff'), .5); fog.color.copy(m.horizon);
    stars.material.opacity = m.night * .9; clouds.children.forEach(c => { c.userData.a += .0006; c.position.x = 45 * Math.cos(c.userData.a); c.position.z = 45 * Math.sin(c.userData.a); }); cm.color.copy(m.horizon).lerp(new T.Color('#ffffff'), .6);
    flies.material.opacity = Math.max(0, m.night - .2) * 1.2;
    if (flies.material.opacity > 0) { for (let i = 0; i < N; i++) { const [a, r, s] = seeds[i], k = a + t * .12 * s; fp[i * 3] = r * Math.cos(k) + .4 * Math.sin(t * s + i); fp[i * 3 + 1] = 1.1 + .5 * Math.sin(t * .8 * s + i * 2); fp[i * 3 + 2] = r * Math.sin(k) + .4 * Math.cos(t * .7 * s + i); } fg.attributes.position.needsUpdate = true; }
    if (seaU) { seaU.deep.value.copy(m.deep); seaU.shallow.value.copy(m.shallow); seaU.far.value.copy(m.horizon); }
    return m;
  };
}
