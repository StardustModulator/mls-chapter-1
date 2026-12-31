// p. 14: forward and inverse kinematics. Angles in, place out; then place in, angles out.
// Everything happens on a table seen from above. Flat places are squares on the mat: x to the right, y away from you, the shoulder at (0, 0).
import { THREE, V } from '../engine/stage.js';
import { podium, mat, cyl, box, beam, drum, group, glass, setMat } from '../engine/machines.js';
import { rad, deg, clamp, wrap, ik2 } from '../engine/kit.js';

export const U = 0.5, LV = 0.44; // one square in stage units, and the height of the claw, where all the drawing is done
export const W = ([x, y], h = LV) => [x * U, h, -y * U], F = p => [p.x / U, -p.z / U];
export const dist = (p, q = [0, 0]) => Math.hypot(p[0] - q[0], p[1] - q[1]);
export const spin = ([x, y], [cx, cy], a) => { const c = Math.cos(a), s = Math.sin(a); return [cx + c * (x - cx) - s * (y - cy), cy + s * (x - cx) + c * (y - cy)]; };
/** A slider pushed right turns the joint right. The number says how far, the word says which way. */
const way = v => Math.abs(v).toFixed(0) + '°' + (v < 0 ? ' left' : v > 0 ? ' right' : '');
const mix = (p, q, u) => p.map((v, i) => v + (q[i] - v) * u);
/** Camera looking down on a flat place from distance d. */
export const above = (at, d, o = {}) => { const t = rad(o.tilt ?? 79); return { pos: [at[0] * U, d * Math.sin(t), -at[1] * U + d * Math.cos(t)], look: W(at, 0.2), fov: 30, dur: o.dur ?? 2 }; };
export const ringPts = (c, r, a0 = 0, a1 = Math.PI * 2, h = LV) => Array.from({ length: 121 }, (_, i) => { const a = a0 + (a1 - a0) * i / 120; return W([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)], h); });

/** A small table robot: two flat links that swing like a desk lamp, and a claw that hugs a glass. L is in squares.
 *  The forearm is a separate piece on purpose, so a lesson can take the elbow apart. */
