/* Handens rörelse: från receptets start och steg till nyckelposer för en hand.
 *
 * En nyckelpose är { t, W, d, n, form, mjuk }: tiden efter slagets start, handledens läge,
 * handens riktning, dit handflatan är vänd, handformen och mjukningen fram till nyckeln.
 * Under bygget har posen också los(d, n, form), som räknar om handleden när handen vrids
 * (så att en kontaktpunkt ligger kvar), och ans när målet ligger i ansiktet och följer huvudet.
 *
 * Varje stegtyp i receptet har en funktion i STEG. Allt anges för höger hand och speglas
 * för vänster.
 */
import { V, rad, rot, slerp, ortho, MJUK } from './matte.js';
import { hall, spegla, lage, ANSIKTSLAGEN } from './figur.js';
import { handform, blandaForm, fingerSving, handledFor } from './hand.js';
import { ARMLAGEN } from './arm.js';

const vek = (h, sida) => { const v = hall(h); return sida < 0 ? spegla(v) : v; };
const sidoFlytt = (f, sida) => (sida < 0 ? spegla(f) : f);
const iAnsiktet = (namn) => ANSIKTSLAGEN.includes(namn);

/** En kopia av posen som går att ändra utan att originalet ändras. */
export function kopia(p) {
  const k = { W: p.W.slice(), d: p.d.slice(), n: p.n.slice(), form: p.form, los: p.los || null };
  if (p.ans) k.ans = true;
  return k;
}

// ------------------------------------------------------------------ relationer mellan händerna
// En relation i ett kontaktsteg mot 'andra' ställer händerna mot varandra:
// 'kors': långaxlarna korsar varandra (ca 90° i den andra handens handflateplan) och ytorna
//   vetter mot varandra. Kontakt mitt på långaxlarna, där axlarna korsar.
// 'hakning': fingrarna pekar mot varandra och flatorna vetter mot varandra. Kontakt topp mot topp.
// 'flatas': fingrarna korsar i fingerplanet, flatorna mot varandra. Kontakt flata mot flata.
export const RELATIONER = ['kors', 'hakning', 'flatas'];
const STANDARDDEL = {
  kors: { del: 'flata', andraDel: 'rygg' },
  hakning: { del: 'toppar', andraDel: 'toppar' },
  flatas: { del: 'flata', andraDel: 'flata' },
};
/** Handdelarna som möts i kontaktsteget s: { del, andraDel }, med relationens förval. */
export function kontaktdelar(s) {
  const std = STANDARDDEL[s.relation] || {};
  return { del: s.del || std.del || 'toppar', andraDel: s.andraDel || std.andraDel || 'rygg' };
}

// ------------------------------------------------------------------ stegens tid och storlek
/** Stegtypernas varaktighet i sekunder när receptet inte anger tid. */
export const STEGTID = { 'håll': 0.2, 'för': 0.3, kontakt: 0.25, 'slå': 0.22, vrid: 0.25, form: 0.2, cirkel: 0.5, sicksack: 0.5, spiral: 0.5, 'båge': 0.3 };
const tidFor = (s) => s.tid || STEGTID[s.typ];

// Standardvärden för rörelsens storlek, skalade med f (1 utan krymp). Samma funktion används
// när steget körs och när upprepa krymper stegen, så att även standardlängder som inte står
// utskrivna krymper varv för varv.
function medStandard(x, f) {
  const y = Object.assign({}, x);
  if (y.typ === 'för' && y.langd == null) y.langd = 0.1 * f;
  if (y.typ === 'för' && y.bage && y.bagHojd == null) y.bagHojd = 0.04 * f;
  if ((y.typ === 'cirkel' || y.typ === 'spiral') && y.radie == null) y.radie = 0.03 * f;
  if (y.typ === 'spiral' && y.fram && y.langd == null) y.langd = 0.05 * f;
  if (y.typ === 'sicksack' && y.bredd == null) y.bredd = 0.03 * f;
  if (y.typ === 'sicksack' && y.langd == null) y.langd = 0.1 * f;
  if (y.typ === 'båge' && y.langd == null && y.till == null) y.langd = 0.1 * f;
  if (y.typ === 'båge' && y.hojd == null) y.hojd = 0.04 * f;
  return y;
}
// Kopia av stegen där rörelsens storlek (langd, radie, slutradie, bredd, bagHojd, hojd och
// slåstegets flytt) skalas med f. Standardvärden fylls i först och skalas också.
function skalaSteg(steg, f) {
  return steg.map((x) => {
    const y = Object.assign({}, x);
    for (const k of ['langd', 'radie', 'slutradie', 'bredd', 'bagHojd', 'hojd']) if (typeof y[k] === 'number') y[k] *= f;
    if (y.typ === 'slå' && Array.isArray(y.flytt)) y.flytt = y.flytt.map((v) => v * f);
    const z = medStandard(y, f);
    if (Array.isArray(z.steg)) z.steg = skalaSteg(z.steg, f);
    return z;
  });
}

