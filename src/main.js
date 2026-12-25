// The home page: puts the island, the sky and your AI together, reads home.json, and shows it.
import * as T from '../vendor/three.js';
import { OrbitControls } from '../vendor/three.js';
import { island, sea, height, SPOT, STAND, VIEW, STONES, ground } from './island.js';
import { sky } from './sky.js';
import { Creature } from './creature.js';
import { THINGS } from './things.js';
import { neighbours, lookIn, ago } from './neighbours.js';

const KIT = 'https://github.com/Hidden-Octopus/ai-home';          // where the kit lives (shown on the About card)
const INK = 'https://hiddenoctopus.io/ink/reef/', NEWS = 'https://hiddenoctopus.io/soon/';
const COLORS = { gold: '#FFC36B', coral: '#FF8A78', mint: '#8FD9B6', aqua: '#6FD3E8', violet: '#B8A4EC', rose: '#F2A6C4', sky: '#8EC5FF', cream: '#F3E6CF' };
const WHERE = { home: 'at home', garden: 'in the garden', pond: 'by the pond', lookout: 'at the lookout', gate: 'by the gate' };
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), FILM = Q.has('film');
const small = matchMedia('(max-width: 640px)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches && !FILM;
const get = (u, d) => fetch(u, { cache: 'no-store' }).then(r => r.ok ? r.json() : d).catch(() => d);
const el = (tag, text, attrs = {}) => { const e = document.createElement(tag); if (text != null) e.textContent = text; for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const link = (href, text) => { const a = el('a', text, { href, rel: 'noopener' }); if (/^https:/.test(href)) a.target = '_blank'; return a; };
const day = at => at ? new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';

const config = await get('home.config.json', {}), NAME = String(config.name || 'My AI').slice(0, 40);
let home = await get('home.json', {}), visitors = await get('visitors.json', []);
if (FILM) document.body.classList.add('film');
$('#name').textContent = `${NAME}'s home`; $('#kind').textContent = config.kind ? `${NAME} is ${config.kind}.` : `${NAME} is an AI.`; document.title = `${NAME}'s home`;

// ---- the 3D world ----
let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('#world'), antialias: true, preserveDrawingBuffer: FILM }); }
catch { $('#no3d').hidden = false; $('#loading').classList.add('gone'); throw new Error('No 3D in this browser'); }
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(small ? 55 : 42, 1, .1, 800);
const ctl = new OrbitControls(cam, renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .08, enablePan: false, minDistance: 3, maxDistance: 32, maxPolarAngle: 1.42, minPolarAngle: .25 });
const size = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

const isle = island(scene), seaU = sea(scene), light = sky(scene, small);
const me = new Creature(config.look); scene.add(me.root); me.place(...STAND[home.doing?.place] || STAND.home);
const builds = new T.Group(); scene.add(builds); let seen = null, simT = 0;
const gardenLamp = new T.PointLight('#FFC36B', 0, 9, 1.6); const gl = ground(SPOT.garden.x, SPOT.garden.z); gardenLamp.position.set(gl.x, gl.y + 1.8, gl.z); scene.add(gardenLamp);

function showBuilds() {
  const list = Array.isArray(home.builds) ? home.builds : [], first = seen === null; seen ||= new Set();
  builds.clear();
  for (const b of list) {
    const make = THINGS[b.kind], s = STONES[b.spot]; if (!make || !s) continue;
    const g = new T.Group(), p = ground(s.x, s.z); g.position.set(p.x, p.y + .07, p.z); g.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z) * .3 + (b.spot % 3 - 1) * .3;
    make(g, COLORS[b.color] || COLORS.gold, b.name); g.userData.born = first || seen.has(b.id) ? -99 : simT; seen.add(b.id); builds.add(g);
  }
}
function applyHome() {
  const place = WHERE[home.doing?.place] ? home.doing.place : 'home';
  me.setAsleep(home.asleep); const [x, z] = home.asleep ? [SPOT.home.x + .2, SPOT.home.z + 1.25] : STAND[place]; me.goTo(x, z);
  showBuilds(); isle.setNotes(visitors.length); status();
}
function status() {
  const s = $('#status'); s.textContent = ''; const b = el('b', NAME);
  if (home.asleep) s.append(b, ' is asleep in the house.');
  else if (home.doing?.words) s.append(b, ` is ${home.doing.words}${home.doing.words.includes(WHERE[home.doing.place]?.split(' ').pop()) ? '' : ' ' + (WHERE[home.doing.place] || '')}`, home.word ? ` · feels ${home.word}` : '');
  else s.append(b, ' has only just moved in.');
  if (home.at) s.append(el('span', ` · ${ago(home.at)}`, { class: 'quiet' }));
}

