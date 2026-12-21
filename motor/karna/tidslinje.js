/* Läsa en tidslinje: var händerna, ansiktet och kroppen är vid en viss tid.
 *
 * En tidslinje (ur kompilera eller kedja) är
 *   { ord, total, slagStart, slagSlut, figur, H, V, mun, bryn, huvud, blick, kropp?, ogon? }
 * H och V är handspår: nycklar { t, W, d, n, form, phi, mjuk } där W är handleden, d handens
 * riktning, n handflatans håll och phi armbågens vinkel. Övriga spår beskrivs i spar.js.
 * figur är den figur tidslinjen kompilerades för.
 */
import { V, lerpN, slerp, ortho, MJUK } from './matte.js';
import { GRUNDFIGUR, spegla, kroppAxel, axelpunkt } from './figur.js';
import { blandaForm } from './hand.js';
import { MUNFORM, munVid, brynVid, huvudVid, blickVid, blinkVid, kroppVid } from './spar.js';

/** Handens pose { W, d, n, form, phi } vid tiden t i ett handspår. */
export function poseVid(spar, t) {
  if (t <= spar[0].t) return spar[0];
  for (let i = 1; i < spar.length; i++) {
    const b = spar[i];
    if (t <= b.t) {
      const a = spar[i - 1], span = b.t - a.t;
      if (span < 1e-6) return b;
      const k = (MJUK[b.mjuk] || MJUK.io)((t - a.t) / span);
      const d = slerp(a.d, b.d, k);
      return { W: V.lerp(a.W, b.W, k), d, n: ortho(d, slerp(a.n, b.n, k))[1], form: blandaForm(a.form, b.form, k), phi: lerpN(a.phi, b.phi, k) };
    }
  }
  return spar[spar.length - 1];
}

/** Spegelvänd pose: höger hands pose blir vänster hands. */
export function speglaPose(p) {
  return { W: spegla(p.W), d: spegla(p.d), n: spegla(p.n), form: p.form, phi: p.phi };
}

/**
 * Axelpunkten för handen ('H' eller 'V') vid tiden t. Har tidslinjen ett kroppsspår följer
 * axeln kroppens luta, vrid och axelryck, annars står den still.
 */
export function axelVid(tl, hand, t) {
  const figur = tl.figur || GRUNDFIGUR, sida = hand === 'V' ? -1 : 1;
  return tl.kropp ? kroppAxel(sida, kroppVid(tl.kropp, t), figur) : axelpunkt(figur, sida).slice();
}

/**
 * Hela figuren vid tiden t: { H, V, mun, bryn, huvud, blick, blink, kropp }.
 * H och V är poser ur poseVid. bryn { lyft, ihop }, huvud { nick, vrid, luta, fram } och
 * blick { x, y } är neutrala när tidslinjen saknar spåret. kropp { luta, vrid, axlar } är
 * null utan kroppsspår. blink är 0 (öppna ögon) till 1.
 */
export function bildruta(tl, t) {
  const H = poseVid(tl.H, t), Vp = poseVid(tl.V, t);
  const blickPose = { H, V: Vp };
  if (tl.huvud) blickPose.huvud = huvudVid(tl.huvud, t);
  return {
    H, V: Vp,
    mun: tl.mun ? munVid(tl.mun, t) : MUNFORM.vila,
    bryn: brynVid(tl.bryn, t),
    huvud: huvudVid(tl.huvud, t),
    blick: blickVid(tl.blick, t, blickPose, tl.figur || GRUNDFIGUR),
    blink: blinkVid(tl, t),
    kropp: tl.kropp ? kroppVid(tl.kropp, t) : null,
  };
}

/** Bildrutan spegelvänd, för vänsterhänt visning: händerna byter sida och allt vänds i sidled. */
export function speglaBildruta(b) {
  const vand = (p) => (p ? Object.assign({}, p, { vrid: -p.vrid, luta: -p.luta }) : p);
  return Object.assign({}, b, {
    H: speglaPose(b.V), V: speglaPose(b.H),
    huvud: vand(b.huvud), kropp: vand(b.kropp),
    blick: { x: -b.blick.x, y: b.blick.y },
  });
}