// ------------------------------------------------------------------ bygget
class Handbygge {
  /**
   * @param sida 1 för höger hand, -1 för vänster
   * @param motpart den andra handen och armen, som kontakter kan riktas mot:
   *   hand: { del(namn, tid), pose(tid) } eller null när den andra handen inte tecknar,
   *   arm(namn, tid): ett armläge (ARMLAGEN) på den andra armen
   */
  constructor(recept, sida, motpart, figur) {
    this.sida = sida; this.motpart = motpart || {}; this.figur = figur;
    this.t = 0;
    this.nycklar = [];
    const dn = ortho(vek(recept.rikt, sida), vek(recept.vrid, sida));
    this.nu = { W: [0, 0, 0], d: dn[0], n: dn[1], form: handform(recept.form), los: null };
    const start = recept.start || { lage: 'neutral' };
    if (start.kontakt) this.medKontakt(this.nu, start);
    else {
      this.nu.W = this.punkt(start.lage || 'neutral', 0);
      if (start.flytt) this.nu.W = V.add(this.nu.W, sidoFlytt(start.flytt, sida));
      if (iAnsiktet(start.lage)) this.nu.ans = true;
    }
    this.nycklar.push(Object.assign(kopia(this.nu), { t: 0, mjuk: 'io' }));
  }

  /** Lägg en nyckel tid sekunder efter den förra. */
  lagg(pose, tid, mjuk) {
    this.t += tid;
    this.nycklar.push(Object.assign(kopia(pose), { t: this.t, mjuk: mjuk || 'io' }));
  }
  /** Gå till posen och lägg en nyckel där. */
  ga(pose, tid, mjuk) { this.nu = pose; this.lagg(pose, tid, mjuk); }

  vek(h) { return vek(h, this.sida); }

