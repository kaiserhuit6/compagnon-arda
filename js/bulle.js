/* Résumé d'un objet : une information par ligne, les mains d'abord pour les armes, la description en dernier
   et seulement pour ce qui n'est pas déjà dit. Sert à la bulle des emplacements et aux fenêtres d'objet. */
const Bulle = (() => {
  const R = Regles, S = R.signe, nb = v => String(v).replace('.', ',');
  const h = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cible = e => (R.CIBLES.find(c => c[0] === e.cible) || [0, e.cible])[1];
  const effet = e => e.mode ? `${cible(e)} : ${e.mode === 'avantage' ? 'avantage' : 'désavantage'}${e.condition ? ' ' + e.condition : ''}`
    : `${cible(e)}${/^(casans|demi)/.test(e.cible) ? '' : /^(mini|vitmin|cabase)/.test(e.cible) ? ' ' + e.val : ' ' + S(+e.val || 0)}${e.condition ? ' : ' + e.condition : ''}`;
  const plat = s => String(s || '').toLowerCase().replace(/[^a-z0-9à-ÿ]+/g, ' ').trim();

  // Ce que l'objet apporte à ce personnage : l'objet est porté sur une copie, comparée à la copie sans lui.
  function calculs(p, o) {
    const q = JSON.parse(JSON.stringify(p));
    q.sac = q.sac || []; q.equip = q.equip || {};
    if (!q.sac.some(x => x.id === o.id)) q.sac.push({ ...o, qte: 1 });
    let porte = Object.values(q.equip).includes(o.id);
    // Pas encore porté : on le juge comme s'il était pris en main, pas relégué en seconde main.
    if (!porte && o.categorie === 'arme') { q.equip.main1 = null; q.equip.main2 = null; }
    if (!porte && o.categorie === 'bouclier') { q.equip.main2 = null; if (q.sac.find(x => x.id === q.equip.main1)?.deuxMains) q.equip.main1 = null; }
    if (!porte) porte = R.placer(q, o.id);
    if (!porte) return null;
    const avec = R.calculer(q), s = JSON.parse(JSON.stringify(q)); R.retirer(s, o.id);
    return { q, avec, sans: R.calculer(s), objet: q.sac.find(x => x.id === o.id) };
  }

  function lignes(p, o) {
    const l = [], c = calculs(p, o), a = c?.avec.attaques.find(x => x.id === o.id);
    const desc = String(o.description || '').trim();
    const props = (/Propriétés\s*:\s*(.+?)\.?\s*$/m.exec(desc)?.[1] || '').split(/,(?![^(]*\))/).map(x => x.trim()).filter(Boolean);
    if (o.categorie === 'arme') {
      l.push(o.deuxMains ? 'Arme à deux mains' : o.degats2 ? 'Arme à une ou deux mains' : 'Arme à une main');
      if (a) {
        l.push(`Toucher ${S(a.bonus)}${a.maitrise ? '' : ' (arme non maîtrisée)'}`);
        if (a.degats) {
          const bonus = a.bonusDegats ? ' ' + S(a.bonusDegats).replace(/(.)/, '$1 ') : '', deux = o.degats2 && a.de === o.degats2;
          l.push(`Dégâts ${a.degats} ${a.type}${deux ? ' (tenue à deux mains)' : ''}`.trim());
          if (o.degats2) l.push(deux ? `À une main : ${o.degats}${bonus}` : `À deux mains : ${o.degats2}${bonus}`);
        }
      } else if (o.degats) l.push(`Dégâts ${o.degats}${o.degats2 ? ' (' + o.degats2 + ' à deux mains)' : ''} ${o.typeDegats || ''}`.trim());
      if (!o.degats) l.push(o.famille || /filet/i.test(o.nom) ? 'Aucun dégât' : 'Arme de base à choisir par le MJ (dégâts)');
      if (o.portee) l.push(`Portée ${o.portee}`);
      props.filter(x => !/^(polyvalente|à deux mains|munitions)/i.test(x) && !(o.portee && /^lancer/i.test(x)))
        .forEach(x => l.push(x[0].toUpperCase() + x.slice(1)));
      if (o.portee && props.some(x => /^lancer/i.test(x))) l.push('Peut être lancée');
      if (props.some(x => /^munitions/i.test(x))) l.push('Utilise des munitions');
    }
    if (o.categorie === 'armure' && +o.caBase) l.push(`Armure ${o.typeArmure || ''} : CA de base ${o.caBase}`.replace('  ', ' '));
    if (o.categorie === 'armure' && !+o.caBase) l.push('Armure de base à choisir par le MJ (CA)');
    if (o.categorie === 'bouclier' && +o.caBase) l.push(`Bouclier : + ${o.caBase} à la CA`);
    if (+o.magie) l.push(`Magique ${S(+o.magie)}`);
    if (c) {
      const { avec, sans } = c;
      [['Classe d’armure', avec.ca.total, sans.ca.total], ['Initiative', avec.init.total, sans.init.total], ['Vitesse', avec.vitesse.total, sans.vitesse.total], ['PV maximum', avec.pvMax.total, sans.pvMax.total], ['Perception passive', avec.passive.total, sans.passive.total],
        ...R.CARACS.map(([k, nom]) => [nom, avec.scores[k], sans.scores[k]]),
        // Le même bonus aux six sauvegardes tient en une ligne.
        ...(new Set(R.CARACS.map(([k]) => avec.sauv[k].total - sans.sauv[k].total)).size === 1 ? [] : R.CARACS.map(([k, nom]) => ['Sauvegarde ' + (/^[AEIOU]/.test(nom) ? 'd’' : 'de ') + nom, avec.sauv[k].total, sans.sauv[k].total]))]
        .forEach(([nom, x, y]) => { if (x !== y) l.push(`${nom} ${S(Math.round((x - y) * 100) / 100).replace('.', ',')} (total ${nb(x)})`); });
      const d = R.CARACS.map(([k]) => avec.sauv[k].total - sans.sauv[k].total);
      if (d[0] && d.every(x => x === d[0])) l.push(`Toutes les sauvegardes ${S(d[0])}`);
    }
    if (o.categorie === 'armure') desc.split('\n').map(x => x.trim()).filter(x => /^(désavantage aux tests|force \d+ requise)/i.test(x)).forEach(x => l.push(x.replace(/\.$/, '')));
    (o.effets || []).filter(e => e.cible && (e.mode || e.condition || /^(attaque|degats)/.test(e.cible))).forEach(e => l.push(effet(e)));
    if (o.soin) l.push(`Rend ${o.soin} PV`);
    const pouvoirs = (o.pouvoirs || []).filter(k => k.nom || k.texte || k.sorts?.length);
    pouvoirs.forEach(k => {
      const t = [k.nom, k.texte].filter(Boolean).join(' : '); if (t) l.push(t);
      (k.sorts || []).filter(s => s.nom).forEach(s => l.push('Sort : ' + s.nom));
    });
    if (+o.rations) l.push(`Nourriture : ${nb(o.rations)} ration${+o.rations > 1 ? 's' : ''}`);
    // La description, sans les lignes déjà dites plus haut.
    const dit = plat(l.join(' '));
    const reste = desc.split('\n').filter(x => x.trim() && !/^\s*propriétés\s*:/i.test(x)
      && !(o.categorie === 'armure' && /^\s*(désavantage aux tests|force \d+ requise)/i.test(x))
      && !dit.includes(plat(x))).join('\n').trim();
    return { lignes: [...new Set(l)], description: reste, poids: +o.poids ? nb(o.poids) + ' kg' : '' };
  }

  function html(p, o, sansTitre) {
    const r = lignes(p, o);
    return `${sansTitre ? '' : `<h4>${h(o.nom)}</h4>`}${r.lignes.map(t => `<div class="info">${h(t)}</div>`).join('')}${r.poids ? `<div class="info doux">${r.poids}</div>` : ''}${r.description ? `<p class="desc">${h(r.description)}</p>` : ''}`;
  }
  // Dégâts à écrire sur une case ou une ligne du sac.
  function degats(p, o) {
    if (o.categorie !== 'arme') return '';
    const a = calculs(p, o)?.avec.attaques.find(x => x.id === o.id);
    return a?.degats || o.degats || '';
  }
  return { lignes, html, degats };
})();
