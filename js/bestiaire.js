/* Fiches de créatures et de PNJ. La fiche est le texte de la note (« CA : 14 », « FOR 14 · DEX 12… », « ## Actions », « - Morsure : +4 pour toucher… »).
   Ce fichier la lit et rend cliquables les bonus et les dés. Bloc indépendant : il ne connaît ni l'écran, ni la table. */
const Bestiaire = (() => {
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NOMS = { for: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', sag: 'Sagesse', cha: 'Charisme' };
  const nb = t => Number(String(t).replace(/[−–]/, '-').replace(/\s/g, '')) || 0, signe = v => (v < 0 ? '−' : '+') + Math.abs(v), mod = v => Math.floor((v - 10) / 2);
  const CARACS = /\b(FOR|DEX|CON|INT|SAG|CHA)\b\s*:?\s*(\d+|\?)/g;
  const FAMILLES = ['Orques et gobelins', 'Araignées', 'Trolls et géants', 'Loups et chauves-souris', 'Serviteurs de l\'Ombre', 'Dragons', 'Morts et esprits', 'Humains et Orientaux', 'Forêts et vieilles puissances', 'Bêtes et montures', 'Fiches de Roll20', 'PNJ'];
  const estPNJ = x => /^PNJ/.test(x.dossier || '');
  const texte = x => x.fiche || (/^(CA|PV|Classe d[’']armure)\b/m.test(x.secret || '') ? x.secret : '');
  const famille = x => x.famille || (estPNJ(x) ? 'PNJ' : 'Fiches de Roll20');
  const memoire = new Map(); // une fiche n'est relue que si elle change
  function lire(x) {
    const t = texte(x), m = memoire.get(x.id); if (m?.t === t) return m.r;
    const un = r => { const k = r.exec(t); return k ? k[1] : null; }, c = {};
    for (const [, k, v] of t.matchAll(CARACS)) if (v !== '?' && !(k.toLowerCase() in c)) c[k.toLowerCase()] = Number(v);
    const ca = un(/^\W*(?:CA|Classe d[’']armure)\b\D{0,4}(\d+)/im), pv = un(/^\W*(?:PV|Points? de vie)\b\D{0,4}(\d+)/im), fp = un(/^\W*(?:Puissance|FP|Facteur de puissance)\b\D{0,4}(\d+(?:\/\d+)?)/im), ini = un(/^\W*Initiative\b\s*:?\s*([+\-−]?\s*\d+)/im);
    const r = { caracs: c, ca: ca && Number(ca), pv: pv && Number(pv), fp, init: ini !== null ? nb(ini) : 'dex' in c ? mod(c.dex) : 0, lisible: !!(ca || pv || 'dex' in c) };
    memoire.set(x.id, { t, r }); return r;
  }
  const valeurFP = fp => !fp ? -1 : fp.includes('/') ? 1 / Number(fp.split('/')[1]) : Number(fp);
  const de = (nom, bonus, t) => `<button class="jetb" data-a="betejet" data-v="${h(nom)}" data-n="${bonus}">${t}</button>`;
  // Dans une phrase : « +4 pour toucher » lance l'attaque, « 1d6+2 » lance les dégâts.
  function phrase(t, nom) {
    let s = '', i = 0;
    for (const m of t.matchAll(/([+\-−]\s?\d+)(?= (?:pour toucher|au toucher))|\d+d\d+(?:\s*[+\-−]\s*\d+(?!\d*d))?/g)) {
      s += h(t.slice(i, m.index)); i = m.index + m[0].length;
      s += m[1] ? de(nom + ' : attaque', nb(m[1]), h(m[0])) : `<button class="jetb" data-a="betedes" data-v="${h(nom)}" data-n="${h(m[0].replace(/−/g, '-'))}">${h(m[0])}</button>`;
    }
    return s + h(t.slice(i));
  }
  const liste = (t, nom, quoi) => t.split(',').map(x => { const m = /^\s*(.+?)\s*([+\-−]?\s*\d+)\s*$/.exec(x); return m ? de(`${nom}, ${quoi}${m[1]}`, nb(m[2]), `${h(m[1])} ${signe(nb(m[2]))}`) : h(x.trim()); }).join(', ');
  function fiche(x) {
    let s = '', l = [];
    const vider = () => { if (l.length) s += `<ul>${l.join('')}</ul>`; l = []; };
    texte(x).split('\n').forEach(t => {
      t = t.trim(); if (!t || t.replace(/^#+ /, '') === x.titre) return;
      const c = [...t.matchAll(CARACS)];
      if (c.length > 2) { vider(); s += `<div class="caracb">${c.map(([, k, v]) => { const m = mod(Number(v)), nom = NOMS[k.toLowerCase()]; return v === '?' ? `<span>${k}<b>?</b></span>` : `<button class="jetb" data-a="betejet" data-v="${h(x.titre + ', ' + nom)}" data-n="${m}" aria-label="${nom} ${v} : lancer un test"><span>${k}</span><b>${v}</b><span>${signe(m)}</span></button>`; }).join('')}</div>`; return; }
      if (/^#+ /.test(t)) { vider(); s += `<h3>${h(t.replace(/^#+ /, ''))}</h3>`; return; }
      if (/^[-•*] /.test(t)) { const y = t.slice(2), k = y.indexOf(' : '), nom = k > 0 && k < 90 ? y.slice(0, k) : ''; l.push(`<li>${nom ? `<b>${h(nom)}</b> : ${phrase(y.slice(k + 3), `${x.titre}, ${nom}`)}` : phrase(y, x.titre)}</li>`); return; }
      // Fiches copiées d'un site : « Classe d'armure 13 », « Jets de sauvegarde Dex +6 », « Morsure. Attaque… »
      const brut = /^(Classe d[’']armure|Points de vie|Vitesse|Jets de sauvegarde|Compétences|Vulnérabilités|Résistances|Immunités|Sens|Langues|Puissance|Bonus de maîtrise)\s+(?!:)(.*)$/.exec(t), trait = !brut && /^([A-ZÉÎÀŒ][^.:]{1,60})\. (.+)$/.exec(t);
      if (trait) { l.push(`<li><b>${h(trait[1])}</b> : ${phrase(trait[2], `${x.titre}, ${trait[1]}`)}</li>`); return; }
      vider();
      const m = brut || /^([A-ZÉÎÀ][^:.]{0,28}?)\s*:\s*(.*)$/.exec(t);
      if (m && /^(Sauvegardes?|Jets de sauvegarde)$/i.test(m[1])) s += `<p><b>Sauvegardes</b> ${liste(m[2], x.titre, 'sauvegarde de ')}</p>`;
      else if (m && /^Compétences?$/i.test(m[1])) s += `<p><b>Compétences</b> ${liste(m[2], x.titre, '')}</p>`;
      else if (m) s += `<p><b>${h(m[1])}</b> ${m[1] === 'Source' ? h(m[2]) : phrase(m[2], x.titre)}</p>`;
      else s += `<p>${phrase(t, x.titre)}</p>`;
    });
    vider(); return `<div class="textenote ficheb">${s}</div>`;
  }
  const dedans = notes => notes.filter(x => x.dossier === 'Bestiaire' || estPNJ(x));
  const MODELE = 'Type : Humain\nCA : 12\nPV : 11 (2d8+2)\nVitesse : 9 m\nFOR 10 · DEX 10 · CON 12 · INT 10 · SAG 10 · CHA 10\nSauvegardes : \nCompétences : Perception +2\nSens : Perception passive 12\nLangues : commun\nPuissance : 1/8 (25 PX)\n\n## Traits\n- Nom du trait : ce qu’il fait.\n\n## Actions\n- Épée courte : +2 pour toucher, allonge 1,50 m, une cible. 3 (1d6) dégâts perforants.';
  return { FAMILLES, MODELE, NOMS, estPNJ, texte, famille, lire, fiche, dedans, valeurFP };
})();