  /** Ett läge på kroppen eller, för armlägen, på den andra armen vid tiden tid. */
  punkt(namn, tid) {
    if (ARMLAGEN.indexOf(namn) < 0) return lage(namn, this.sida, this.figur);
    if (!this.motpart.arm) throw new Error('Armläget ' + namn + ' kräver den andra armen');
    return this.motpart.arm(namn, tid || 0);
  }
  /** Punkten som kontakten s siktar på. tid är nyckelns tid, så att målet kan följa en rörlig andra hand. */
  malpunkt(s, tid) {
    let m;
    if ((s.kontakt || s.mot) === 'andra') {
      if (!this.motpart.hand) throw new Error("Kontakt mot 'andra' kräver två händer (V eller hander: 'båda')");
      m = this.motpart.hand.del(s.andraDel || 'rygg', tid);
      if (!m) throw new Error('Okänd handdel på andra handen: ' + s.andraDel);
    } else m = this.punkt(s.kontakt || s.mot, tid);
    if (s.flytt) m = V.add(m, sidoFlytt(s.flytt, this.sida));
    if (s.lyft) m = V.mad(m, this.vek(s.lyftHall || 'fram'), s.lyft);
    return m;
  }
  /** Vrid posen efter den andra handen enligt relationen i s. */
  relatera(pose, s, tid) {
    const andra = this.motpart.hand;
    if (RELATIONER.indexOf(s.relation) < 0) throw new Error('Okänd relation: ' + s.relation + ' (giltiga: ' + RELATIONER.join(', ') + ')');
    if ((s.kontakt || s.mot) !== 'andra' || !andra) {
      throw new Error('relationen ' + s.relation + " kräver kontakt mot 'andra' och två händer (V eller hander: 'båda')");
    }
    const v = andra.pose(tid);
    const { del, andraDel } = kontaktdelar(s);
    let n, d;
    if (s.relation === 'kors') {
      const sL = andraDel === 'flata' ? 1 : -1;   // den andra handens yta, utåt längs n
      const sR = del === 'rygg' ? -1 : 1;         // den egna delens riktning längs n
      n = V.mul(v.n, -sL * sR);
      d = V.norm(V.cross(v.n, v.d));
      // Det håll som ligger närmast handens riktning, med framåt (+z, bort från kroppen) som
      // utslagsfråga så att handleden inte bryts bakåt mot kroppen.
      if (V.dot(d, pose.d) + 0.5 * d[2] < 0) d = V.mul(d, -1);
    } else if (s.relation === 'hakning') {
      n = V.mul(v.n, -1);
      d = rot(v.d, V.norm(v.n), Math.PI);
    } else {                                         // flatas
      n = V.mul(v.n, -1);
      d = rot(v.d, V.norm(v.n), Math.PI / 2);
      if (V.dot(d, pose.d) + 0.5 * d[2] < 0) d = V.mul(d, -1);
    }
    const dn = ortho(d, n);
    pose.d = dn[0]; pose.n = dn[1];
    return pose;
  }
  /** Ställ posen så att handdelen i s ligger i kontaktens målpunkt, även om handen vrids senare. */
  medKontakt(pose, s, tid) {
    let sm = s, del = s.del || 'toppar';
    if (s.relation !== undefined) {
      this.relatera(pose, s, tid || 0);
      const delar = kontaktdelar(s);
      sm = Object.assign({}, s, { andraDel: delar.andraDel });
      del = delar.del;
    }
    const m = this.malpunkt(sm, tid || 0), { sida, figur } = this;
    pose.los = (d, n, form) => handledFor(m, del, d, n, sida, form, figur);
    if (iAnsiktet(s.kontakt || s.mot)) pose.ans = true; else delete pose.ans;
    pose.W = pose.los(pose.d, pose.n, pose.form);
    return pose;
  }
  /** En kopia av den nuvarande posen med stegets nya riktning, vridning eller form. */
  nyRikt(s) {
    const nu = this.nu, ny = kopia(nu);
    if (s.rikt || s.vrid) {
      const dn = ortho(s.rikt ? this.vek(s.rikt) : nu.d, s.vrid ? this.vek(s.vrid) : nu.n);
      ny.d = dn[0]; ny.n = dn[1];
    }
    if (s.form) ny.form = handform(s.form);
    return ny;
  }
  /** En kopia av posen från flyttad sträckan f från W0. bas är den lösning (los) som gällde vid W0. */
  flyttad(fran, W0, bas, f) {
    const p = kopia(fran);
    p.W = V.add(W0, f);
    p.los = bas ? (d, n, form) => V.add(bas(d, n, form), f) : null;
    return p;
  }

  kor(steg) {
    for (const s of steg) {
      const f = STEG[s.typ];
      if (!f) throw new Error('Okänt steg: ' + s.typ);
      f(this, s);
    }
  }
}

