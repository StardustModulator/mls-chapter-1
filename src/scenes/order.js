// p. 13: rotation in space. Order matters, any mix is one turn about one line (Euler), tiny turns almost agree, and tiny steps build a finished turn.
// Axes: x to the right, y up, z towards you. "Tip" is a quarter turn back about x. "Spin" is a quarter turn to the right about y.
import { THREE, V, ease } from '../engine/stage.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { podium, mat, cyl, ball, box, group, arm6 } from '../engine/machines.js';
import { rad, deg, clamp, wrap } from '../engine/kit.js';

const X = V(1, 0, 0), Y = V(0, 1, 0), H = Math.PI / 2, ONE = new THREE.Quaternion();
const about = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
/** f = how much of the quarter turn, 0 to 1. */
const TURN = { tip: f => about(X, -H * f), spin: f => about(Y, H * f) }, NAME = { tip: 'Tip back', spin: 'Spin right' };
const mul = (...q) => q.reduce((a, b) => a.clone().multiply(b)); // mul(second, first)
const TS = mul(TURN.spin(1), TURN.tip(1)), ST = mul(TURN.tip(1), TURN.spin(1)); // tip then spin, spin then tip
const ROD = V(-1, 1, 1).normalize(), THIRD = rad(120);
const mix = (a, b, u) => a.clone().slerp(b, u);

// ---- the parcel -----------------------------------------------------------------
const INK = '#3a2815';
const print = draw => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round'; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const PRINTS = {
  glass: g => { g.lineWidth = 16; g.beginPath(); g.moveTo(166, 92); g.lineTo(346, 92); g.bezierCurveTo(350, 210, 322, 268, 256, 274); g.bezierCurveTo(190, 268, 162, 210, 166, 92); g.fill(); g.fillRect(245, 268, 22, 112); g.beginPath(); g.ellipse(256, 398, 74, 20, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 13; g.beginPath(); g.moveTo(276, 84); g.lineTo(252, 138); g.lineTo(286, 170); g.lineTo(262, 222); g.stroke(); },
  up: g => { for (const x of [170, 342]) { g.beginPath(); g.moveTo(x, 104); g.lineTo(x + 66, 200); g.lineTo(x - 66, 200); g.fill(); g.fillRect(x - 24, 192, 48, 150); } g.fillRect(96, 380, 320, 24); },
  label: g => { g.fillStyle = '#c8a26a55'; g.fillRect(214, 0, 84, 512); g.fillStyle = '#fbfbfa'; g.fillRect(74, 238, 364, 214); g.fillStyle = INK; [0, 14, 22, 40, 50, 70, 78, 96, 112, 118, 138, 150].forEach((x, i) => g.fillRect(250 + x, 346, i % 3 ? 5 : 10, 78)); g.fillRect(104, 268, 180, 16); g.fillRect(104, 298, 130, 12); g.fillRect(104, 322, 150, 12); g.fillStyle = '#e5a960'; g.fillRect(104, 356, 88, 66); },
  tape: g => { g.fillStyle = '#c8a26a55'; g.fillRect(214, 0, 84, 512); g.fillStyle = '#7f5b3466'; g.fillRect(0, 254, 512, 4); },
};
let TEX = null; const tex = () => TEX || (TEX = Object.fromEntries(Object.entries(PRINTS).map(([n, d]) => [n, print(d)])));
/** A one-unit carton, centred on its own middle. Front (towards you): the cracked glass. Right side: this way up. Top: the address label. */
function parcel(ghost) {
  const g = new THREE.Group(), t = tex(), op = ghost ? 0.85 : 1;
  const m = ghost ? new THREE.MeshBasicMaterial({ color: 0xb8c5cd, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: 0xecc99b, roughness: 0.78 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.022), m); body.castShadow = body.receiveShadow = !ghost; g.add(body);
  const face = (n, pos, rot) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), ghost ? new THREE.MeshBasicMaterial({ map: t[n], transparent: true, opacity: op, depthWrite: false, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t[n], transparent: true, roughness: 0.7, depthWrite: false })); p.position.set(...pos).multiplyScalar(0.5015); p.rotation.set(...rot); p.receiveShadow = !ghost; g.add(p); };
  face('glass', [0, 0, 1], [0, 0, 0]); face('up', [1, 0, 0], [0, H, 0]); face('label', [0, 1, 0], [-H, 0, 0]); face('tape', [0, -1, 0], [H, 0, 0]);
  if (ghost) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x58696d, transparent: true, opacity: 0.8, toneMapped: false })); g.add(e); }
  g.put = (pos, q) => { g.position.copy(V(pos)); if (q) g.quaternion.copy(q); return g; }; return g;
}
// ---- the arms --------------------------------------------------------------------
const S = 1.5, L1 = 1.05 * S, L2 = 0.9 * S, SH = 0.97 * S, CUP = 0.34, REACH = 0.16 * S + CUP;
const HOLD = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, -1, 0), V(1, 0, 0), V(0, 0, 1))); // the cup points down into the box's top
/** A six-joint arm with a suction cup. hold(pos, q) works the joint angles backwards so the cup sits on the box's top face, whichever way that face points. */
function cupArm(at) {
  const a = arm6({ s: S, tool: null }), J = a.joints[5], pipe = cyl(0.05, 0.2, mat.steel()), neck = cyl(0.11, 0.07, mat.brass()), cup = cyl(0.1, 0.12, mat.rubber(), 0.2); for (const [o, x] of [[pipe, 0.12], [neck, 0.2], [cup, CUP - 0.06]]) { o.rotation.z = -H; o.position.x = x; J.add(o); }
  a.obj.position.set(...at); let last = [0, 1.2, -1.4, 0, -0.6, 0]; const M = new THREE.Matrix4();
  const near = (v, w) => w + wrap(v - w);
  a.hold = (pos, q, off = 0) => {
    const Q = mul(q, HOLD), dir = V(1, 0, 0).applyQuaternion(Q), w = V(pos).addScaledVector(dir, -(0.5 + off + REACH)).sub(a.obj.position), r = Math.hypot(w.x, w.z), h = w.y - SH, d = clamp(Math.hypot(r, h), 0.3, L1 + L2 - 0.01), yaw = Math.atan2(-w.z, w.x);
    const e = -Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1)), sh = Math.atan2(h, r) - Math.atan2(L2 * Math.sin(e), L1 + L2 * Math.cos(e)); const R = mul(mul(about(Y, yaw), about(V(0, 0, 1), sh + e)).invert(), Q); M.makeRotationFromQuaternion(R); const m = M.elements, el = (i, j) => m[j * 4 + i];
    const b = Math.acos(clamp(el(0, 0), -1, 1)); let A = last[3], C = last[5]; if (Math.sin(b) > 0.02) { A = Math.atan2(el(2, 0), el(1, 0)); C = Math.atan2(el(0, 2), -el(0, 1)); }
    const two = [[A, b, C], [A + Math.PI, -b, C + Math.PI]].map(([p, s, t]) => [near(p, last[3]), s, near(t, last[5])]), cost = z => Math.abs(z[0] - last[3]) + Math.abs(z[1] - last[4]) + Math.abs(z[2] - last[5]), z = cost(two[0]) <= cost(two[1]) ? two[0] : two[1]; last = [near(yaw, last[0]), sh, e, ...z]; a.set(last);
  };
  return a;
}
/** A small round robot on a lead, for the walk round the pole. */
function rover() { const b = cyl(0.3, 0.17, mat.shell(), 0.28), bump = cyl(0.315, 0.07, mat.dark(), 0.315), lid = cyl(0.13, 0.05, mat.dark(), 0.12), eye = ball(0.035, mat.sand()), nose = box(0.1, 0.05, 0.16, mat.sand(), 0.02), post = cyl(0.022, 0.16, mat.brass()); b.position.y = 0.13; bump.position.y = 0.08; lid.position.y = 0.235; post.position.y = 0.32; eye.position.y = 0.41; nose.position.set(0.24, 0.225, 0); return group(b, bump, lid, eye, nose, post); }