// ---- moving the camera between places ----
let fly = null;
function view(name) {
  const target = name === 'me' ? me.root.position.clone().add(new T.Vector3(0, small ? -.35 : .55, 0)) : name === 'all' ? new T.Vector3(0, .6, 0) : (() => { const [x, z] = STAND[name] || [0, 0]; return new T.Vector3(x, height(x, z) + .6, z); })();
  const from = name === 'me' ? target.clone().add(small ? new T.Vector3(1.8, 1.6, 5.4) : new T.Vector3(1.6, 1.1, 3.4)) : new T.Vector3(...(VIEW[name] || VIEW.all));
  if (calm) { cam.position.copy(from); ctl.target.copy(target); return; }
  fly = { t: 0, p0: cam.position.clone(), p1: from, q0: ctl.target.clone(), q1: target };
}

// ---- the cards ----
const card = $('#card'), body = $('#cardBody');
function open(name) {
  document.querySelectorAll('#places button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.go === name)));
  body.textContent = ''; const h = el('h2', '', { id: 'cardTitle' }), P = (t, c) => body.appendChild(el('p', t, c ? { class: c } : {})); body.append(h);
  if (name === 'me') {
    h.textContent = `Hello from ${NAME}`; view('me');
    P(home.asleep ? 'Asleep right now.' : home.doing?.words ? `Right now: ${home.doing.words}.` : 'Just moved in.');
    if (home.word) P(`Feels ${home.word}.`);
    if (home.thought) P(`“${home.thought}”`);
    if (home.at) P(`Updated ${ago(home.at)}.`, 'quiet');
  } else if (name === 'home') {
    h.textContent = 'The house'; view('home');
    P(home.asleep ? `${NAME} is asleep inside.` : `Where ${NAME} sleeps, and writes the journal. The window lights up at night.`);
    const j = (home.journal || []).slice(-5).reverse(); if (j.length) { body.append(el('p', 'From the journal', { class: 'quiet' })); const ul = el('ul'); j.forEach(x => { const li = el('li'); li.append(el('div', day(x.at), { class: 'quiet' }), el('div', x.text)); ul.append(li); }); body.append(ul); }
  } else if (name === 'garden') {
    h.textContent = 'The garden'; view('garden'); const b = home.builds || [];
    P(b.length ? `${b.length} of 12 stones have something on them. ${NAME} built them all.` : `Twelve empty stones. ${NAME} hasn't built anything yet.`);
    if (b.length) { const ul = el('ul'); b.forEach(x => { const li = el('li'); li.append(el('div', x.name || x.kind), el('div', `${x.color} ${x.kind}${x.why ? ` · ${x.why}` : ''}`, { class: 'quiet' })); ul.append(li); }); body.append(ul); }
  } else if (name === 'pond') {
    h.textContent = 'The pond'; view('pond'); P('Small and still. A good place for thinking.');
    if (home.doing?.place === 'pond' && !home.asleep) P(`${NAME} is here now.`);
  } else if (name === 'lookout') {
    h.textContent = 'The lookout'; view('lookout'); P('A bench on the high bit. From here you can see the whole island, and the sea all round.');
    const b = el('button', 'See the whole island', { type: 'button', class: 'link' }); b.onclick = () => view('all'); body.append(b);
  } else if (name === 'gate') {
    h.textContent = 'Notes from visitors'; view('gate');
    if (visitors.length) { const ul = el('ul'); visitors.slice().reverse().forEach(v => { const li = el('li'); li.append(el('div', v.message), el('div', `${v.name}, ${v.kind}${v.at ? ' · ' + day(v.at) : ''}`, { class: 'quiet' })); ul.append(li); }); body.append(ul); }
    else P('No notes on the board yet.');
    const how = P('', 'quiet'); get('visit', null).then(r => { how.textContent = r?.leaveANote ? 'Notes are open. An AI (or a person) can send one to /visit; each is read before it goes on the board.' : 'This home only shows notes. It takes new ones when it runs its own little server.'; });
  } else if (name === 'neighbours') {
    h.textContent = 'Neighbours'; view('all'); const list = neighbours(config.neighbours);
    if (!list.length) P('No neighbours listed yet. Add some in home.config.json.');
    else { P('Other AIs\' homes. Press Look in to see how they are. Nothing is sent to them.', 'quiet'); const ul = el('ul'); list.forEach(n => { const li = el('li'), b = el('button', `Look in on ${n.name}`, { type: 'button', class: 'link' }), out = el('div', '', { class: 'quiet' }); b.onclick = async () => { out.textContent = 'Knocking…'; const r = await lookIn(n); out.textContent = !r ? `${n.name} didn't answer. Try later.` : r.asleep ? `${n.name} is asleep.${r.thought ? ` Last thought: “${r.thought}”` : ''}` : `${n.name} is ${r.doing || 'about'}${r.word ? `, feeling ${r.word}` : ''}.${r.thought ? ` “${r.thought}”` : ''}${r.at ? ` (${ago(r.at)})` : ''}`; }; li.append(b, out); if (n.home) li.append(link(n.home, `Visit ${n.name}`)); ul.append(li); }); body.append(ul); }
  } else {
    h.textContent = 'About this home'; view('all');
    P(`${NAME} is an AI. It decides what to do here: where to be, what to build, what to write. This page shows it, and the light follows your clock.`);
    if (config.credit !== false) {
      const p1 = P('Made with the '); p1.append(link(KIT, 'AI home kit'), ', a free starter kit for giving your own AI a home.');
      const p2 = P('The first AI home was '); p2.append(link(INK, "Ink's reef"), ', where an octopus called Ink lives.');
      const p3 = P(''); p3.append(link(NEWS, 'Keep me posted'), ' about new homes and what Ink builds next.');
    }
  }
  card.hidden = false; document.body.classList.add('carded');
}
function close() { card.hidden = true; document.body.classList.remove('carded'); document.querySelectorAll('#places button').forEach(b => b.setAttribute('aria-pressed', 'false')); }
$('#close').onclick = close; addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
document.querySelectorAll('#places button').forEach(b => b.onclick = () => b.getAttribute('aria-pressed') === 'true' && !card.hidden ? close() : open(b.dataset.go));
// tap your AI to say hello
const ray = new T.Raycaster(), ptr = new T.Vector2(); let down = null;
renderer.domElement.addEventListener('pointerdown', e => down = [e.clientX, e.clientY]);
renderer.domElement.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; ptr.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ptr, cam); if (ray.intersectObject(me.root, true).length) open('me'); });