// ------------------------------------------------------------------ stegtyperna
const STEG = {
  'håll'(b, s) { b.lagg(b.nu, tidFor(s)); },

  /** Handen förs åt ett håll, rakt eller i en båge, med eller utan fingerrörelse. */
  'för'(b, s) {
    const nu = b.nu, bas = nu.los, tid = tidFor(s);
    const v = V.mul(b.vek(s.hall), s.langd == null ? 0.1 : s.langd);
    const ny = b.nyRikt(s);
    ny.W = V.add(nu.W, v); ny.los = bas ? (d, n, f) => V.add(bas(d, n, f), v) : null;
    if (s.fingrar) {
      // Fingrarna rör sig under förflyttningen. Mellanpunkter (minst 8 per svängning) med samma
      // bana som utan fingrar: positionen följer stegets mjukning, bågen en parabel.
      const takt = s.takt || 3, N = Math.max(8, Math.ceil(8 * takt));
      const mj = MJUK[s.bage ? 'io' : (s.mjuk || 'io')] || MJUK.io;
      const bv = s.bage ? V.mul(b.vek(s.bage), s.bagHojd || 0.04) : null;
      for (let i = 1; i < N; i++) {
        const k = i / N, e = mj(k);
        const p = b.flyttad(nu, nu.W, bas, bv ? V.add(V.mul(v, e), V.mul(bv, 4 * e * (1 - e))) : V.mul(v, e));
        p.d = slerp(nu.d, ny.d, e); p.n = ortho(p.d, slerp(nu.n, ny.n, e))[1];
        p.form = fingerSving(blandaForm(nu.form, ny.form, e), s.fingrar, k, takt);
        b.lagg(p, tid / N, 'lin');
      }
      b.ga(ny, tid / N, 'lin');
    } else if (s.bage) {
      const mp = b.flyttad(nu, nu.W, bas, V.add(V.mul(v, 0.5), V.mul(b.vek(s.bage), s.bagHojd || 0.04)));
      mp.d = slerp(nu.d, ny.d, 0.5); mp.n = ortho(mp.d, slerp(nu.n, ny.n, 0.5))[1]; mp.form = blandaForm(nu.form, ny.form, 0.5);
      b.lagg(mp, tid / 2, 'in');
      b.ga(ny, tid / 2, 'ut');
    } else b.ga(ny, tid, s.mjuk);
  },

  /** En handdel förs till ett läge. */
  kontakt(b, s) {
    const tid = tidFor(s);
    b.ga(b.medKontakt(b.nyRikt(s), s, b.t + tid), tid, s.mjuk);
  },

  /** Handen slås åt ett håll: den vrids kring handleden. */
  'slå'(b, s) {
    const nu = b.nu;
    let ax = V.cross(nu.d, b.vek(s.hall));
    if (V.len(ax) < 1e-3) return;
    ax = V.norm(ax);
    const ang = rad(s.grader == null ? 50 : s.grader);
    const ny = kopia(nu);
    ny.d = V.norm(rot(nu.d, ax, ang)); ny.n = V.norm(rot(nu.n, ax, ang)); ny.los = null;
    if (s.form) ny.form = handform(s.form);
    if (s.flytt) ny.W = V.add(ny.W, sidoFlytt(s.flytt, b.sida));
    b.ga(ny, tidFor(s), s.mjuk);
  },

  /** Underarmen vrids: handflatan vänds åt ett nytt håll. */
  vrid(b, s) {
    const ny = kopia(b.nu);
    ny.n = ortho(b.nu.d, b.vek(s.till))[1];
    if (s.form) ny.form = handform(s.form);
    b.ga(ny, tidFor(s), s.mjuk);
  },

  form(b, s) {
    const ny = kopia(b.nu);
    ny.form = handform(s.till);
    b.ga(ny, tidFor(s), s.mjuk);
  },

  /** Cirklar: börjar åt u och går mot w. Med form byts handformen jämnt under rörelsen. */
  cirkel(b, s) {
    const nu = b.nu, bas = nu.los, u = b.vek(s.u), w = b.vek(s.w);
    const rr = s.radie == null ? 0.03 : s.radie, varv = s.varv || 1;
    // 10 punkter per varv; med fingrar tätare, minst 8 per fingersvängning.
    const takt = s.takt || 3, n8 = s.fingrar ? 10 * Math.max(1, Math.ceil((8 * takt) / (10 * varv))) : 10;
    const Fmal = s.form ? handform(s.form) : null, N = n8 * varv;
    for (let i = 1; i <= N; i++) {
      const a = (i / n8) * 2 * Math.PI;
      const p = b.flyttad(nu, nu.W, bas, V.add(V.mul(u, (Math.cos(a) - 1) * rr), V.mul(w, Math.sin(a) * rr)));
      if (Fmal) p.form = blandaForm(nu.form, Fmal, i / N);
      if (s.fingrar) p.form = fingerSving(p.form, s.fingrar, i / N, takt);
      b.lagg(p, tidFor(s) / n8, 'lin');
      if (i === N) b.nu = p;
    }
  },

  /** Sicksack: framåt längs hall, växlar åt sidan längs tvär. */
  sicksack(b, s) {
    const nu = b.nu, bas = nu.los;
    const h = b.vek(s.hall), tv = b.vek(s.tvar !== undefined ? s.tvar : s['tvär']);
    const antal = Math.max(1, Math.round(s.antal || 4));
    const L = s.langd == null ? 0.1 : s.langd, bredd = s.bredd == null ? 0.03 : s.bredd;
    for (let i = 1; i <= antal; i++) {
      // Hörnen växlar ±bredd/2 kring linjen; sista nyckeln landar på linjens slut.
      const sid = i === antal ? 0 : (i % 2 ? 0.5 : -0.5) * bredd;
      const p = b.flyttad(nu, nu.W, bas, V.add(V.mul(h, (L * i) / antal), V.mul(tv, sid)));
      b.lagg(p, tidFor(s) / antal, 'lin');
      if (i === antal) b.nu = p;
    }
  },

  /** Spiral: som cirkel men radien går från radie till slutradie, och handen kan gå framåt. */
  spiral(b, s) {
    const nu = b.nu, bas = nu.los, u = b.vek(s.u), w = b.vek(s.w);
    const r0 = s.radie == null ? 0.03 : s.radie, r1 = s.slutradie == null ? r0 : s.slutradie;
    const fram = s.fram ? V.mul(b.vek(s.fram), s.langd == null ? 0.05 : s.langd) : [0, 0, 0];
    const n8 = 10, antal = Math.max(1, Math.round(n8 * (s.varv || 1)));
    for (let i = 1; i <= antal; i++) {
      const a = (i / n8) * 2 * Math.PI, k = i / antal, rr = r0 + (r1 - r0) * k;
      // Mittpunkten ligger r0 bakåt längs u, så spiralen startar där handen är.
      const p = b.flyttad(nu, nu.W, bas, V.add(V.add(V.mul(u, Math.cos(a) * rr - r0), V.mul(w, Math.sin(a) * rr)), V.mul(fram, k)));
      b.lagg(p, tidFor(s) / n8, 'lin');
      if (i === antal) b.nu = p;
    }
  },

  /** Båge: från där handen står till ett mål (till, eller hall och langd), buktar åt bukt. */
  'båge'(b, s) {
    const nu = b.nu, sb = medStandard(s, 1);
    const W0 = nu.W, bas = sb.till == null ? nu.los : null;
    const mal = sb.till != null ? b.punkt(sb.till, b.t + (sb.tid || 0)) : V.add(W0, V.mul(b.vek(sb.hall), sb.langd));
    const malAns = sb.till != null ? iAnsiktet(sb.till) : !!nu.ans;
    const korda = V.sub(mal, W0), kl = V.len(korda);
    // Buktens riktning görs vinkelrät mot kordan, så att hojd blir avståndet från den raka linjen.
    let bukt = b.vek(sb.bukt);
    if (kl > 1e-9) {
      const kh = V.mul(korda, 1 / kl), vinkel = V.sub(bukt, V.mul(kh, V.dot(bukt, kh)));
      if (V.len(vinkel) > 1e-6) bukt = V.norm(vinkel);
    }
    // Kvadratisk Bézier: kontrollpunkten 2·hojd ut ger hojd mitt på banan.
    const kp = V.add(V.mul(korda, 0.5), V.mul(bukt, 2 * sb.hojd));
    // 6 punkter; med fingrar tätare, minst 8 per fingersvängning.
    const takt = s.takt || 3, n6 = s.fingrar ? Math.max(6, Math.ceil(8 * takt)) : 6;
    const Fmal = s.form ? handform(s.form) : null;
    for (let i = 1; i <= n6; i++) {
      const u = i / n6;
      const p = b.flyttad(nu, W0, bas, V.add(V.mul(kp, 2 * u * (1 - u)), V.mul(korda, u * u)));
      if (Fmal) p.form = blandaForm(nu.form, Fmal, u);
      if (s.fingrar) p.form = fingerSving(p.form, s.fingrar, u, takt);
      if (i === n6) { if (malAns) p.ans = true; else delete p.ans; }
      b.lagg(p, tidFor(sb) / n6, 'lin');
      if (i === n6) b.nu = p;
    }
  },

  /** Stegen i s.steg körs n gånger. Med krymp blir rörelsen mindre för varje varv. */
  upprepa(b, s) {
    const krymp = s.krymp || 0;
    for (let i = 0; i < (s.n || 2); i++) b.kor(krymp ? skalaSteg(s.steg, Math.pow(1 - krymp, i)) : s.steg);
  },
};

/** Stegtyperna som motorn kan spela. */
export const STEGTYPER = Object.freeze(Object.keys(STEG));

/**
 * Nyckelposer för en hand under slaget: [{ t, W, d, n, form, los, mjuk }].
 * sida är 1 för höger hand och -1 för vänster. motpart är den andra handen och armen, se Handbygge.
 */
export function byggHand(recept, sida, motpart, figur) {
  const b = new Handbygge(recept, sida, motpart, figur);
  b.kor(recept.steg || []);
  return b.nycklar;
}
