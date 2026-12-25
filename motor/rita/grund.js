/* Ritarens byggstenar: material för tecknad skuggning och rundade former med kontur.
 * Kroppens delar (hand.js, kropp.js, huvud.js, har.js) sätts ihop av dem. */
import * as THREE from './three.js';
import { V } from '../engine.js';

export const KONTURFARG = '#120e1a';
/**
 * Konturens tjocklek i meter, för kroppen och för händerna. Händernas är tunnare: ett finger är
 * bara cirka 9 bildpunkter brett i mobilen, och en tjockare linje fyller mellanrummen mellan fingrarna.
 */
export const KONTUR = 0.0068, KONTUR_HAND = 0.0042;

// ------------------------------------------------------------------ material
function trappa() {                       // ljussteg för tecknad skuggning
  const tex = new THREE.DataTexture(new Uint8Array([160, 222, 255, 255]), 4, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
const steg = trappa();
/** En smal ljus kant längs formens övre vänstra sida, sedd från kameran. Lägg den på materialet m. */
function ljuskant(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float kantN = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      float kantL = dot(normal, normalize(vec3(-0.8, 0.6, 0.0)));
      outgoingLight += (diffuseColor.rgb * 0.6 + 0.12) * 0.2 * smoothstep(0.42, 0.5, kantN) * smoothstep(0.42, 0.5, kantL);
      #include <opaque_fragment>`);
  };
  return m;
}
/** Tecknad skuggning i färgen farg. extra är fler materialval, till exempel { side }. */
export const toon = (farg, extra) => ljuskant(new THREE.MeshToonMaterial(Object.assign({ color: farg, gradientMap: steg }, extra)));
/* Mönstren som en ruta på 32 x 32 punkter som upprepas: är punkten (x, y) i mönstrets färg?
 * matt är rutans sida i meter på tyget. */
const RUTA = 32;
const MONSTERRUTA = {
  ränder: { matt: 0.09, i: (x, y) => y < 13 },
  lodräta: { matt: 0.082, i: (x) => x >= 9 && x < 23 },
  rutor: { matt: 0.085, i: (x, y) => (x < 11) !== (y < 11) },
  prickar: { matt: 0.052, i: (x, y) => (x - 15.5) ** 2 + (y - 15.5) ** 2 < 49 },
};
/** Tyg i färgen farg med mönstret namn i monsterFarg. Utan mönster är det toon(farg). */
export function tygMaterial(farg, namn, monsterFarg) {
  const m = MONSTERRUTA[namn];
  if (!m) return toon(farg);
  const [a, b] = [farg, monsterFarg].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const data = new Uint8Array(RUTA * RUTA * 4);
  for (let y = 0; y < RUTA; y++) for (let x = 0; x < RUTA; x++) data.set([...(m.i(x, y) ? b : a), 255], (y * RUTA + x) * 4);
  const tex = new THREE.DataTexture(data, RUTA, RUTA, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.repeat.set(1 / m.matt, 1 / m.matt);
  tex.offset.set(0.5, 0);                                  // mönstret är symmetriskt kring mittlinjen
  tex.needsUpdate = true;
  return toon('#ffffff', { map: tex });
}
/** Lägg mönstret på en del: texturens läge är punktens x och y i delens egna koordinater. Returnerar delen. */
export function medMonster(obj) {
  obj.traverse((o) => {
    if (!o.material || !o.material.map) return;
    const p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i); uv[2 * i + 1] = p.getY(i); }
    o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  });
  return obj;
}
/** Tecknad skuggning där färgen ligger i hörnen (tvåfärgad hud). */
export const toonVertex = () => ljuskant(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: steg, vertexColors: true }));
/** En platt färg utan skuggning. */
export const plan = (farg) => new THREE.MeshBasicMaterial({ color: farg });

// Konturens material och enhetsklotet delas av alla figurer och frigörs aldrig.
export const konturMat = new THREE.MeshBasicMaterial({ color: KONTURFARG, side: THREE.BackSide });
export const klot = new THREE.SphereGeometry(1, 28, 20);

/** Frigör geometri, material och texturer under obj. De delade resurserna lämnas kvar. */
export function frigor(obj) {
  obj.traverse((o) => {
    if (o.geometry && o.geometry !== klot) o.geometry.dispose();
    const m = o.material;
    if (m && m !== konturMat) { if (m.map) m.map.dispose(); m.dispose(); }
  });
}