const AT = [V(-1.75, 0, 0), V(1.75, 0, 0)], UP = 1.75, MID = V(0, 1.5, 0), ROPE = 3; // ROPE world units stand for 1 metre
const DUO = { pos: [4.9, 4.0, 9.8], look: [0, 1.3, -0.5], fov: 29 }, SOLO = { pos: [1.95, 2.95, 5.0], look: [0, 1.4, 0], fov: 30 };
/** The same view through a long lens from further off, so that two boxes side by side show the same faces. */
const far = ({ pos, look, fov, ...o }, f = 2.6) => ({ ...o, look, pos: pos.map((p, i) => look[i] + (p - look[i]) * f), fov: deg(2 * Math.atan(Math.tan(rad(fov / 2)) / f)) });
const CORNERS = [[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1], [1, 1, -1], [-1, 1, -1], [1, -1, -1]];
/** Walk round the pole: n straight steps, each square to the rope, one rope length in all. Lengths in rope lengths. */
const walk = n => { let p = [1, 0]; const P = [p]; for (let i = 0; i < n; i++) { const r = Math.hypot(...p); p = [p[0] - p[1] / r / n, p[1] + p[0] / r / n]; P.push(p); } return P; };
const STEPS = [1, 2, 4, 8, 16, 32, 64, 128];
const TUMBLE = [[X, -80], [Y, 70], [V(0, 0, 1), 130], [X, 80], [Y, -150]];

