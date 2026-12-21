// Sond: geometriska/kinematiska kontroller i Node, utan rendering (node verktyg/sond.js).
// Skriver ut geometrimått för alla recept och tecknare. Läser bara repot.
const path = require('path');
const REPO = path.join(__dirname, '..');
const T = require(REPO + '/motor/engine.js');
const U = require(REPO + '/motor/utseende.js');
const R = require(REPO + '/data/tecken.json');
const { V } = T;
const deg = (r) => r * 180 / Math.PI;
const ang = (a, b) => deg(Math.acos(Math.max(-1, Math.min(1, V.dot(V.norm(a), V.norm(b))))));

// Alla punkter på handen (leder) i världen, via render-vägen (armbage klämmer handleden).
function hand(pose, sida, FIG) {
  const Sx = FIG.axel[sida > 0 ? 'H' : 'V'];
  const { E, W } = T.armbage(Sx, pose.W, sida, pose.phi, FIG);
  const g = T.handGeom(W, pose.d, pose.n, sida, pose.form, FIG);
  const pts = [W, g.mitt, ...g.fingrar.flatMap((f) => f.pts), ...g.tumme.pts];
  return { Sx, E, W, g, pts, klamd: V.len(V.sub(W, pose.W)) };
}
// Kamera som i render3d.visaPoser: fov 21, D 3,3, zoom 1,22, sikte [0,0.115,0].
function iBild(p, s, vy) {
  const sikte = [0, 0.115 * s, 0], v = vy * Math.PI / 180, D = 3.3;
  const cam = [sikte[0] + Math.sin(v) * D, sikte[1] + 0.03, sikte[2] + Math.cos(v) * D];
  const f = V.norm(V.sub(sikte, cam)), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f);
  const q = V.sub(V.mul(p, s), cam), z = V.dot(q, f);
  const k = 1 / Math.tan((21 / 2) * Math.PI / 180) * 1.22;
  return [V.dot(q, r) / z * k, V.dot(q, u) / z * k];
}
// Nyckel-index för kontaktsteg (byggHand lägger ut nycklar i denna ordning).
function kontaktNycklar(r) {
  const ut = []; let i = 0;
  if (r.start && r.start.kontakt) ut.push({ i: 0, s: r.start });
  const gå = (steg) => {
    for (const s of steg) {
      const n = { 'håll': 1, 'för': s.bage ? 2 : 1, kontakt: 1, 'slå': 1, vrid: 1, form: 1, cirkel: 10 * (s.varv || 1), sicksack: s.antal || 4, spiral: Math.round(10 * (s.varv || 1)), 'båge': 6 }[s.typ];
      if (s.typ === 'upprepa') { for (let k = 0; k < (s.n || 2); k++) gå(s.steg); continue; }
      i += n; if (s.typ === 'kontakt') ut.push({ i, s });
    }
  };
  gå(r.steg || []);
  return ut;
}
function mal(s, tl) {
  const namn = s.kontakt || s.mot;
  if (namn === 'andra') { const p = T.poseVid(tl.V, tl.slagStart); const h = hand(p, -1, tl.figur); const m0 = h.g.delar[s.andraDel || 'rygg']; return s.flytt ? V.add(m0, s.flytt) : m0; }
  let m = tl.figur.lage[namn]; if (s.flytt) m = V.add(m, s.flytt);
  if (s.lyft) m = V.mad(m, T.hall(s.lyftHall || 'fram'), s.lyft);
  return m;
}