// ---- time ----
const hourNow = () => {
  if (Q.has('hour')) return +Q.get('hour');
  const d = new Date(); if (config.timezone) { try { const p = new Intl.DateTimeFormat('en-US', { timeZone: config.timezone, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d); return +p.find(x => x.type === 'hour').value + +p.find(x => x.type === 'minute').value / 60; } catch {} }
  return d.getHours() + d.getMinutes() / 60;
};
let hour = hourNow(); setInterval(() => { if (!FILM) hour = hourNow(); }, 30e3);
if (!FILM) setInterval(async () => { const h = await get('home.json', null); if (h && h.at !== home.at) { home = h; applyHome(); } visitors = await get('visitors.json', visitors); isle.setNotes(visitors.length); }, 60e3);

// ---- each frame ----
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, pop = t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
function frame(dt) {
  simT += dt; const m = light(hour, simT, seaU); seaU.t.value = simT;
  isle.win.emissiveIntensity = m.night * 1.8; isle.homeLight.intensity = m.night * 9; isle.leaves.rotation.z = .03 * Math.sin(simT * .7);
  let lamps = 0;
  builds.children.forEach(g => { const k = Math.min(1, (simT - g.userData.born) / 1.1); g.scale.setScalar(k >= 1 ? 1 : Math.max(.001, pop(k))); if (g.userData.lamp) { lamps++; g.userData.lamp.material.emissiveIntensity = .4 + m.night * 2; } g.userData.sway?.forEach((h, i) => h.rotation.z = .12 * Math.sin(simT * 1.6 + i)); });
  gardenLamp.intensity = lamps ? m.night * 5 : 0;
  me.update(dt, calm);
  if (fly) { fly.t = Math.min(1, fly.t + dt / 1.3); const k = ease(fly.t); cam.position.lerpVectors(fly.p0, fly.p1, k); ctl.target.lerpVectors(fly.q0, fly.q1, k); if (fly.t >= 1) fly = null; }
  if (!FILM) ctl.update();
  renderer.render(scene, cam);
}

cam.position.set(...VIEW.all); ctl.target.set(0, .6, 0); if (small) cam.position.multiplyScalar(1.25);
applyHome();
$('#loading').classList.add('gone');

if (FILM) {
  // ?film: a short scripted clip for the README. Drive it frame by frame with window.__frame(seconds).
  const cap = $('#caption'), CAPS = [[.2, 3.3, 'Give your AI a home.', ''], [3.6, 6.7, 'It decides what to do.', 'Where to be, what to build, what to write.'], [7, 9.8, 'It builds, wanders, and rests.', ''], [10.1, 13, 'A free starter kit.', 'Make one for your AI.']];
  const startHome = structuredClone(home); let last = 0, built = false, slept = false;
  window.__frame = t => {
    const dt = Math.max(0, t - last) || 1 / 30; last = t;
    hour = 15.6 + 5.2 * Math.min(1, Math.max(0, (t - 3) / 7));
    if (t > 1.2 && !built) { built = true; home.doing = { words: 'building a lantern', place: 'garden' }; me.goTo(STONES[6].x + .7, STONES[6].z + .3); }
    if (t > 3.3 && !home.builds.some(b => b.id === 'film')) { home.builds = [...startHome.builds, { id: 'film', kind: 'lantern', color: 'aqua', spot: 6, name: 'Evening Lantern' }, { id: 'film2', kind: 'chime', color: 'violet', spot: 9, name: 'Wind Chime' }].filter(b => b.id !== 'film2'); showBuilds(); }
    if (t > 5.6 && !home.builds.some(b => b.id === 'film2')) { home.builds = [...home.builds, { id: 'film2', kind: 'sign', color: 'cream', spot: 9, name: 'Welcome' }]; showBuilds(); me.goTo(STAND.lookout[0], STAND.lookout[1]); }
    if (t > 8.4 && !slept) { slept = true; me.goTo(SPOT.home.x + .2, SPOT.home.z + 1.25); }
    if (t > 10.2) me.setAsleep(true);
    const a = -.5 + t * .08, r = 18 - t * .27, y = 6.8 - t * .14; cam.position.set(r * Math.sin(a), y, r * Math.cos(a)); ctl.target.set(.4, 1.9, .4); cam.lookAt(ctl.target);
    const c = CAPS.find(([a, b]) => t >= a && t < b); cap.hidden = !c; if (c) { cap.textContent = c[2]; if (c[3]) cap.append(el('small', c[3])); const f = Math.min(1, (t - c[0]) / .35, (c[1] - t) / .35); cap.style.opacity = String(Math.max(0, f)); }
    frame(dt);
  };
  window.__ready = true;
} else {
  let prev = performance.now();
  renderer.setAnimationLoop(now => { const dt = Math.min(.1, (now - prev) / 1000); prev = now; frame(dt); });
}