export default {
  id: 'order', act: 3, title: 'Turns in space', pages: 'p. 13', hook: 'Two turns, two orders, two different answers. Then one clean line through it all.',
  ideas: [{ id: 'order-matters', name: 'In space, the order of turns matters' }, { id: 'euler', name: 'Any mix of turns is one turn about one line' }, { id: 'tiny-steps', name: 'Tiny steps build a finished turn' }],
  cam: DUO, set: { floor: false, target: [0, 0, -0.6] },
  terms: {
    'axis': 'The straight line that a thing turns about. A wheel turns about the line through its axle.',
    'mismatch': 'How far you would have to turn one box to make it look like the other.',
    'quarter turn': 'A turn of 90 degrees. Four of them bring you back to where you began.',
  },
  setup(k) {
    const pd = podium(12); k.add(pd);
    const s = { arms: [cupArm([-3.5, 0, -1.9]), cupArm([1.75, 0, -2.5])], boxes: [parcel(), parcel()], ghosts: [parcel(true), parcel(true)], pads: AT.map(p => { const c = cyl(0.95, 0.05, mat.pale(), 0.93); c.position.copy(p).setY(0.025); c.castShadow = false; return c; }) };
    const rod = cyl(0.032, 3.1, mat.steel()), knobs = [-1, 1].map(i => { const b = ball(0.09, mat.sand()); b.position.y = i * 1.55; return b; }); s.rod = group(rod, ...knobs); s.rod.quaternion.setFromUnitVectors(Y, ROD); s.rod.position.copy(MID);
    k.add(...s.arms.map(a => a.obj), ...s.boxes, ...s.ghosts, ...s.pads, s.rod);
    /** Name what is on the set. Each beat starts here, so jumping about is safe. */
    s.stage = (o = {}) => { s.arms.forEach(a => { a.obj.visible = !!o.arms; }); s.pads.forEach(p => { p.visible = !!o.pads; }); s.rod.visible = !!o.rod; ['boxes', 'ghosts'].forEach(n => s[n].forEach((b, i) => { const v = o[n]?.[i]; b.visible = !!v; b.scale.setScalar(1); if (v) b.put(...v); })); };
    s.carry = (i, y, q) => { const p = V(AT[i].x, y, 0); s.boxes[i].put(p, q); s.arms[i].hold(p, q); };
    const LOW = 0.55; s.low = LOW;
    s.lift = (kk, i, dur = 0.9) => kk.tween(dur, u => s.carry(i, LOW + (UP - LOW) * u, ONE));
    /** Two quarter turns in the air, then down onto the pad. */
    s.show2 = async (kk, i, order) => { let q = ONE; for (const t of order) { const l = kk.label(NAME[t], [AT[i].x, 3.35, 0], { color: 'sand' }), q0 = q; k.sfx('servo'); await kk.tween(1.5, u => s.carry(i, UP, mul(TURN[t](u), q0))); q = mul(TURN[t](1), q0); await kk.wait(0.45); l.remove(); } await kk.tween(0.8, u => s.carry(i, UP - (UP - LOW) * u, q)); k.sfx('thud', 0.5); };
    s.stage(); return s;
  },
  beats: [
    { film: true, head: 'Same box, same two turns', say: 'The left arm tips its box back, then spins it to the right. The right arm will make the same turns, but spin first.',
      simple: 'Put a book on the table. Tip it onto its back, then spin it. Pick it up, start again, and spin it before you tip it.',
      enter: async (k, s) => {
        s.stage({ arms: true, pads: true, boxes: [[[0, 0, 0]], [[0, 0, 0]]] }); [0, 1].forEach(i => { s.carry(i, s.low, ONE); s.arms[i].hold(s.boxes[i].position, ONE, 0.9); });
        k.cam({ pos: [6.6, 0.95, 5.4], look: [0.7, 0.95, -0.2], fov: 34, dur: 0 }); k.cam({ pos: [5.3, 4.1, 10.7], look: [0, 1.08, -0.5], fov: 29, dur: 4.6 }); await k.b.wait(0.7);
        await k.b.tween(0.9, u => [0, 1].forEach(i => s.arms[i].hold(s.boxes[i].position, ONE, 0.9 * (1 - u)))); k.sfx('click'); await k.b.wait(0.2); k.sfx('servo'); await k.b.tween(1.1, u => [0, 1].forEach(i => s.carry(i, s.low + (UP - s.low) * u, ONE))); await k.b.wait(0.3);
        await s.show2(k.b, 0, ['tip', 'spin']); k.b.label('Tip, then spin', [AT[0].x, 0.02, 1.5]); } },
    { head: 'Now the right arm spins first', say: 'Follow the picture of the glass. Both boxes began with it at the front, and on the left box it now faces the ceiling.', cam: { ...DUO, dur: 1.2 },
      simple: 'With numbers, 2 plus 3 equals 3 plus 2. Order does not matter there. Do you expect the same for turns?',
      enter: (k, s) => { s.stage({ arms: true, pads: true, boxes: [[[0, 0, 0]], [[0, 0, 0]]] }); s.carry(0, s.low, TS); s.carry(1, UP, ONE); k.b.label('Tip, then spin', [AT[0].x, 0.02, 1.5]); k.b.label('Spin, then tip', [AT[1].x, 0.02, 1.5]); s.guess = null; },
      ask: { q: 'The right arm spins, then tips. Where will its glass picture end up?', predict: true, key: 'guess', fixed: true, after: 'Guess saved. Watch the right arm.', options: [{ t: 'On top, like the left box' }, { t: 'On the right side', ok: true }, { t: 'At the front, where it began' }],
        then: async (k, s, r) => { await s.show2(k.b, 1, ['spin', 'tip']); k.sfx('reveal', 0.6); const L = k.b.label('Glass faces up', () => [AT[0].x, 1.45, 0], { color: 'sand' }), M = k.b.label('Glass faces right', () => [AT[1].x + 0.9, 1.45, 0], { color: 'sand' }); k.b.say(`${r.ok ? 'As you guessed, it is on the right side.' : 'It ends on the right side.'} Same box, same two turns. Only the order has changed.`, { tone: 'good' }); } } },
    { head: 'Try it with your own hands', say: 'Pull a ring along its arrow, and the box makes a [[quarter turn]] that way. After two turns it goes back to the start.', cam: far({ pos: [4.0, 3.2, 7.4], look: [0, 1.4, 0], fov: 31, dur: 1.8 }),
      simple: 'One ring tips the box back, like leaning back in a chair. The other spins it, like a plate on a turntable.',
      enter: (k, s) => {
        const home = V(0, 1.35, 0), side = [V(-2.2, 1.35, 0), V(2.2, 1.35, 0)]; s.stage({ boxes: [[home, ONE]], ghosts: [[side[0], TS], [side[1], ST]] }); s.hit = [0, 0]; s.seq = []; s.busy = false; s.q = ONE.clone();
        const tags = side.map((p, i) => k.b.label(i ? 'Copy: glass right' : 'Copy: glass up', [p.x, 2.3, 0])), ro = k.b.readout({ label: 'Your turns', value: 'none yet', color: 'sand' }), R = { tip: 1.12, spin: 1.12 }, A0 = { tip: 0.62, spin: -0.3 }, B = s.boxes[0];
        const pt = (t, a) => { const w = A0[t] + a; return t === 'tip' ? V(home.x, home.y + R.tip * Math.sin(w), R.tip * Math.cos(w)) : V(home.x + R.spin * Math.sin(w), home.y - 0.1, R.spin * Math.cos(w)); }, th = { tip: 0, spin: 0 }, D = {};
        for (const t of ['tip', 'spin']) {
          k.b.line(Array.from({ length: 33 }, (_, i) => pt(t, i / 32 * 1.5)), { color: 'stone', w: 0.014 }); const end = pt(t, 1.62), pre = pt(t, 1.42); k.b.arrow(pre, end, { color: 'stone', w: 0.014, head: 0.17 }); k.b.label(NAME[t], t === 'tip' ? [0, 2.82, 0.1] : [0.1, 0.5, 1.1], { color: 'sand' });
          const start = () => { s.q0 = s.q.clone(); }; D[t] = k.b.drag(() => pt(t, th[t]), { plane: 'screen', r: 0.13, px: 42, start, on: p => { if (s.busy) return; const m = k.stage.project(p); let best = 0, bd = 1e9; for (let i = 0; i <= 60; i++) { const a = i / 60 * H, z = k.stage.project(pt(t, a)), e = Math.hypot(z.x - m.x, z.y - m.y); if (e < bd) { bd = e; best = a; } } th[t] = best; B.quaternion.copy(mul(TURN[t](best / H), s.q0)); }, end: () => { if (!s.busy) s.finish(t); } });
        }
        let note = null; const tell = x => { note?.remove(); note = x ? k.b.say(x) : null; };
        s.finish = async t => { const a = th[t]; if (a < 0.4) { s.busy = true; await k.b.tween(0.25, u => { th[t] = a * (1 - u); B.quaternion.copy(mul(TURN[t](th[t] / H), s.q0)); }); s.busy = false; return; }
          s.busy = true; for (const n in D) D[n].enable(false); await k.b.tween(0.35 + 0.5 * (1 - a / H), u => { th[t] = a + (H - a) * u; B.quaternion.copy(mul(TURN[t](th[t] / H), s.q0)); }); k.sfx('clank', 0.7); s.q = mul(TURN[t](1), s.q0); s.seq.push(t); ro.set(s.seq.join(', then ')); await k.b.tween(0.25, u => { th[t] = H * (1 - u); });
          if (s.seq.length === 2) { const i = s.q.angleTo(TS) < 0.02 ? 0 : s.q.angleTo(ST) < 0.02 ? 1 : -1; if (i < 0) tell('Two turns the same way leave the glass at the back. Use each ring once.'); else if (s.hit[i]) tell('You have that one already. Swap the order for the other box.'); else tell(s.hit[1 - i] ? '' : 'That is one. Now use the same two rings in the other order.'); if (i >= 0) { s.hit[i] = 1; k.sfx('good'); tags[i].set(s.seq[0] === 'tip' ? 'Tip, then spin' : 'Spin, then tip').color('sage'); } else k.sfx('wrong', 0.5); await k.b.wait(1.1); if (!s.hit.every(Boolean)) { const q = s.q.clone(); await k.b.tween(0.7, u => B.quaternion.copy(mix(q, ONE, u))); s.q = ONE.clone(); s.seq = []; ro.set('none yet'); } else return; }
          s.busy = false; for (const n in D) D[n].enable(true); };
        s.auto = async t => { if (s.busy || s.hit.every(Boolean)) return; s.q0 = s.q.clone(); await k.b.tween(0.5, u => { th[t] = 0.9 * u; B.quaternion.copy(mul(TURN[t](th[t] / H), s.q0)); }); await s.finish(t); };
      },
      goal: { text: 'Make your box match the left pale box. Then match the right one.', idea: 'order-matters', done: s => s.hit.every(Boolean), hold: 30, hints: ['Each pale box needs one tip and one spin.', 'For the left box, tip first. For the right box, spin first.'],
        solve: async (k, s) => { for (const o of [['tip', 'spin'], ['spin', 'tip']]) { while (s.busy && !s.hit.every(Boolean)) await k.b.wait(0.1); for (const t of o) await s.auto(t); } }, after: 'Tip then spin makes one. Spin then tip makes the other. In space, the order of turns matters.' } },
    { head: 'Does any corner come home?', say: 'Take tip, then spin. Most corners end up in a new place, but perhaps not all of them.', cam: { ...SOLO, dur: 1.8 },
      simple: 'Think of a ride at a fair. You fly about, and at the end you may be back at the very spot where you began. Which corner is that lucky?',
      enter: (k, s) => {
        s.stage({ boxes: [[MID, ONE]] }); s.home = false; s.busy = false; const B = s.boxes[0], P = c => V(...c).multiplyScalar(0.5), trail = k.b.line([], { color: 'sand', w: 0.026, front: true }), mark = k.b.dot([0, 0, 0], { r: 0.075, color: 'sand', front: true }), was = k.b.dot([0, 0, 0], { r: 0.06, color: 'bone', front: true }); mark.visible = was.visible = false; const tried = k.b.label('', [0, 0, 0]); tried.show(false);
        const D = []; s.ride = async i => { if (s.busy || s.home) return; s.busy = true; D.forEach(d => d.enable(false)); const c = P(CORNERS[i]), pts = [], pose = u => (u < 1 ? TURN.tip(ease.io(u)) : mul(TURN.spin(ease.io(u - 1)), TURN.tip(1))), at = u => c.clone().applyQuaternion(pose(u)).add(MID); tried.show(false); trail.color('sand'); mark.color('sand'); was.position.copy(at(0)); was.visible = mark.visible = true;
          await k.b.tween(2.6, u => { const w = 2 * u; B.quaternion.copy(pose(w)); mark.position.copy(at(w)); pts.push(at(w)); trail.set(pts); }, 'linear'); const ok = at(2).distanceTo(at(0)) < 0.01; tried.at = at(2).clone().add(MID.clone().sub(at(2)).multiplyScalar(-0.42)); tried.set(ok ? 'Home again' : 'Not home').color(ok ? 'sage' : 'clay').show(true); trail.color(ok ? 'sage' : 'clay'); mark.color(ok ? 'sage' : 'clay'); if (ok) { k.sfx('good'); s.home = true; return; } k.sfx('wrong', 0.4); await k.b.wait(1); await k.b.tween(0.6, u => B.quaternion.copy(mix(TS, ONE, u))); tried.show(false); trail.set([]); was.visible = mark.visible = false; s.busy = false; D.forEach(d => d.enable(true)); };
        CORNERS.forEach((c, i) => { const p = P(c).add(MID); D.push(k.b.drag(() => p, { plane: 'screen', r: 0.085, px: 30, end: () => s.ride(i) })); });
      },
      goal: { text: 'Tap a corner to send it through both turns. Find one that comes back to its own starting place.', idea: 'euler', done: s => s.home, hold: 20, hints: ['A dark dot marks where the corner set off. Watch whether it returns there.', 'Try the corner at the top left of the glass mark.'], solve: (k, s) => s.ride(0), after: 'It travelled, yet it ended where it began. In one single turn, only the points on the turning line stay put. So let us push a rod through this corner.' } },
    { head: 'One rod, one turn', say: 'The rod goes in at that corner and out at the opposite one. Now the box can only turn about the rod.', cam: far({ pos: [1.9, 3.3, 6.9], look: [-0.62, 1.45, 0], fov: 31, dur: 1.4 }),
      simple: 'It is like a marshmallow on a stick. Roll the stick and see whether the box can reach the same finish.',
      enter: async (k, s) => {
        s.stage({ boxes: [[MID, ONE]], ghosts: [[MID.clone().add(V(-2.35, 0, 0)), TS]], rod: true }); const B = s.boxes[0]; s.won = false; s.a = 0; k.b.label('Tip, then spin', [-2.35, 0.6, 0]); const u = V(1, 1, 0).normalize(), v = ROD.clone().cross(u), c = MID.clone().addScaledVector(ROD, 0.62), R = 1.02, pt = a => c.clone().addScaledVector(u, R * Math.cos(a - 0.5)).addScaledVector(v, R * Math.sin(a - 0.5));
        k.b.line(Array.from({ length: 73 }, (_, i) => pt(i / 72 * 6.2832)), { color: 'stone', w: 0.013 }); s.turnTo = a => { s.a = a; B.quaternion.copy(about(ROD, a)); };
        let note = null; s.drop = async () => { const off = wrap(s.a - THIRD); if (Math.abs(off) >= 0.3) { if (Math.abs(wrap(s.a)) > 0.3) note ||= k.b.say('Not yet. Keep turning until the glass mark faces the ceiling, as on the pale box.'); return; } note?.remove(); d.enable(false); const a = s.a; await k.b.tween(0.3, w => s.turnTo(a - off * w)); k.sfx('clank'); s.won = true; };
        const d = k.b.drag(() => pt(s.a), { plane: 'screen', r: 0.13, px: 44, on: p => { const m = k.stage.project(p); let best = s.a, bd = 1e9; for (let i = -40; i <= 40; i++) { const a = s.a + i / 40 * 1.1, z = k.stage.project(pt(a)), e = Math.hypot(z.x - m.x, z.y - m.y) + Math.abs(i) * 0.05; if (e < bd) { bd = e; best = a; } } if (!s.won) s.turnTo(best); }, end: s.drop });
        await k.b.tween(0.9, w => s.rod.position.copy(MID).addScaledVector(ROD, 2.4 * (1 - w)), 'out'); k.sfx('click');
      },
      goal: { text: 'Pull the ring round the rod until your box looks like the pale one.', idea: 'euler', done: s => s.won, hold: 14, hints: ['The glass mark must end up facing the ceiling.', 'Go about a third of the way round.'], solve: async (k, s) => { await k.b.tween(1.4, u => s.turnTo(THIRD * u * 0.97)); await s.drop(); }, after: 'One turn about one line does the work of both. Spin then tip has its own line, through a different corner.' },
      ask: { type: 'number', q: 'Make this same turn three times and the box is back at its start. How many degrees is one of these turns?', idea: 'euler', answer: 120, tol: 0.5, unit: 'degrees', hints: ['Three equal turns make one full circle.', 'A full circle is 360 degrees. Share it out by three.'], diagnose: v => (Math.abs(v - 90) < 0.5 ? 'With 90 degrees it takes four turns to get back. Here it takes three.' : Math.abs(v - 360) < 0.5 ? 'That is the whole trip, all three turns together. How big is one of them?' : Math.abs(v - 180) < 0.5 ? 'Tip and spin are 90 each, but they turn about different lines, so you cannot add them. Use the three equal turns.' : null), solution: '360 shared by 3 is 120 degrees.', after: '360 shared by 3 is 120 degrees. Watch the other two bring it home.',
        then: async (k, s) => { for (let i = 1; i <= 2; i++) { await k.b.wait(0.3); await k.b.tween(1.2, u => s.turnTo(THIRD * (i + u))); k.sfx('click'); } } } },
    { head: 'It works for any tumble', say: 'The left box takes five turns, one after another. Then a single turn about one rod brings the right box to the same finish.', simple: 'Roll a ball about in your hands for as long as you like. One clean twist about the right line would have left it the same way round.', cam: far({ pos: [2.9, 3.1, 7.4], look: [0, 1.4, 0], fov: 31, dur: 2.4 }),
      enter: async (k, s) => {
        const L = V(-1.55, 1.5, 0), R = V(1.55, 1.5, 0); s.stage({ boxes: [[L, ONE], [R, ONE]] }); let q = ONE; const qs = TUMBLE.map(([ax, a]) => { const p = q; q = mul(about(ax, rad(a)), p); return [ax, rad(a), p]; }), F = q.w < 0 ? new THREE.Quaternion(-q.x, -q.y, -q.z, -q.w) : q, ang = 2 * Math.acos(clamp(F.w, -1, 1)), axis = V(F.x, F.y, F.z).normalize(); const tag = k.b.label('Turn 1', [L.x, 0.32, 0]), one = k.b.label('Waiting', [R.x, 0.32, 0], { color: 'stone' }); await k.b.wait(0.9);
        for (const [i, [ax, a, p]] of qs.entries()) { tag.set('Turn ' + (i + 1)); k.sfx('servo'); await k.b.tween(0.85, u => s.boxes[0].quaternion.copy(mul(about(ax, a * u), p))); await k.b.wait(0.12); } tag.set('Five turns');
        s.rod.quaternion.setFromUnitVectors(Y, axis); s.rod.visible = true; await k.b.tween(0.8, u => s.rod.position.copy(R).addScaledVector(axis, 2.6 * (1 - u)), 'out'); one.set('One turn').color('sand'); await k.b.tween(2.4, u => s.boxes[1].quaternion.copy(about(axis, ang * u))); k.sfx('good'); }, exit: (k, s) => { s.rod.quaternion.setFromUnitVectors(Y, ROD); s.rod.position.copy(MID); },
      name: { term: 'Euler\'s theorem', means: 'A theorem is a rule that has been proved. This one says: turn a thing about its middle as often as you like, and one single turn about one line would give the same finish. That line is the [[axis]].', page: 13, book: 'It is named after the mathematician Leonhard Euler. Chapter 2 of the book does it properly.' },
      more: { title: 'What this leaves out', text: 'The one turn gives the same finish, not the same journey. We found the line with a lucky corner. For most tumbles the line misses every corner, but it is always there. This lesson does not prove that, or show how to work out the line.' } },
    { head: 'What if the turns are tiny?', say: 'The left box tips first and the right box spins first. The [[mismatch]] says how far you must turn one box to make it match the other.', cam: far({ pos: [2.9, 3.0, 6.6], look: [0, 1.3, 0], fov: 31, dur: 1.4 }),
      simple: 'Two big turns in the wrong order leave a mess. Two tiny nudges in the wrong order leave almost no trace.',
      enter: (k, s) => {
        const L = V(-1.3, 1.5, 0), R = V(1.3, 1.5, 0); s.stage({ boxes: [[L, TS], [R, ST]] }); s.size = 90; k.b.label('Tip, then spin', [L.x, 0.45, 0.3]); k.b.label('Spin, then tip', [R.x, 0.45, 0.3]); const ro = k.b.readout({ label: 'Mismatch', color: 'clay' }); s.sl = k.b.slider({ label: 'Size of each turn', min: 5, max: 90, step: 5, value: 90, fmt: v => v.toFixed(0) + '°', on: v => { s.size = v; } });
        let w = 90; k.b.tick(dt => { w += (s.size - w) * Math.min(1, dt * 9); if (Math.abs(s.size - w) < 0.05) w = s.size; const f = w / 90, a = mul(TURN.spin(f), TURN.tip(f)), b = mul(TURN.tip(f), TURN.spin(f)); s.boxes[0].quaternion.copy(a); s.boxes[1].quaternion.copy(b); s.m = deg(a.angleTo(b)); ro.set(s.m.toFixed(1) + '°'); ro.color(s.m < 1 ? 'sage' : 'clay'); });
      },
      goal: { text: 'Shrink the turns until the mismatch is less than 1 degree.', idea: 'order-matters', done: s => s.m < 1 && s.size <= 5, hold: 20, hints: ['Slide the size of each turn to the left. Stop at 20 and at 10, and read the mismatch each time.'], solve: async (k, s) => { const a = s.size; await k.b.tween(1.6, u => s.sl.set(Math.round((a + (5 - a) * u) / 5) * 5)); await k.b.wait(2.5); }, after: 'Now the boxes look the same. With big turns the order matters, and with tiny turns it hardly does.' },
      ask: { q: 'At 20 degrees the mismatch is 6.9. At 10 degrees it is 1.7. When you halve the turns, what happens to the mismatch?', idea: 'order-matters', options: [{ t: 'It drops to about a quarter', ok: true, why: 'A quarter of 6.9 is about 1.7. The mismatch fades much faster than the turns do.' }, { t: 'It halves', why: 'Half of 6.9 would be about 3.5. The number you read is much smaller.' }, { t: 'It stays the same', why: 'Slide between 20 and 10 and read it again. It falls a lot.' }] } },
    { head: 'Can straight steps make a circle?', say: 'A stretchy rope, 1 metre long, ties the robot to a pole. It walks 1 metre in straight steps, and starts each step sideways to the rope.', cam: { pos: [1.75, 6.9, 4.0], look: [1.3, 0, -1.25], fov: 30, dur: 2.2 },
      simple: 'Sideways means not towards the pole and not away from it. After each step, look at the rope again and turn to face sideways once more.',
      enter: (k, s) => {
        s.stage(); const O = V(-0.2, 0, 0), W = (p, h = 0.02) => [O.x + p[0] * ROPE, h, O.z - p[1] * ROPE], pole = k.b.add(group(cyl(0.09, 1.3, mat.dark(), 0.08), cyl(0.34, 0.07, mat.dark(), 0.31), ball(0.1, mat.brass()))); pole.children[0].position.y = 0.65; pole.children[1].position.y = 0.035; pole.children[2].position.y = 1.34; pole.position.copy(O); const bot = k.b.add(rover()), rope = k.b.line([], { color: 'bone', w: 0.018 }), path = k.b.line([], { color: 'sand', w: 0.036 }), miss = k.b.line([], { color: 'clay', w: 0.034 });
        k.b.line(k.b.arcPts([O.x, 0.012, O.z], ROPE, -0.3, 1.95, 'xz', 160), { color: 'sky', w: 0.016, dash: 0.12 }); const len = k.b.label('Rope', () => { const p = s.now || [1, 0]; return [O.x + p[0] * ROPE * 0.5, 0.5, O.z - p[1] * ROPE * 0.5]; }); k.b.label('True circle', W([-0.1, 1.07], 0.05), { color: 'sky' });
        const ro = k.b.readout({ label: 'Ends too far out by', color: 'clay' }); s.n = 1; s.go = 0; s.end = 9; s.sl = k.b.slider({ label: 'Number of steps', min: 0, max: 7, step: 1, value: 0, fmt: v => String(STEPS[v]), on: v => { s.n = STEPS[v]; s.go = 0; } });
        k.b.tick(dt => { s.go = clamp(s.go + dt / 1.8, 0, 1); const P = walk(s.n), f = s.go * s.n, i = Math.min(s.n - 1, Math.floor(f)), r = f - i, a = P[i], b = P[i + 1], p = s.now = [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r], R = Math.hypot(...p); len.set('Rope ' + R.toFixed(2) + ' m'); bot.position.set(...W(p, 0)); bot.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]); rope.set([[O.x, 0.42, O.z], W(p, 0.41)]); path.set([...P.slice(0, i + 1), p].map(q => W(q, 0.03))); miss.set(R > 1.002 ? [W([p[0] / R, p[1] / R], 0.045), W(p, 0.045)] : []); s.end = s.go >= 1 ? (R - 1) * 100 : 99; ro.set(((R - 1) * 100).toFixed(1) + ' cm'); ro.color(s.end < 1 ? 'sage' : 'clay'); });
      },
      goal: { text: 'Choose enough steps to finish less than 1 centimetre outside the circle.', idea: 'tiny-steps', done: s => s.end < 1, hold: 20, hints: ['One big step leaves the circle at once. Try more steps, each one shorter.', 'Each notch doubles the number of steps. Watch the miss halve.'], solve: async (k, s) => { for (const v of [1, 2, 3, 4, 5, 6]) { s.sl.set(v); await k.b.wait(v < 6 ? 0.5 : 6); } }, after: 'Twice the steps, about half the miss. With endless tiny steps you would stay on the circle and make a perfect turn.' },
      more: { title: 'The numbers', text: 'By Pythagoras, each of $n$ steps stretches the rope by a factor of $\\sqrt{1 + 1/n^2}$. After 10 steps you end 5.1 cm out, after 100 steps 0.5 cm, after 1000 steps 0.05 cm. In the end you have walked 1 radius along the rim, and that is exactly 1 radian.' } },
    { head: 'The same trick turns the box', say: 'One corner walks round the rod in 3 steps, then in 8. With endless tiny steps it lands in the right place, and the box has made its turn.', simple: 'Think of a kitchen timer. You choose how far to turn the dial, it moves by tiny clicks, and it ends exactly where you asked.', cam: { pos: [2.5, 3.2, 5.9], look: [0, 1.45, 0], fov: 31, dur: 2.4 },
      enter: async (k, s) => {
        s.stage({ boxes: [[MID, ONE]], rod: true }); const c0 = V(0.5, 0.5, 0.5), ln = k.b.line([], { color: 'sand', w: 0.03, front: true }), tag = k.b.label('', [0.75, 3.0, 0.2], { color: 'sand' }), dot = k.b.dot(c0.clone().add(MID), { r: 0.07, front: true }); const steps = n => { let p = c0.clone(); const P = [p.clone()]; for (let i = 0; i < n; i++) { p.addScaledVector(ROD.clone().cross(p), THIRD / n); P.push(p.clone()); } return P.map(q => q.add(MID)); }; const old = {}; await k.b.wait(1);
        for (const n of [3, 8, 200]) { const P = steps(n); tag.set(n === 200 ? 'Endless tiny steps' : n + ' steps'); await k.b.tween(n === 200 ? 2.6 : 1.3, u => { const f = u * n, i = Math.min(n - 1, Math.floor(f)), p = P[i].clone().lerp(P[i + 1], f - i); ln.set([...P.slice(0, i + 1), p]); dot.position.copy(p); if (n < 200) (old[n] ||= k.b.line([], { color: 'stone', w: 0.016, front: true })).set([...P.slice(0, i + 1), p]); if (n === 200) s.boxes[0].quaternion.copy(about(ROD, THIRD * u)); }, 'linear'); k.sfx(n === 200 ? 'good' : 'tick'); await k.b.wait(0.6); } },
      name: { term: 'The exponential map', means: 'You give it a line, and how far to turn. It takes endless tiny sideways steps round that line, always by the same rule, and gives you the finished turn.', page: 13, book: 'Chapter 2 does this properly. It suits robots, because a turning joint always turns about one line.' },
      more: { title: 'Where the name comes from', text: 'Money in a bank can grow each moment by a tiny share of itself. The more you have, the bigger the step. That is called exponential growth. Here too, the place of the corner sets its next tiny step. But the step goes sideways, so the corner turns and does not grow.' } },
    { head: 'What to keep', cam: far({ pos: [3.5, 3.0, 7.6], look: [0, 0.5, 0], fov: 30, dur: 2.4 }), enter: (k, s) => { s.stage({ pads: true, boxes: [[V(AT[0].x, s.low, 0), TS], [V(AT[1].x, s.low, 0), ST]] }); k.b.label('Tip, then spin', [AT[0].x, 0.02, 1.5]); k.b.label('Spin, then tip', [AT[1].x, 0.02, 1.5]); },
      recap: ['In space, change the order of big turns and you change the result.', 'Any mix of turns equals one turn about one line.', 'Endless tiny steps, all by one rule, build a finished turn.'],
      ask: { type: 'write', q: 'Your friend turns a box twice, then tries again in the other order. What changes, and what is true both times?', idea: 'euler', model: 'With big turns, swapping the order leaves the box facing another way. But in either order, the finish could be reached with one single turn about one line. If the turns are tiny, the order hardly matters.', checks: ['Swapping the order of big turns changes the result.', 'Either way, one turn about one line gives the same finish.', 'Tiny turns hardly care about order.'] } },
  ],
  recall: [
    { q: 'You give a mug a big tilt and then a big spin. A friend uses the same two turns the other way round. What should you expect?', idea: 'order-matters', options: [{ t: 'The mugs end up facing different ways', ok: true, why: 'Big turns about different lines depend on their order.' }, { t: 'The mugs end up the same', why: 'That works for adding numbers, or for sliding things. Turns about different lines are not like that.' }, { t: 'One mug has moved further away', why: 'Turning on the spot changes the way it faces, not the place where it is.' }] },
    { type: 'number', q: 'With two turns of 8 degrees each, swapping the order gives a mismatch of about 1.1 degrees. You halve both turns to 4 degrees. About how big is the mismatch now, in degrees?', idea: 'order-matters', answer: 0.28, tol: 0.05, unit: 'degrees', hints: ['Halving the turns does more than halve the mismatch.', 'The mismatch drops to about a quarter.'], diagnose: v => (Math.abs(v - 0.55) < 0.06 ? 'That is half. The mismatch falls faster than the turns do.' : null), solution: 'A quarter of 1.1 is about 0.28 degrees.' },
    { type: 'write', q: 'A ball has been rolled about on the spot in twenty different ways. What does Euler\'s theorem promise about it?', idea: 'euler', model: 'However many turns were made, one single turn about one line through its middle would take it from how it was at the start to how it is now.', checks: ['One single turn is enough.', 'The turn is about one line through the middle.', 'It matches the start and the finish, not the journey.'] },
    { q: 'You walk round a tree, holding a stretchy rope tied to it. Every step goes sideways to the rope. How do you stay closest to a true circle?', idea: 'tiny-steps', options: [{ t: 'Take many tiny steps', ok: true, why: 'Each straight step drifts outward a little. Tiny steps leave almost nothing to drift.' }, { t: 'Take a few long steps', why: 'A long straight step leaves the circle at once, and the rope has to stretch.' }, { t: 'Step size makes no difference', why: 'One long step ends far outside. A hundred tiny ones end almost on the circle.' }] },
  ],
};