// ------------------------------------------------------------------ geometri
function geo(pos, nor, idx, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (col && col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
/** Kapsel längs +y från 0 till len. ton = [ryggfärg, insidefärg] ger tvåfärgad hud. */
export function kapselGeo(r0, r1, len, ton) {
  const seg = 20, ring = 7, rader = [];
  for (let i = 0; i <= ring; i++) { const a = -Math.PI / 2 + (i / ring) * Math.PI / 2; rader.push([Math.sin(a) * r0, Math.cos(a) * r0, Math.sin(a), Math.cos(a)]); }
  for (let i = 0; i <= ring; i++) { const a = (i / ring) * Math.PI / 2; rader.push([len + Math.sin(a) * r1, Math.cos(a) * r1, Math.sin(a), Math.cos(a)]); }
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  rader.forEach(([y, r, ny, nr]) => {
    for (let j = 0; j <= seg; j++) {
      const ph = (j / seg) * 2 * Math.PI, cx = Math.cos(ph), sz = Math.sin(ph);
      pos.push(cx * r, y, sz * r); nor.push(cx * nr, ny, sz * nr);
      if (ton) { c.copy(ton[0]).lerp(ton[1], THREE.MathUtils.smoothstep(sz * nr, -0.15, 0.5)); col.push(c.r, c.g, c.b); }
    }
  });
  for (let i = 0; i < rader.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + 1, c2 = a + seg + 1, d = c2 + 1;
    idx.push(a, c2, b, b, c2, d);
  }
  return geo(pos, nor, idx, col);
}
/** Rundad låda med halvmåtten h och hörnradien r. forma(p) kan dra i punkterna. */
export function ladaGeo(h, r, forma, ton) {
  const N = 12, pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  const sidor = [[0, 1, 2, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 0, 2, -1], [2, 0, 1, 1], [2, 1, 0, -1]];   // [k, u, v, tecken]
  for (const [k, u, v, s] of sidor) {
    const bas = pos.length / 3;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const p = [0, 0, 0];
      p[k] = s * h[k]; p[u] = -h[u] + 2 * h[u] * i / N; p[v] = -h[v] + 2 * h[v] * j / N;
      const q = p.map((x, a) => Math.max(-(h[a] - r), Math.min(h[a] - r, x)));
      const n = V.norm(V.sub(p, q));
      let ut = V.mad(q, n, r);
      if (forma) ut = forma(ut, n);
      pos.push(ut[0], ut[1], ut[2]); nor.push(n[0], n[1], n[2]);
      if (ton) { c.copy(ton[0]).lerp(ton[1], THREE.MathUtils.smoothstep(n[2], -0.1, 0.55)); col.push(c.r, c.g, c.b); }
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = bas + j * (N + 1) + i, b = a + 1, c2 = a + N + 1, d = c2 + 1;
      idx.push(a, b, c2, b, d, c2);
    }
  }
  const g = geo(pos, nor, idx, col);
  if (forma) g.computeVertexNormals();
  return g;
}
/**
 * En del av ett klot (enhetsradie), med möjlighet att dra i punkterna. Klotets egna normaler
 * behålls: formändringen är liten, och ytan får ingen söm.
 */
export function klotDel(phi0, phiL, th0, thL, forma, segB, segH) {
  const g = new THREE.SphereGeometry(1, segB || 32, segH || 20, phi0, phiL, th0, thL);
  if (forma) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const q = forma([p.getX(i), p.getY(i), p.getZ(i)]); p.setXYZ(i, q[0], q[1], q[2]); }
  }
  return g;
}

// ------------------------------------------------------------------ delar med kontur
/** Låt delen kasta och ta emot skugga, så att det syns vad som är framför vad. Konturen gör det inte. */
export const skuggad = (mesh) => { mesh.castShadow = mesh.receiveShadow = true; return mesh; };
/** En del med kontur: själva formen och ett något större, mörkt skal bakom. */
export function del(g, mat, konturGeo) {
  const grupp = new THREE.Group();
  grupp.add(skuggad(new THREE.Mesh(g, mat)));
  if (konturGeo) grupp.add(new THREE.Mesh(konturGeo, konturMat));
  return grupp;
}
/** En kapsel längs +y med konturen o. */
export const kapsel = (r0, r1, len, mat, o, ton) => del(kapselGeo(r0, r1, len, ton), mat, o ? kapselGeo(r0 + o, r1 + o, len) : null);
/** Ett klot med kontur, skalat till radierna r (tal eller [x, y, z]). g är en annan geometri än enhetsklotet. */
export function boll(r, mat, o, g) {
  const R = typeof r === 'number' ? [r, r, r] : r, grupp = new THREE.Group();
  const m = skuggad(new THREE.Mesh(g || klot, mat)); m.scale.set(R[0], R[1], R[2]); grupp.add(m);
  if (o) { const k = new THREE.Mesh(g || klot, konturMat); k.scale.set(R[0] + o, R[1] + o, R[2] + o); grupp.add(k); }
  return grupp;
}
/** En rundad låda med kontur. */
export const lada = (h, r, mat, o, forma) => del(ladaGeo(h, r, forma), mat, o ? ladaGeo(h.map((x) => x + o), r + o, forma) : null);

const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
/** Ställ en del i punkten a med y-axeln längs dir och z-axeln mot nrm. */
export function stall(obj, a, dir, nrm) {
  _y.set(dir[0], dir[1], dir[2]).normalize();
  if (nrm) _z.set(nrm[0], nrm[1], nrm[2]);
  else { _z.set(0, 0, 1); if (Math.abs(_y.z) > 0.92) _z.set(1, 0, 0); }
  _x.crossVectors(_y, _z).normalize();
  _z.crossVectors(_x, _y).normalize();
  _m.makeBasis(_x, _y, _z);
  obj.quaternion.setFromRotationMatrix(_m);
  obj.position.set(a[0], a[1], a[2]);
}
/** En fast kapsel mellan två punkter. */
export function mellan(a, b, r0, r1, mat, o) {
  const d = V.sub(b, a), k = kapsel(r0, r1, V.len(d), mat, o);
  stall(k, a, V.norm(d));
  return k;
}
