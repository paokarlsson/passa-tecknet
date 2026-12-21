/* Vektorer, vinklar och mjukningskurvor som resten av motorn räknar med.
 * En vektor är en lista [x, y, z]. Ingen funktion ändrar sina argument. */

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const rad = (d) => d * Math.PI / 180;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerpN = (a, b, t) => a + (b - a) * t;

/** Vrid vektorn v vinkeln ang (radianer) runt enhetsaxeln k. */
export function rot(v, k, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return V.add(V.add(V.mul(v, c), V.mul(V.cross(k, v), s)), V.mul(k, V.dot(k, v) * (1 - c)));
}
/** Sfärisk interpolation mellan två enhetsvektorer. */
export function slerp(a, b, t) {
  const ang = Math.acos(clamp(V.dot(a, b), -1, 1));
  if (ang < 1e-4) return a.slice();
  if (ang > Math.PI - 1e-3) {
    let k = V.cross(a, [0, 1, 0]);
    if (V.len(k) < 1e-3) k = V.cross(a, [1, 0, 0]);
    return V.norm(rot(a, V.norm(k), ang * t));
  }
  const s = Math.sin(ang);
  return V.norm(V.add(V.mul(a, Math.sin((1 - t) * ang) / s), V.mul(b, Math.sin(t * ang) / s)));
}
/** Gör n vinkelrät mot d. Returnerar [d, n] som enhetsvektorer. */
export function ortho(d, n) {
  d = V.norm(d);
  let m = V.sub(n, V.mul(d, V.dot(n, d)));
  if (V.len(m) < 1e-4) m = Math.abs(d[1]) < 0.9 ? V.cross(d, [0, 1, 0]) : V.cross(d, [1, 0, 0]);
  return [d, V.norm(m)];
}

/** Mjukningskurvor för rörelsen mellan två nycklar: x och svaret går från 0 till 1. */
export const MJUK = {
  lin: (x) => x,
  io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  in: (x) => x * x,
  ut: (x) => 1 - (1 - x) * (1 - x),
};
