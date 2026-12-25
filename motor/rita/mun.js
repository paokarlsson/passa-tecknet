/* Munnen ritas som en platt bild på en liten duk över ansiktet. */

/** Munduken: 84 x 67 mm, 4 bildpunkter per mm. Munnens mitt ligger 40 % ner. */
export const MUN = { vinkelB: 1.05, vinkelH: 0.64, mmB: 84, mmH: 67, px: 4, mittY: 0.4 };

/** Rita munformen p (se MUNFORM i karna/spar.js) på duken c. Mått i millimeter. */
export function ritaMun(c, p, farg) {
  const B = MUN.mmB, H = MUN.mmH;
  c.setTransform(MUN.px, 0, 0, MUN.px, 0, 0);
  c.clearRect(0, 0, B, H);
  const cx = B / 2, y0 = H * MUN.mittY;
  const hw = 27 * p.b, oppen = 34 * p.o, lyft = 3 * p.le, lapp = 2.55 * p.lt;
  const yh = y0 - lyft;                                  // mungipornas höjd
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (oppen < 1) {                                       // sluten mun: en linje
    c.beginPath(); c.moveTo(cx - hw, yh);
    c.bezierCurveTo(cx - hw * 0.5, y0 + lyft * 0.9, cx + hw * 0.5, y0 + lyft * 0.9, cx + hw, yh);
    c.strokeStyle = farg.linje; c.lineWidth = lapp; c.stroke();
  } else {
    const topp = y0 - oppen * p.up, botten = y0 + oppen * (1 - p.up);
    const cu = (topp - 0.25 * yh) / 0.75, cl = (botten - 0.25 * yh) / 0.75, kx = hw * p.k;
    const bana = () => {
      c.beginPath(); c.moveTo(cx - hw, yh);
      c.bezierCurveTo(cx - kx, cu, cx + kx, cu, cx + hw, yh);
      c.bezierCurveTo(cx + kx, cl, cx - kx, cl, cx - hw, yh);
      c.closePath();
    };
    bana(); c.fillStyle = '#4a1722'; c.fill();
    c.save(); bana(); c.clip();
    if (p.tu > 0.05) { c.beginPath(); c.ellipse(cx, botten - oppen * 0.08, hw * 0.62, oppen * 0.4 * Math.min(1, p.tu), 0, 0, 7); c.fillStyle = '#e8727a'; c.fill(); }
    if (p.ta > 0.05) { c.fillStyle = '#fffaf2'; c.fillRect(cx - hw, topp - 2, 2 * hw, 2 + oppen * Math.min(0.9, 0.2 + 0.65 * p.ta)); }
    c.restore();
    if (p.tu > 1) {                                      // tungan sticker ut över underläppen
      c.beginPath(); c.ellipse(cx, botten + 1, hw * 0.46, 3 + 5 * (p.tu - 1), 0, 0, 7);
      c.fillStyle = '#e8727a'; c.fill(); c.strokeStyle = farg.linje; c.lineWidth = 0.8; c.stroke();
    }
    bana(); c.strokeStyle = p.lt > 1.35 ? farg.lapp : farg.linje; c.lineWidth = lapp; c.stroke();
  }
  if (p.fv > 0.15) {                                     // övertänderna mot underläppen
    const b = hw * 0.6, h = 3.6 * p.fv, y = y0 + oppen * (1 - p.up) * 0.3 + 0.3;
    c.beginPath(); c.roundRect(cx - b, y, 2 * b, h, 1.2); c.fillStyle = '#fffaf2'; c.fill();
    c.strokeStyle = farg.linje; c.lineWidth = 0.8; c.stroke();
    c.beginPath(); c.moveTo(cx - hw * 0.82, y + h + 1); c.quadraticCurveTo(cx, y + h + 3.2, cx + hw * 0.82, y + h + 1);
    c.lineWidth = lapp * 0.85; c.stroke();
  }
  const kinder = kindMarkering(p.ki, cx, y0, hw);
  if (kinder.length) {
    c.strokeStyle = farg.linje;
    for (const d of kinder) {
      c.lineWidth = d.bredd; c.beginPath();
      if (d.typ === 'bage') c.arc(d.x, d.y, d.r, d.fran, d.till);
      else { c.moveTo(d.x0, d.y0); c.quadraticCurveTo(d.kx, d.ky, d.x1, d.y1); }
      c.stroke();
    }
  }
}

/**
 * Kindmarkeringen som en lista med drag (mm på munduken). ki > 0.15: uppblåsta kinder, bågar
 * som buktar utåt. ki < -0.1: insugna kinder, kindlinjer som buktar inåt mot munnen och blir
 * längre, djupare och tjockare ju starkare ki är. Annars inget.
 */
export function kindMarkering(ki, cx, y0, hw) {
  const ut = [];
  if (!(Math.abs(ki) > 0)) return ut;
  if (ki > 0.15) {
    for (const s of [-1, 1]) ut.push({ typ: 'bage', s, x: cx + s * (hw + 2), y: y0, r: 7 * ki, fran: s > 0 ? -1 : Math.PI - 1, till: s > 0 ? 1 : Math.PI + 1, bredd: 1.1 });
  } else if (ki < -0.1) {
    const k = Math.min(1.5, -ki), x = hw + 5, h = 9 * k, djup = 5 * k;
    for (const s of [-1, 1]) ut.push({ typ: 'kurva', s, x0: cx + s * x, y0: y0 - h, kx: cx + s * (x - djup), ky: y0, x1: cx + s * x, y1: y0 + h, bredd: 0.6 + 0.7 * k });
  }
  return ut;
}