export function tableArm({ L = [5, 5], s = 1, ghost = null } = {}) {
  const g = new THREE.Group(), up = new THREE.Group(), fore = new THREE.Group(), l1 = L[0] * U, l2 = L[1] * U, HU = 0.74 * s, HF = LV;
  const flat = (len, w, d, m, y, taper = 0.8) => { const b = beam(len, w, { d, m, taper }); b.rotation.x = -Math.PI / 2; b.position.y = y; return b; };
  if (!ghost) {
    const foot = cyl(0.56 * s, 0.09, mat.dark(), 0.53 * s), collar = cyl(0.38 * s, 0.05, mat.brass()), post = cyl(0.3 * s, HU - 0.16, mat.shell(), 0.27 * s); foot.position.y = 0.045; collar.position.y = 0.11; post.position.y = (HU - 0.16) / 2 + 0.06; g.add(foot, collar, post);
    for (let i = 0; i < 6; i++) { const b = cyl(0.036 * s, 0.03, mat.steel(), 0.036 * s, 6); b.position.set(0.47 * s * Math.cos(i * 1.047), 0.1, 0.47 * s * Math.sin(i * 1.047)); g.add(b); }
  }
  // upper arm: shell, dark service panel, printed stripe, cable
  up.add(flat(l1, 0.44 * s, 0.17 * s, mat.shell(), HU));
  const sd = drum(0.25 * s, 0.36 * s, { axis: 'y' }), ed = drum(0.19 * s, 0.2 * s, { axis: 'y' }); sd.position.y = HU + 0.02; ed.position.set(l1, HU + 0.06 * s, 0); up.add(sd, ed);
  if (!ghost) {
    const pan = box(l1 * 0.46, 0.02, 0.17 * s, mat.pale(), 0.01), tag = box(0.16 * s, 0.022, 0.17 * s, mat.sand(), 0.01); pan.position.set(l1 * 0.5, HU + 0.112 * s, 0); tag.position.set(l1 * 0.5 + l1 * 0.19, HU + 0.114 * s, 0); up.add(pan, tag);
    const cv = new THREE.CatmullRomCurve3([V(0.04, HU + 0.16 * s, 0.13 * s), V(l1 * 0.2, HU + 0.27 * s, 0.2 * s), V(l1 * 0.75, HU + 0.25 * s, 0.17 * s), V(l1 - 0.04, HU + 0.14 * s, 0.09 * s)]), hose = new THREE.Mesh(new THREE.TubeGeometry(cv, 40, 0.026 * s, 10), mat.rubber()); hose.castShadow = true; up.add(hose);
  }
  // forearm: shell, elbow pin, wrist, claw. The middle of the claw is the "hand".
  const wrist = l2 - 0.52 * s; fore.add(flat(wrist - 0.06 * s, 0.36 * s, 0.17 * s, mat.shell(), HF, 0.72)); const pin = cyl(0.17 * s, Math.max(0.12, HU - HF - 0.02), mat.dark()); pin.position.y = (HU + HF) / 2 - 0.02; fore.add(pin);
  if (!ghost) { const pan = box(l2 * 0.3, 0.02, 0.14 * s, mat.pale(), 0.01); pan.position.set(l2 * 0.42, HF + 0.112 * s, 0); fore.add(pan); }
  const cuff = cyl(0.13 * s, 0.14 * s, mat.dark()); cuff.rotation.z = Math.PI / 2; cuff.position.set(wrist, HF, 0); const knuckle = box(0.12 * s, 0.17 * s, 0.32 * s, mat.dark(), 0.03); knuckle.position.set(wrist + 0.1 * s, HF, 0); fore.add(cuff, knuckle);
  const jaws = [1, -1].map(k => { // each jaw turns about its own small bolt
    const j = new THREE.Group(), R = 0.3 * s, r = 0.245 * s, px = -0.4 * s, pz = 0.1 * s, band = (o, i, a, b, d, m) => { const sh = new THREE.Shape(); sh.absarc(0, 0, o, a, b, false); sh.absarc(0, 0, i, b, a, true); const q = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 28 }); q.translate(0, 0, -d / 2); const e = new THREE.Mesh(q, m); e.castShadow = true; e.rotation.x = -Math.PI / 2; e.position.y = HF; e.scale.y = k; return e; };
    const hug = group(band(R, r, 0.55, 2.55, 0.12 * s, mat.sand()), band(r + 0.002, r - 0.018 * s, 0.6, 2.2, 0.1 * s, mat.rubber())), bar = beam(0.24 * s, 0.075 * s, { d: 0.1 * s, m: mat.sand(), taper: 0.9 }); bar.rotation.set(-Math.PI / 2, 0, 0); const bh = group(bar); bh.position.set(px, HF, -k * pz); bh.rotation.y = k * 0.42; const bolt = cyl(0.03 * s, 0.14 * s, mat.brass()); bolt.position.set(px, HF, -k * pz);
    hug.position.set(-px, 0, k * pz); bh.position.set(0, HF, 0); bolt.position.set(0, HF, 0); j.add(hug, bh, bolt); j.position.set(l2 + px, 0, -k * pz); fore.add(j); return j; });
  g.add(up, fore); if (ghost) setMat(g, mat.ghost(ghost, 0.26));
  let q = [0, 0], open = 1;
  const api = { obj: g, up, fore, L, get q() { return q; }, get open() { return open; },
    elbow: () => [L[0] * Math.cos(q[0]), L[0] * Math.sin(q[0])], tip: () => { const e = api.elbow(), a = q[0] + q[1]; return [e[0] + L[1] * Math.cos(a), e[1] + L[1] * Math.sin(a)]; },
    /** Put the forearm anywhere: its elbow end at a flat place, pointing along angle a. */
    foreAt: (p, a, h = 0) => { fore.position.set(p[0] * U, h, -p[1] * U); fore.rotation.y = a; return api; }, upAt: a => { up.rotation.y = a; return api; },
    set: a => { q = [...a]; api.upAt(q[0]); return api.foreAt(api.elbow(), q[0] + q[1]); },
    grip: v => { open = v; jaws[0].rotation.y = 0.55 * v; jaws[1].rotation.y = -0.55 * v; return api; }, show: v => { g.visible = v; return api; },
    to: (k, a, dur = 1.2, e = 'io') => { const f = [...q]; return k.tween(dur, u => api.set(mix(f, a, u)), e); }, hold: (k, v, dur = 0.35) => { const f = open; return k.tween(dur, u => api.grip(f + (v - f) * u)); } };
  return api.set([0, 0]).grip(1);
}
/** A tall drink with a straw. at() puts it on a flat place. */
export function drink() {
  const gl = glass({ r: 0.235, h: 0.74 }), warm = i => { const m = mat.sand(); m.emissive.set(0xe5a960); m.emissiveIntensity = i; return m; }, juice = cyl(0.154, 0.44, warm(0.5), 0.186), skin = cyl(0.187, 0.012, warm(0.15)), straw = cyl(0.02, 0.86, mat.shell()), body = group(gl, juice, skin, straw); juice.position.y = 0.27; skin.position.y = 0.492; straw.position.set(0.07, 0.5, 0.03); straw.rotation.z = -0.2; juice.castShadow = true;
  const o = { obj: group(body), body, at: (p, h = 0) => { o.p = [...p]; o.obj.position.set(...W(p, h)); return o; }, lean: (x, z) => { body.rotation.set(z, 0, x); return o; }, show: v => { o.obj.visible = v; return o; } }; return o.at([0, 0]);
}
/** The table: a big pale top, a cutting mat ruled in squares, and a few things from the bar. */
export function tableTop(k, { at = [4, 0], half = 8 } = {}) {
  const pd = podium(13); pd.position.y = -0.1; k.add(pd); const m = box(half * 2 * U + 0.5, 0.03, half * 2 * U + 0.5, mat.pale(), 0.015); m.position.set(at[0] * U, -0.016, -at[1] * U); m.castShadow = false; k.add(m);
  const grid = k.grid({ size: half * 2 * U, step: U, plane: 'xz', at: W(at, 0.002), color: 'haze', opacity: 0.5 }), h = half; k.line([[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]].map(p => W([p[0] + at[0], p[1] + at[1]], 0.004)), { color: 'haze', w: 0.009 });
  return { pd, mat: m, grid };
}
/** A round bar tray with empty glasses, standing off the mat. */
const tray = () => { const rim = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.035, 10, 90), mat.steel()); rim.rotation.x = Math.PI / 2; rim.position.y = 0.07; rim.castShadow = true; const g = group(cyl(1, 0.05, mat.stone()), rim); g.children[0].position.y = 0.025; [[0.45, 0.2], [-0.4, 0.42], [-0.1, -0.5]].forEach(([x, z]) => { const a = glass({ r: 0.235, h: 0.74 }); a.position.set(x, 0.05, z); g.add(a); }); return g; };
export const coaster = () => { const c = group(cyl(0.33, 0.022, mat.dark()), cyl(0.27, 0.004, mat.clay())); c.children[0].position.y = 0.011; c.children[1].position.y = 0.023; c.castShadow = false; return c; };

/** Beat 3: what a near miss tells us about the learner's thinking. */
const MISS = { '0,5': 'That is where the shoulder alone puts the hand. The elbow then bends the last 2 squares left.', '3,2': 'That is the elbow alone. The shoulder then swings the whole arm round.', '2,3': 'Right height. But after two left turns the last 2 squares point left, not right.', '-5,0': 'That turns the whole arm twice. Only the last 2 squares make both turns.', '-3,2': 'Very near. The long part points up, so 3 up. The short part points left, so 2 left.' };
const G1 = [7, 1], GA = [8, 0], GB = [4.8, 3.6], Q = Math.PI / 2, WIDE = [4.2, 0];

