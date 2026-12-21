/* Ladda teckenrecepten. Recepten ligger i data/tecken.json (och uppdelade per kategori i
 * data/kategorier/<namn>.json), så att samma filer används på sajten och i Node.
 *
 *   const bok = new Receptbok(hamtaFran(new URL('../data/', import.meta.url)));
 *   const recept = await bok.laddaAlla();     // giltiga recept; bok.fel och bok.varningar
 *
 * Recepten valideras när de läses: trasiga recept tas bort och felen hamnar i bok.fel
 * (rader av typen «id: sökväg: fel»). Varningar gör inte ett recept ogiltigt.
 * visaFel lägger felen i en röd ruta överst på sidan.
 */
import { delaUpp, felText, varningText } from './validera.js';

export class Receptbok {
  /** @param hamta (namn) => innehållet i data/<namn>.json (eller ett löfte om det) */
  constructor(hamta) {
    this.hamta = hamta;
    this.recept = {};
    this.fel = [];
    this.varningar = [];
    this.kategorier = {};      // namn -> löfte om kategorins recept
  }

  /**
   * Läser alla recept (data/tecken.json). Löftet löses alltid med de giltiga recepten;
   * går filen inte att läsa blir de inga och felet hamnar i fel.
   */
  async laddaAlla() {
    try {
      const { giltiga, fel, varningar } = delaUpp(await this.hamta('tecken'));
      this.recept = giltiga; this.fel = fel; this.varningar = varningar;
    } catch (e) {
      this.recept = {}; this.fel = [e.message];
    }
    return this.recept;
  }

  /**
   * Läser bara en kategoris recept (data/kategorier/<namn>.json) och lägger dem i recept.
   * Löftet löses med kategorins giltiga recept. Recept som ärver från ett recept i en
   * annan kategori löses mot det som redan är laddat.
   */
  laddaKategori(namn) {
    if (typeof namn !== 'string' || !/^[a-z0-9-]+$/.test(namn)) {
      return Promise.reject(new Error('Ogiltigt kategorinamn: ' + JSON.stringify(namn)));
    }
    if (!this.kategorier[namn]) {
      this.kategorier[namn] = Promise.resolve().then(() => this.hamta('kategorier/' + namn))
        .then((raa) => this.laggTill(raa))
        .catch((e) => { delete this.kategorier[namn]; throw e; });
    }
    return this.kategorier[namn];
  }

  /** Validerar raa tillsammans med det som redan är laddat och lägger till de giltiga. */
  laggTill(raa) {
    const egna = Object.keys(raa);
    const { giltiga, fel, varningar } = delaUpp(Object.assign({}, this.recept, raa));
    const galler = (rad) => egna.some((id) => rad.indexOf(id + ':') === 0);
    const nya = {};
    for (const id of egna) if (Object.prototype.hasOwnProperty.call(giltiga, id)) nya[id] = giltiga[id];
    Object.assign(this.recept, nya);
    this.fel = this.fel.concat(fel.filter(galler));
    this.varningar = this.varningar.concat(varningar.filter(galler));
    return nya;
  }
}

/** En hämtare för Receptbok som läser <bas>/<namn>.json med fetch. bas är adressen till data/. */
export function hamtaFran(bas) {
  return async (namn) => {
    const svar = await fetch(new URL('./' + namn + '.json', bas));
    if (!svar.ok) {
      const vad = namn === 'tecken' ? 'recepten' : 'kategorin ' + namn.replace(/^kategorier\//, '');
      throw new Error('Kunde inte läsa ' + vad + ': ' + svar.status);
    }
    return svar.json();
  };
}

/** Lägger en röd felruta (role=alert) först i body med en rad per fel. */
export function visaFel(fel, dokument = globalThis.document) {
  const lagg = () => {
    let ruta = dokument.getElementById('receptfel');
    if (!ruta) {
      ruta = dokument.createElement('div');
      ruta.id = 'receptfel';
      ruta.setAttribute('role', 'alert');
      ruta.style.cssText = 'border:3px solid #c0392b;background:#fdecea;color:#7a1c12;padding:10px 14px;margin:10px;border-radius:10px;font:14px/1.4 sans-serif;position:relative;z-index:1000';
      dokument.body.insertBefore(ruta, dokument.body.firstChild);
    }
    const pre = dokument.createElement('pre');
    pre.style.cssText = 'margin:0;white-space:pre-wrap;font:13px/1.4 monospace';
    pre.textContent = felText(fel);
    ruta.replaceChildren(pre);
  };
  if (dokument.body) lagg();
  else dokument.addEventListener('DOMContentLoaded', lagg, { once: true });
}

/**
 * Läser recepten som ligger bredvid motorn (../data/) och visar felrutan om något recept
 * är trasigt. Ger receptboken; de giltiga recepten finns i bok.recept.
 */
export async function laddaRecept(bas = new URL('../data/', import.meta.url)) {
  const bok = new Receptbok(hamtaFran(bas));
  await bok.laddaAlla();
  if (bok.varningar.length) console.warn(varningText(bok.varningar));
  if (bok.fel.length && globalThis.document) visaFel(bok.fel);
  return bok;
}