const rad = [];
for (const u of U.FORVAL) {
  const L = U.los(u), FIG = L.figur, LAGE = FIG.lage;
  const huvudR = FIG.huvudR.map((x) => x * FIG.huvudSkala);
  for (const [id, r] of Object.entries(R)) {
    const tl = T.kompilera(r, { figur: FIG });
    const res = { tecknare: u.namn, id, rackMarg: 1e9, klamd: 0, handledMax: 0, armbageMin: 180, vMax: 0, vHopp: 0, huvudIn: 0, balIn: 0, handHand: 1e9, utanforBild: 0, bakomKropp: 0, kontaktFel: [] };
    const arm = FIG.overarm + FIG.underarm;
    const dt = 1 / 240; let prev = null, prevV = null;
    for (let t = 0; t <= tl.total; t += dt) {
      const H = T.poseVid(tl.H, t), Vp = T.poseVid(tl.V, t);
      const hh = hand(H, 1, FIG), hv = hand(Vp, -1, FIG);
      const iSlag = t >= tl.slagStart - 0.05 && t <= tl.slagSlut + 0.05;
      const aktiva = (r.hander === 'båda' || r.V) ? [[hh, H], [hv, Vp]] : [[hh, H]];
      for (const [h, pose] of aktiva) {
        if (!iSlag) continue;
        res.rackMarg = Math.min(res.rackMarg, arm - V.len(V.sub(pose.W, h.Sx)));
        res.klamd = Math.max(res.klamd, h.klamd);
        res.handledMax = Math.max(res.handledMax, ang(V.sub(h.W, h.E), pose.d));
        res.armbageMin = Math.min(res.armbageMin, ang(V.sub(h.Sx, h.E), V.sub(h.W, h.E)));
        for (const p of h.pts) {
          const q = V.sub(p, FIG.huvud);
          const e = Math.hypot(q[0] / huvudR[0], q[1] / huvudR[1], q[2] / huvudR[2]);
          if (e < 1) res.huvudIn = Math.max(res.huvudIn, (1 - e) * huvudR[2]);
          // bål ungefärligt: låda x ±balBredd*0.8, y -0.39..0.2, z bakom bröstets yta
          if (Math.abs(p[0]) < FIG.balBredd * 0.8 && p[1] > -0.39 && p[1] < 0.2 && p[2] < LAGE['bröst'][2] - 0.005 && p[2] > -0.14)
            res.balIn = Math.max(res.balIn, LAGE['bröst'][2] - p[2]);
          if (iSlag) {
            for (const vy of [0, 90]) { const [x, y] = iBild(p, L.skala, vy); if (Math.abs(x) > 1 || Math.abs(y) > 1) res.utanforBild++; }
          }
        }
      }
      if (r.hander === 'båda' || r.V) for (const a of hh.pts) for (const b of hv.pts) res.handHand = Math.min(res.handHand, V.len(V.sub(a, b)));
      const tip = hh.g.delar.pektopp;
      if (prev) { const v = V.len(V.sub(tip, prev)) / dt; if (iSlag) res.vMax = Math.max(res.vMax, v); else res.vIn = Math.max(res.vIn || 0, v); if (prevV != null) res.vHopp = Math.max(res.vHopp, Math.abs(v - prevV)); prevV = v; }
      prev = tip;
    }
    // Kontakt verkligen uppnådd: handdelen ska ligga på målet vid kontaktnyckeln.
    for (const k of kontaktNycklar(r)) {
      const key = tl.H[2 + k.i];
      const h = hand(key, 1, FIG), del = k.s.del || 'toppar';
      const avst = V.len(V.sub(h.g.delar[del], mal(k.s, tl)));
      res.kontaktFel.push(+(avst * 1000).toFixed(1));
    }
    rad.push(res);
  }
}
const STANDARD = T.skapaFigur();   // figuren med standardmåtten, för jämförelsen tecken emellan
const sam = {};
for (const r of rad) {
  const s = sam[r.id] || (sam[r.id] = { id: r.id, rackMargMin: 1e9, klamdMax: 0, handledMax: 0, armbageMin: 180, vMax: 0, vHopp: 0, huvudIn: 0, balIn: 0, handHand: 1e9, utanforBild: 0, kontaktMaxMm: 0 });
  s.rackMargMin = Math.min(s.rackMargMin, r.rackMarg); s.klamdMax = Math.max(s.klamdMax, r.klamd);
  s.handledMax = Math.max(s.handledMax, r.handledMax); s.armbageMin = Math.min(s.armbageMin, r.armbageMin);
  s.vMax = Math.max(s.vMax, r.vMax); s.vIn = Math.max(s.vIn || 0, r.vIn || 0); s.vHopp = Math.max(s.vHopp, r.vHopp); s.huvudIn = Math.max(s.huvudIn, r.huvudIn);
  s.balIn = Math.max(s.balIn, r.balIn); s.handHand = Math.min(s.handHand, r.handHand); s.utanforBild += r.utanforBild;
  s.kontaktMaxMm = Math.max(s.kontaktMaxMm, ...r.kontaktFel, 0);
}
console.log('Per tecken, värsta fallet över 10 tecknare:');
console.table(Object.values(sam).map((s) => ({ id: s.id, 'räckmarg cm': (s.rackMargMin * 100).toFixed(1), 'klämd mm': (s.klamdMax * 1000).toFixed(1), 'handled°': s.handledMax.toFixed(0), 'armbåge° min': s.armbageMin.toFixed(0), 'pektopp max m/s i slaget': s.vMax.toFixed(2), 'i in/ut-glidning': s.vIn.toFixed(2), 'huvud in mm': (s.huvudIn * 1000).toFixed(1), 'bål in mm': (s.balIn * 1000).toFixed(1), 'hand-hand mm': s.handHand > 1e8 ? '-' : (s.handHand * 1000).toFixed(1), 'utanför bild': s.utanforBild, 'kontaktfel mm max': s.kontaktMaxMm })));
console.log('Kontaktavstånd per tecknare (mm) för äta:', rad.filter((r) => r.id === 'äta').map((r) => r.tecknare + ':' + r.kontaktFel.join('/')).join('  '));

// Förväxlingsrisk: avstånd mellan tecken (handform + bana + orientering), standardfiguren.
const drag = {};
for (const [id, r] of Object.entries(R)) {
  const tl = T.kompilera(r, { figur: STANDARD }), N = 24, bana = [], orient = [];
  for (let i = 0; i < N; i++) { const t = tl.slagStart + (tl.slagSlut - tl.slagStart) * i / (N - 1); const p = T.poseVid(tl.H, t); bana.push(p.W); orient.push([p.d, p.n]); }
  const f = T.poseVid(tl.H, (tl.slagStart + tl.slagSlut) / 2).form;
  drag[id] = { bana, orient, form: [...f.f.flat(), ...f.t], tvaHand: !!(r.hander === 'båda' || r.V) };
}
const ids = Object.keys(drag), M = {};
for (const a of ids) { M[a] = {}; for (const b of ids) {
  const A = drag[a], B = drag[b];
  const dForm = Math.sqrt(A.form.reduce((s, x, i) => s + (x - B.form[i]) ** 2, 0) / A.form.length) / 45;
  const dBana = A.bana.reduce((s, p, i) => s + V.len(V.sub(p, B.bana[i])), 0) / A.bana.length / 0.1;
  const dOr = A.orient.reduce((s, o, i) => s + ang(o[0], B.orient[i][0]) + ang(o[1], B.orient[i][1]), 0) / A.orient.length / 90;
  M[a][b] = +(dForm + dBana + dOr + (A.tvaHand !== B.tvaHand ? 1 : 0)).toFixed(2);
} }
console.log('Avståndsmatris (0 = identiska, ~1 = en tydlig parameterskillnad):');
console.table(M);