export default {
  id: 'reach', act: 3, title: 'Reach for a point', pages: 'p. 14', hook: 'The glass is there. How should each joint turn to get the hand to it?',
  ideas: [{ id: 'forward', name: 'Joint angles in, one hand place out' }, { id: 'tip-inward', name: 'Turn from the hand inward, using start places' }, { id: 'inverse', name: 'A place in: two answers, one, or none' }],
  cam: above(WIDE, 13), set: { floor: false, target: [1.8, 0, 0] },
  terms: {
    'forward kinematics': 'You know how far every joint is turned. You work out where the hand is.',
    'inverse kinematics': 'You know where the hand should be. You work out how far every joint must turn.',
    'quarter turn': 'A turn of 90 degrees. One corner of a square. Four of them bring you all the way round.',
  },
  setup(k) {
    const t = tableTop(k), s = { t, big: tableArm(), ghost: tableArm({ ghost: 'sky' }), small: tableArm({ L: [3, 2], s: 0.72 }), pale: tableArm({ L: [3, 2], s: 0.72, ghost: 'sky' }), glass: drink(), pad: coaster() };
    const tr = tray(); tr.position.set(...W([17.2, 3.7], -0.03)); k.add(tr); k.add(s.big.obj, s.ghost.obj, s.small.obj, s.pale.obj, s.glass.obj, s.pad);
    /** One picture of the table. Every beat names what is on it, so jumping about is safe. */
    s.stage = ({ big, ghost, small, pale, glass: p, grip = 1 } = {}) => { for (const [n, q] of [['big', big], ['ghost', ghost], ['small', small], ['pale', pale]]) { s[n].show(!!q); if (q) s[n].set(q).grip(n === 'big' || n === 'small' ? grip : 0); } s.big.up.visible = s.big.fore.visible = true; s.glass.show(!!p); s.pad.visible = !!p; s.put(p || G1); s.glass.lean(0, 0); };
    s.put = (p, h = 0) => { s.glass.at(p, h); s.pad.position.set(...W(p, 0)); }; s.stage({ big: [2.1, -2.5], glass: G1 }); return s;
  },
  beats: [
    { film: true, head: 'The glass is there. The arm is here', say: 'An arm cannot be told "go there". It can only turn its two joints. So which way, and how far?',
      simple: 'You reach for a cup without thinking about your elbow. A robot has to work out the elbow, and the shoulder, every single time.',
      enter: async (k, s) => {
        s.stage({ big: [2.2, -2.7], glass: G1 }); s.pad.visible = false; const from = [14.6, 12], path = u => mix(from, G1, u), look = p => W(p, 0.4); s.glass.at(from);
        const c0 = [4.55, 0.62, 1.75], c1 = [4.3, 3.2, 5.6], l1 = [1.8, 0.4, -0.2]; k.cam({ pos: c0, look: look(from), fov: 34, dur: 0 }); k.sfx('whoosh', 0.7);
        await k.b.tween(2.5, u => { const p = path(u); s.glass.at(p); k.cam({ pos: c0, look: look(p), fov: 34, dur: 0 }); }, u => 1 - (1 - u) ** 2.6);
        k.b.tween(1, u => s.glass.lean(0.09 * Math.sin(u * 14) * (1 - u), 0.13 * Math.sin(u * 14) * (1 - u)), 'linear'); k.sfx('click'); await k.b.wait(0.5);
        k.cam({ pos: c1, look: l1, fov: 32, dur: 2.6 }); await k.b.wait(0.9); const go = async (q, d) => { k.sfx('servo'); await s.big.to(k.b, q, d); }, at = p => ik2(5, 5, ...p)[1].q;
        await go([1.15, -0.9], 1.3); await go(at([5.2, 3.1]), 1); await s.big.hold(k.b, 0, 0.22); k.sfx('clank'); await k.b.wait(0.55); await s.big.hold(k.b, 1, 0.3);
        const q = [...s.big.q]; await k.b.tween(1.1, u => s.big.set([q[0], q[1] + 0.1 * Math.sin(u * 12.57) * (1 - u)]), 'linear'); await go(at([4.4, 0.6]), 0.8); await go(at([6.3, -2]), 0.8); await s.big.hold(k.b, 0, 0.22); k.sfx('clank'); await k.b.wait(0.4); await s.big.hold(k.b, 1, 0.3); await go([1.5, -2.2], 1.6);
      } },
    { head: 'You drive the arm', say: 'You get what the robot gets: one control for each joint, and nothing else.', cam: above([3.6, 0.4], 11.4),
      simple: 'It is like steering a crane with two levers. No lever says "go to the glass". You turn, you look, you turn again.',
      enter: (k, s) => {
        s.stage({ big: [rad(110), rad(-130)], glass: G1 }); s.won = false; s.moves = 0; let last = ''; const mv = i => v => { if (s.won) return; if (last !== i) { last = i; s.moves++; } const q = [...s.big.q]; q[i] = rad(-v); s.big.set(q); };
        s.dials = [k.b.slider({ label: 'Shoulder', min: -120, max: 90, step: 1, value: -110, fmt: way, on: mv(0) }), k.b.slider({ label: 'Elbow', min: -150, max: 150, step: 1, value: 130, fmt: way, on: mv(1) })];
        k.b.label('Shoulder', () => W([-0.1, -1.6], 0)); const e = k.b.label('Elbow', () => W(s.big.elbow(), 0.8), { dy: -34 }), gl = k.b.label('Glass', W([G1[0], G1[1] - 1.25], 0));
        const tr = k.b.line([], { color: 'sand', w: 0.012, opacity: 0.55 }), P = []; let still = 0;
        k.b.tick(dt => { const p = s.big.tip(); if (!P.length || dist(P.at(-1), p) > 0.25) { P.push(p); if (P.length > 200) P.shift(); tr.set(P.map(q => W(q, 0.012))); } still = dist(p, G1) < 0.42 ? still + dt : 0; if (!s.won && still > 0.22) { s.won = true; gl.show(false); const q = ik2(5, 5, ...G1).sort((a, b) => Math.abs(a.q[1] - s.big.q[1]) - Math.abs(b.q[1] - s.big.q[1]))[0].q; s.dials.forEach(x => x.enable(false)); s.big.to(k.b, q, 0.25).then(() => { k.sfx('clank'); s.big.hold(k.b, 0, 0.3); }); } });
      },
      goal: { text: 'Turn the two joints until the claw is around the glass.', idea: 'forward', done: s => s.won && s.big.open < 0.02, hints: ['Turn one joint, watch the claw, then turn the other. The bend at the elbow brings the claw nearer or farther.', 'Try the shoulder near 53 left and the elbow near 90 right.'],
        solve: async (k, s) => { await k.b.tween(1, u => s.dials[1].set(130 - 40 * u)); await k.b.tween(1, u => s.dials[0].set(-110 + 57 * u)); },
        after: s => `You did it by eye${s.moves > 1 ? `, in ${s.moves} moves` : ''}. A robot has to work out both angles before it sets off.` } },
    { head: 'First, the easy direction', say: 'This smaller arm lies straight: 3 squares, then 2. Next, both joints turn left by a [[quarter turn]].', cam: above([0.7, 0.4], 7.6, { tilt: 82 }),
      simple: 'A left turn goes against the hands of a clock. A quarter turn left takes something pointing right and points it up the screen.',
      enter: (k, s) => {
        s.stage({ small: [0, 0], grip: 0.4 }); s.done3 = false; const c = s.puck = group(cyl(0.17, 0.05, mat.sand()), cyl(0.05, 0.02, mat.shell())); c.children[0].position.y = 0.025; c.children[1].position.y = 0.055; k.b.add(c); s.spot = [4, 3]; const put = s.putPuck = p => { s.spot = [clamp(p[0], -4, 6), clamp(p[1], -4, 4)]; c.position.set(...W(s.spot, 0)); }; put([4, 3]);
        const l = k.b.label('My guess', () => W([s.spot[0], s.spot[1] - 0.62], 0.05)), a = k.b.label('3 squares', W([1.5, 0.75], 0.3)), b = k.b.label('2 squares', W([4.1, 0.75], 0.3)); s.moved = false;
        const d = k.b.drag(() => W(s.spot, 0.05), { plane: 'xz', r: 0.24, px: 44, on: p => { if (s.done3 || s.busy3) return; put(F(p)); }, end: () => { put(s.spot.map(Math.round)); s.moved = true; tip?.remove(); tip = null; } }); let tip = null; // the button answers even when the disc has not been moved
        const bt = k.b.button('Make both turns', () => { if (s.moved) s.run3(); else tip ??= k.b.say('First drag the disc to where you think the hand will end up.'); }, { where: 'ctrl' }); s.busy3 = false;
        s.run3 = async () => { if (s.busy3) return; s.busy3 = true; bt.remove(); d.enable(false); a.show(false); b.show(false); const tr = k.b.line([], { color: 'sand', w: 0.016 }), P = []; k.sfx('servo'); const go = async (f, d) => { await k.b.tween(d, u => { s.small.set(f(u)); P.push(W(s.small.tip(), 0.02)); tr.set(P); }); }; await go(u => [Q * u, 0], 1.5); await k.b.wait(0.4); k.sfx('servo'); await go(u => [Q, Q * u], 1.3); k.sfx('click'); k.b.dot(W([-2, 3], 0.03), { color: 'sage', r: 0.07 }); k.b.label('2 left, 3 up', W([-2.1, 4.45], 0.1)); s.hit3 = dist(s.spot, [-2, 3]) < 0.6; await k.b.wait(0.2); s.done3 = true; };
      },
      goal: { text: 'Where will the hand end up? Put the disc there, then let the arm turn.', idea: 'forward', done: s => s.done3, hints: ['Turn the shoulder in your head first. The whole arm now points up the screen, 5 squares long.', 'Then bend the last 2 squares to the left.'],
        solve: async (k, s) => { if (!s.moved) { await k.b.tween(1, u => s.putPuck(mix([4, 3], [-2, 3], u))); s.moved = true; } await s.run3(); },
        after: s => `${s.hit3 ? 'Spot on.' : MISS[s.spot.map(Math.round).join()] || 'The hand landed 2 left and 3 up.'} Angles in, one place out. That is [[forward kinematics]].` } },
    { head: 'Which joint should turn first?', say: 'A moving elbow is hard to keep track of. So each button turns the arm about a fixed pin, placed where that joint started.', cam: above([0.6, 0.5], 9.2, { tilt: 82 }),
      simple: 'Think of a paper arm lying on a table. You may turn it only about two drawing pins, and the pins stay put. Which turn should go first?',
      enter: (k, s) => {
        const E0 = [3, 0], O = [0, 0]; s.stage({ small: [0, 0], pale: [Q, Q], grip: 0.4 }); s.tried = {}; s.both = false; s.run = [];
        for (const p of [O, E0]) { const pin = group(cyl(0.24, 0.02, mat.brass()), cyl(0.17, 0.024, mat.shell()), cyl(0.05, 0.12, mat.brass())); pin.children[2].position.y = 0.06; pin.position.set(...W(p, 0.01)); pin.visible = p !== O; k.b.add(pin); }
        k.b.label('Shoulder pin', W([0, -1.05], 0)); k.b.label('Elbow pin', W([3, -1.05], 0)); const goalL = k.b.label('Aim here', W([-2.1, 4.45], 0.2), { color: 'sky' });
        let up = 0, E = [...E0], a = 0; const draw = (h = 0) => { s.small.upAt(up); s.small.foreAt(E, a, h); }, rod = k.b.line([], { color: 'stone', w: 0.012, dash: 0.07 }), tr = k.b.line([], { color: 'sand', w: 0.018 }), gap = k.b.line([], { color: 'clay', w: 0.018, dash: 0.08 }), off = k.b.label('It came apart', W([1.9, -2.6], 0.6), { color: 'clay' }); off.show(false);
        const B = {}; B.elbow = k.b.button('Elbow turn', () => s.turn('elbow'), { where: 'ctrl' }); B.shoulder = k.b.button('Shoulder turn', () => s.turn('shoulder'), { where: 'ctrl' });
        const reset = () => { up = a = 0; E = [...E0]; draw(); rod.set([]); tr.set([]); gap.set([]); off.show(false); goalL.set('Aim here'); s.run = []; B.elbow.disabled = B.shoulder.disabled = false; };
        s.turn = async w => {
          if (s.busy4 || s.run.includes(w)) return; s.busy4 = true; B.elbow.disabled = B.shoulder.disabled = true; s.run.push(w); const c = w === 'elbow' ? E0 : [0, 0], u0 = up, e0 = [...E], a0 = a, tip = () => [E[0] + 2 * Math.cos(a), E[1] + 2 * Math.sin(a)], loose = w === 'elbow' && s.run.length === 2, P = []; k.sfx(loose ? 'whoosh' : 'servo');
          await k.b.tween(loose ? 2 : 1.5, u => { E = spin(e0, c, Q * u); a = a0 + Q * u; if (w === 'shoulder') up = u0 + Q * u; draw(loose ? 0.35 * Math.sin(Math.PI * u) : 0); rod.set([W(c, 0.9), W(tip(), 0.5)]); P.push(W(tip(), 0.02)); tr.set(P); }); rod.set([]);
          if (s.run.length === 1) { B[w === 'elbow' ? 'shoulder' : 'elbow'].disabled = false; s.busy4 = false; return; }
          const ok = s.run[0] === 'elbow'; k.sfx(ok ? 'clank' : 'thud'); if (ok) goalL.set('It fits'); else { gap.set([W([0, 3], 0.5), W(E, 0.5)]); off.show(true); } s.tried[ok ? 'in' : 'out'] = 1; await k.b.wait(ok ? 1.3 : 2);
          if (s.tried.in && s.tried.out) { if (!ok) { reset(); B.elbow.disabled = B.shoulder.disabled = true; up = Q; E = [0, 3]; a = Math.PI; await k.b.tween(0.01, () => {}); draw(); goalL.set('It fits'); } B.elbow.remove(); B.shoulder.remove(); s.both = true; return; } reset(); s.busy4 = false;
        }; s.busy4 = false; draw();
      },
      goal: { text: 'Press both buttons. Then try the other order. Which order lands on the pale arm?', idea: 'tip-inward', done: s => s.both, hints: ['Press one button, then the other. Then do it again the other way round.', 'Start with the elbow pin once, and start with the shoulder pin once.'],
        solve: async (k, s) => { while (s.busy4 && !s.both) await k.b.wait(0.1); if (s.run.length === 1) await s.turn(s.run[0] === 'elbow' ? 'shoulder' : 'elbow'); for (const o of [['shoulder', 'elbow'], ['elbow', 'shoulder']]) { if (s.tried[o[0] === 'elbow' ? 'in' : 'out']) continue; for (const w of o) await s.turn(w); } },
        after: 'Elbow first works, because the elbow is still on its pin. Shoulder first carries the elbow away, so its pin is now in the wrong place.' } },
    { head: 'Start at the hand end', cam: above([2.4, 1.6], 8.6),
      name: { term: 'Product of exponentials', means: 'A recipe for finding the hand. Do the turns one by one, starting at the hand end. Turn about the places where the joints started.', page: 14, book: 'The book credits Roger Brockett. Most other textbooks use the Denavit-Hartenberg method. Both give the same answer.' },
      simple: 'Fold the end of the paper first, then the middle. That way, nothing you still need has moved.',
      enter: (k, s) => { s.stage({}); const a = s.mid = tableArm({ L: [4, 3], s: 0.8 }); a.grip(0.4); k.b.add(a.obj); s.l5 = [k.b.label('4', W([2, 0.75], 0.4)), k.b.label('3', W([5.4, 0.75], 0.4))]; },
      ask: { type: 'number', q: 'This arm has links of 4 and 3. The elbow makes a quarter turn right, then the shoulder a quarter turn left. How far is the hand from the shoulder, in a straight line?', idea: 'tip-inward', answer: 5, tol: 0.05, unit: 'squares', hints: ['Elbow first. The hand is now 4 along and 3 to the side.', 'A square corner with sides 4 and 3. Use Pythagoras.'], diagnose: v => (Math.abs(v - 7) < 0.01 ? 'It is 7 only while the arm is straight. The elbow has bent.' : Math.abs(v - 25) < 0.01 ? 'That is the square of it. Now take the square root.' : Math.abs(v - 1) < 0.01 ? 'It would be 1 if the arm folded right back on itself. This is only a quarter turn.' : null), solution: 'After the elbow turn the hand is 4 along and 3 to the side. 16 plus 9 is 25, so it is 5 away.', after: 'Yes, 5. The shoulder swings the hand round, but it stays 5 away.',
        then: async (k, s) => { s.l5.forEach(l => l.show(false)); await s.mid.to(k.b, [0, -Q], 1.2); const l = k.b.line([W([0, 0]), W(s.mid.tip())], { color: 'sky', w: 0.02, front: true }), lab = k.b.label('5', () => W(mix([0, 0], s.mid.tip(), 0.45), 0.5), { color: 'sky' }); await k.b.wait(0.4); const q = [...s.mid.q]; await k.b.tween(1.4, u => { s.mid.set([Q * u, q[1]]); l.set([W([0, 0]), W(s.mid.tip())]); }); } },
      more: { title: 'Why such a long name', text: 'Here an "exponential" is one finished turn, built from countless tiny steps. "Product" means doing one after another. Our arm turns only flat on the table. The same recipe works for arms that turn in every direction.' } },
    { head: 'Now the hard direction', cam: above([4.2, 0], 11),
      simple: 'Before, you knew the angles and looked for the hand. Now you know where the hand must be, and you look for the angles.',
      enter: async (k, s) => { s.stage({ big: [1.15, -1.2], glass: GA }); s.guess = null; const l = k.b.line([], { color: 'sky', w: 0.02 }), lab = k.b.label('8 squares', W([4.2, -0.7], 0.1), { color: 'sky' }); lab.show(false); k.b.label('5', () => W(mix([0, 0], s.big.elbow(), 0.5), 0.8), { dx: -34 }); k.b.label('5', () => W(mix(s.big.elbow(), s.big.tip(), 0.45), 0.5), { dy: -36 }); await k.b.wait(0.6); await k.b.tween(1, u => l.set([W([0, 0], 0.03), W([8 * u, 0], 0.03)])); lab.show(true); },
      ask: { q: 'Now you know the place, not the angles. In how many ways can this arm bend and hold the glass there?', predict: true, fixed: true, key: 'guess', options: [{ t: 'One way' }, { t: 'Two ways', ok: true }, { t: 'As many as you like' }] } },
    { head: 'Take the elbow apart', say: 'The elbow bolt is out. One half turns about the shoulder. The other half turns about the glass.', cam: above([4.4, 0], 11.4),
      simple: 'Two sticks, each pinned at one end. The arm is whole again wherever the two loose ends touch.',
      enter: (k, s) => {
        s.stage({ big: [0, 0], glass: GA, grip: 0 }); s.found = {}; s.all = false; s.busy7 = false; const T = s.T = [rad(78), rad(70)], ends = [() => [5 * Math.cos(T[0]), 5 * Math.sin(T[0])], () => [8 + 5 * Math.cos(T[1]), 5 * Math.sin(T[1])]], C = [[0, 0], GA], R = T.map(a => [a, a]), arc = [0, 1].map(() => k.b.line([], { color: 'sky', w: 0.018 }));
        const draw = s.draw7 = () => { s.big.upAt(T[0]).foreAt(ends[1](), T[1] + Math.PI); T.forEach((a, i) => { R[i][0] = Math.min(R[i][0], a); R[i][1] = Math.max(R[i][1], a); if (R[i][1] - R[i][0] > 0.01) arc[i].set(ringPts(C[i], 5, R[i][0], Math.min(R[i][1], R[i][0] + 6.2832))); }); };
        s.swing = (i, a) => { if (s.busy7) return; T[i] += clamp(wrap(a - T[i]), -0.5, 0.5); draw(); const p = ends[0](), q = ends[1](); if (dist(p, q) < 0.42) meet(p[1] > 0 ? 1 : -1); };
        const meet = async side => {
          if (s.found[side]) return; s.busy7 = true; const f = [...T], to = [Math.atan2(3 * side, 4), Math.atan2(3 * side, -4)]; await k.b.tween(0.16, u => { T.forEach((a, i) => { T[i] = f[i] + wrap(to[i] - f[i]) * u; }); draw(); }); k.sfx('clank'); s.found[side] = 1; const bolt = k.b.add(group(cyl(0.09, 0.1, mat.brass(), 0.09, 6), cyl(0.045, 0.3, mat.steel()))); await k.b.tween(0.35, u => bolt.position.set(...W([4, 3 * side], 0.93 + 1.2 * (1 - u))), 'in'); k.sfx('click'); k.b.label(s.found[-side] ? 'Way two' : 'Way one', W([4, 4.15 * side], 0.4)); await k.b.wait(0.9);
          if (s.found[-side]) { s.ghost.show(true).set([Math.atan2(-3 * side, 4), wrap(Math.atan2(3 * side, 4) * 2)]); D.forEach(d => d.enable(false)); const g = R.map(r => [...r]); await k.b.tween(1.4, u => arc.forEach((l, i) => l.set(ringPts(C[i], 5, g[i][0], g[i][1] + (g[i][0] + 6.2832 - g[i][1]) * u)))); s.all = true; return; }
          bolt.visible = false; k.b.dot(W([4, 3 * side], 0.5), { color: 'sage', r: 0.09 }); const h = [...T]; await k.b.tween(0.5, u => { T[0] = h[0] - 0.22 * side * u; T[1] = h[1] + 0.22 * side * u; draw(); }, 'out'); s.busy7 = false;
        };
        const D = [0, 1].map(i => k.b.drag(() => W(ends[i](), 0.8), { plane: 'xz', r: 0.27, px: 44, on: p => { const q = F(p); s.swing(i, Math.atan2(q[1] - C[i][1], q[0] - C[i][0])); } })); draw();
      },
      goal: { text: 'Swing both halves until their ends meet. Then find every other place where they meet.', idea: 'inverse', done: s => s.all, hints: ['Pull the two rings towards each other, above the line from shoulder to glass.', 'Now try below that line, nearer to you.'],
        solve: async (k, s) => { while (s.busy7 && !s.all) await k.b.wait(0.1); for (const side of [1, -1]) { if (s.found[side]) continue; const to = [Math.atan2(3 * side, 4), Math.atan2(3 * side, -4)], f = [...s.T]; await k.b.tween(1.4, u => { for (const i of [0, 1]) if (!s.busy7) s.swing(i, f[i] + (side > 0 ? wrap(to[i] - f[i]) : (i ? 1 : -1) * Math.abs((((i ? to[i] - f[i] : f[i] - to[i]) % 6.2832) + 6.2832) % 6.2832)) * u); }); await k.b.wait(1.8); } },
        after: s => `Each loose end draws a circle, and two circles cross at two places. ${s.guess === 'Two ways' ? 'You guessed two, and two it is.' : s.guess ? `You guessed "${s.guess.toLowerCase()}". It is two.` : 'So there are two ways to bend.'}` } },
    { head: 'Does it always have two answers?', say: 'Move the glass and watch the circles. The pale arm shows the second way to bend.', cam: above([4.9, 0], 12.6),
      simple: 'Each crossing is a place for the elbow. Two crossings, two ways. Circles that only touch give one way. Circles that miss give none.',
      enter: (k, s) => {
        s.stage({ big: [0, 0], ghost: [0, 0], glass: GA, grip: 0 }); s.seen = {}; s.fin = false; k.b.line(ringPts([0, 0], 5), { color: 'sky', w: 0.018 }); const c2 = k.b.line([], { color: 'sky', w: 0.018 }), gap = k.b.line([], { color: 'clay', w: 0.022, dash: 0.09, front: true }), dots = [0, 1].map(() => k.b.dot([0, 0, 0], { color: 'sage', r: 0.075, front: true }));
        const n = k.b.readout({ label: 'Ways to hold it', color: 'bone' }), r = k.b.readout({ label: 'Glass is', color: 'sky' }), rim = k.b.line([], { color: 'stone', w: 0.014, dash: 0.12 }), rl = k.b.label('Edge of reach', W([7.4, 7.6], 0.05)); rl.show(false); let was = 2, held = 0;
        const near10 = innerWidth <= 900 ? 0.7 : 0.45; let tip = null; // the straight-arm spot is sticky, so a hand can find it
        s.count = 2; s.move = p => { if (s.fin) return; let q = [clamp(p[0], -3.5, 12.2), clamp(p[1], -6.8, 6.8)], d = dist(q); if (d < 1.8) { q = d < 0.01 ? [1.8, 0] : q.map(v => v * 1.8 / d); d = 1.8; } if (Math.abs(d - 10) < near10) { q = q.map(v => v * 10 / d); d = 10; }
          s.put(q); const sol = d > 10.0001 ? [] : d > 9.999 ? [{ q: [Math.atan2(q[1], q[0]), 0] }] : ik2(5, 5, ...q); s.count = sol.length; const th = Math.atan2(q[1], q[0]); c2.set(ringPts(q, 5)); s.big.set(sol.length ? sol.at(-1).q : [th, 0]).grip(sol.length ? 0 : 1); s.ghost.show(sol.length === 2); if (sol.length === 2) s.ghost.set(sol[0].q);
          dots.forEach((o, i) => { o.visible = !!sol[i]; if (sol[i]) o.position.set(...W([5 * Math.cos(sol[i].q[0]), 5 * Math.sin(sol[i].q[0])], 0.98)); }); gap.set(sol.length ? [] : [W(s.big.tip()), W(q)]); n.set(['none', 'one', 'two'][sol.length]); r.set(d.toFixed(1) + ' squares away'); if (sol.length !== was) { k.sfx(sol.length === 1 ? 'click' : 'tick'); was = sol.length; } };
        const d = k.b.drag(() => W(s.glass.p, 0.5), { plane: 'xz', r: 0.52, px: 56, on: p => s.move(F(p)) }); s.move(GA);
        k.b.tick(dt => { held = s.count === s.hc ? held + dt : 0; s.hc = s.count; if (held > (s.count === 1 ? 0.3 : 0.6) && s.count < 2 && !s.seen[s.count]) { s.seen[s.count] = 1; k.sfx('reveal', 0.4); tip?.remove(); tip = null; if (!s.seen[0] || !s.seen[1]) tip = k.b.say(s.seen[1] ? 'That is the spot with one way. Now find a spot with none.' : 'That is a spot with none. Now find the spot with only one way.'); else k.b.tween(1.2, u => rim.set(ringPts([0, 0], 10, -0.86 * u, 0.86 * u, 0.02))).then(() => { rl.show(true); s.fin = true; d.enable(false); }); } });
      },
      goal: { text: 'Find a spot with only one way to hold the glass. Then a spot with none.', idea: 'inverse', done: s => s.fin, hints: ['Pull the glass slowly away from the shoulder and watch the number of ways.', 'One way: 10 squares out, with the arm completely straight. None: farther still.'],
        solve: async (k, s) => { const f = [...s.glass.p]; await k.b.tween(1.2, u => s.move(mix(f, [10, 0], u))); await k.b.wait(0.7); await k.b.tween(0.8, u => s.move([10 + 1.8 * u, 0])); await k.b.wait(0.8); },
        after: 'Nearer than 10 squares: two ways. At exactly 10, the arm is straight: one way. Farther than 10: none.' },
      more: { title: 'Can a glass be too near?', text: 'Yes, if the two links are not equally long. Take links of 5 and 2 squares. Fold the short one right back, and the hand is still 3 squares from the shoulder. So this arm reaches a ring: nothing nearer than 3, nothing farther than 7.' } },
    { head: 'Solve one joint at a time', say: 'The glass is 6 squares from the shoulder. Only the elbow can change how far out the hand is.', cam: above([2.8, 1], 11),
      simple: 'Think of drawing a circle with compasses. First you set how wide they open. Then you turn them. Turning never changes the width.',
      enter: (k, s) => {
        s.stage({ big: [rad(5), rad(25)], glass: GB }); s.phase = 0; s.ok9 = false; const b6 = 2 * Math.acos(0.6), th = Math.atan2(3.6, 4.8); let still = 0;
        k.b.line(ringPts([0, 0], 6), { color: 'stone', w: 0.014, dash: 0.1 }); k.b.label('6 squares out', W([-1.9, 6.35], 0.1)); const reach = k.b.line([], { color: 'sky', w: 0.02, front: true }), ro = k.b.label('', () => W(mix([0, 0], s.big.tip(), 0.52), 0.98), { color: 'sky' }), tr = k.b.line([], { color: 'sage', w: 0.024 }); let a0 = null;
        const set = i => v => { if (s.ok9 || (i === 0 && s.phase === 0) || (i === 1 && s.phase === 1)) return; const q = [...s.big.q]; q[i] = rad(-v); s.big.set(q); };
        s.sl = [k.b.slider({ label: 'Elbow', min: -150, max: 150, step: 1, value: -25, fmt: way, on: set(1) }), k.b.slider({ label: 'Shoulder', min: -120, max: 120, step: 1, value: -5, fmt: way, on: set(0) })]; s.sl[1].enable(false);
        k.b.tick(dt => { const p = s.big.tip(), d = dist(p); reach.set([W([0, 0], 0.98), W(p, 0.6)]); ro.set(d.toFixed(1) + ' squares');
          if (s.phase === 0) { still = Math.abs(d - 6) < 0.45 ? still + dt : 0; if (still > 0.3) { s.phase = 1; still = 0; s.sl[0].enable(false); k.sfx('clank'); const q = s.big.q; s.big.to(k.b, [q[0], Math.sign(q[1]) * b6], 0.2).then(() => { s.sl[1].enable(true); a0 = Math.atan2(s.big.tip()[1], s.big.tip()[0]); s.ready9 = true; }); } }
          else if (!s.ok9 && s.ready9) { const a = Math.atan2(p[1], p[0]); tr.set(ringPts([0, 0], 6, a0, a)); still = Math.abs(wrap(a - th)) < 0.1 ? still + dt : 0; if (still > 0.25) { s.ok9 = true; s.sl[1].enable(false); const q = s.big.q; s.big.to(k.b, [th - q[1] / 2, q[1]], 0.2).then(() => { k.sfx('clank'); s.big.hold(k.b, 0, 0.3); }); } } }); s.ready9 = false;
      },
      goal: { text: 'Bend the elbow until the hand is 6 squares out. It locks. Then turn the shoulder.', idea: 'inverse', done: s => s.ok9 && s.big.open < 0.02, hints: ['Watch the number on the line from shoulder to hand. You want 6.0.', 'Bend the elbow to about 106 degrees, left or right. Then swing the shoulder until the claw meets the glass.'],
        solve: async (k, s) => { if (s.phase === 0) await k.b.tween(1.2, u => s.sl[0].set(-25 - 81 * u)); await k.b.wait(0.8); const t = -Math.round(deg(Math.atan2(3.6, 4.8) - s.big.q[1] / 2)), f = s.sl[1].value; await k.b.tween(1.2, u => s.sl[1].set(f + (t - f) * u)); },
        after: s => `Two turns and done${s.moves > 2 ? `, not ${s.moves}` : ''}. Turning the shoulder never changed the 6. So each joint gets its own job.` } },
    { head: 'The backwards question', cam: above([3.2, 0], 10.4),
      name: { term: 'Inverse kinematics', means: 'Place in, joint angles out. Paden and Kahan cut it into small puzzles, like yours: first the distance, then the direction.', page: 14, book: 'Such puzzles find every answer for many factory robots. Other arms need harder maths, called algebraic geometry.' },
      simple: 'Forward: angles to place. Inverse: place to angles. Inverse means backwards.',
      enter: (k, s) => { const q = ik2(5, 5, 6, 0)[1].q; s.stage({ big: q, glass: [6, 0], grip: 0 }); const L = (a, b, c = 'sky', d = 0) => k.b.line([W(a, 0.96), W(b, 0.96)], { color: c, w: 0.02, dash: d, front: true }); L([0, 0], [6, 0]); L([3, 0], [3, 4], 'sand', 0.09); k.b.dot(W([3, 0], 0.96), { color: 'sky', r: 0.05, front: true }); k.b.label('3', W([1.5, -0.6], 0.96), { color: 'sky' }); k.b.label('3', W([4.5, -0.6], 0.96), { color: 'sky' }); k.b.label('5', W([0.95, 2.35], 0.96)); k.b.label('5', W([5.05, 2.35], 0.96)); s.h10 = k.b.label('?', W([3, 1.9], 0.96), { size: 20 }); },
      ask: { type: 'number', q: 'Inverse kinematics by hand: both links are 5 squares, and the glass is 6 away. How far does the elbow stick out from the line to the glass?', idea: 'inverse', answer: 4, tol: 0.05, unit: 'squares', hints: ['The elbow sits over the middle of the line: 3 squares along.', 'A square corner: 3 along, 5 on the slope. Use Pythagoras.'], diagnose: v => (Math.abs(v - Math.sqrt(34)) < 0.1 ? 'The 5 is the slope, the longest side. So take 9 away from 25.' : Math.abs(v - 16) < 0.01 ? 'That is the square of it. Now take the square root.' : null), solution: '25 minus 9 is 16, and the square root of 16 is 4.', after: 'Yes, 4. To one side or the other, so again there are two ways.', then: async (k, s) => { s.h10.set('4').color('sage'); s.ghost.show(true).set(ik2(5, 5, 6, 0)[0].q); } },
      more: { title: 'What this leaves out', text: 'A real arm must also hold its hand at the right angle, stop its joints before they hit their limits, and miss the furniture. With six joints there are often more than two ways to choose from.' } },
    { head: 'What to keep', cam: above([4.3, 0], 11.4), recap: ['Angles in, one place out. Start at the hand end, and turn about the start places.', 'Place in, angles out: two answers, one, or none.', 'Split the job: the elbow sets the distance, the shoulder sets the direction.'],
      enter: (k, s) => { const q = ik2(5, 5, ...GA); s.stage({ big: q[1].q, ghost: q[0].q, glass: GA, grip: 0 }); k.b.line(ringPts([0, 0], 5), { color: 'sky', w: 0.018 }); k.b.line(ringPts(GA, 5), { color: 'sky', w: 0.018 }); for (const y of [3, -3]) k.b.dot(W([4, y], 0.98), { color: 'sage', r: 0.075, front: true }); },
      ask: { type: 'write', q: 'From memory: why can a two-link arm often hold a glass in two ways?', idea: 'inverse', model: 'The upper arm keeps the elbow on a circle around the shoulder. The forearm keeps it on a circle around the glass. Two circles often cross at two places, so the elbow has two places to be.', checks: ['I said the elbow lies on a circle around the shoulder.', 'I said it also lies on a circle around the glass.', 'I said two circles can cross at two places.'] } },
  ],
  recall: [
    { q: 'You know every joint angle of an arm. In how many places can its hand be?', idea: 'forward', options: [{ t: 'Exactly one', ok: true, why: 'Angles in, one place out.' }, { t: 'Two', why: 'Two answers turn up the other way round, when you know the place and want the angles.' }, { t: 'It depends on the arm', why: 'For links joined one after another, the angles fix every link, one after the next.' }] },
    { type: 'number', q: 'An arm lies straight to the right, with links of 6 and 2 squares. The elbow and then the shoulder each make a quarter turn left. How many squares to the left of the shoulder is the hand?', idea: 'forward', answer: 2, tol: 0.05, unit: 'squares', hints: ['Elbow first: the hand is 6 along and 2 up.', 'A quarter turn left turns "up" into "left".'], solution: 'After the elbow turn the hand is 6 along and 2 up. The shoulder turn makes that 2 left and 6 up.' },
    { q: 'You find the hand by turning the joints one at a time about their start places. Which joint goes first?', idea: 'tip-inward', options: [{ t: 'The one nearest the hand', ok: true, why: 'None of the later joints has moved yet, so all start places are still right.' }, { t: 'The one nearest the base', why: 'That carries every other joint away from its start place, so the next turn is about the wrong point.' }, { t: 'Any order works', why: 'Swap the order and the arm comes apart. Order matters.' }] },
    { q: 'An arm has links of 7 and 3 metres. A cup stands 11 metres from its shoulder. In how many ways can the arm hold the cup?', idea: 'inverse', options: [{ t: 'None', ok: true, why: 'Completely straight, the arm is 7 plus 3, so 10 metres long. The cup is out of reach.' }, { t: 'One', why: 'One way needs the arm completely straight, with the cup exactly 10 metres away. This cup is farther.' }, { t: 'Two', why: 'Two ways need the cup nearer, so that the arm can bend. Add up the links first.' }] },
    { type: 'number', q: 'Both links of an arm are 10 centimetres. The cup is 16 centimetres from the shoulder. How far does the elbow stick out from the line to the cup?', idea: 'inverse', answer: 6, tol: 0.05, unit: 'cm', hints: ['The elbow sits over the middle: 8 centimetres along.', 'Pythagoras: 100 minus 64.'], solution: '100 minus 64 is 36, so 6 centimetres, on either side.' },
  ],
};
