/* Règles D&D 5 : uniquement des calculs, aucun affichage.
   Une fiche ne stocke jamais un total : tout est recalculé depuis les scores,
   la race, les classes, l'historique, les capacités et les objets équipés. */
const Regles = (() => {
  const CARACS = [
    ['for', 'Force'], ['dex', 'Dextérité'], ['con', 'Constitution'],
    ['int', 'Intelligence'], ['sag', 'Sagesse'], ['cha', 'Charisme'],
  ];
  const NOM_CARAC = Object.fromEntries(CARACS);
  const COMPETENCES = [
    ['acrobaties', 'Acrobaties', 'dex'], ['arcanes', 'Arcanes', 'int'], ['athletisme', 'Athlétisme', 'for'],
    ['discretion', 'Discrétion', 'dex'], ['dressage', 'Dressage', 'sag'], ['escamotage', 'Escamotage', 'dex'],
    ['histoire', 'Histoire', 'int'], ['intimidation', 'Intimidation', 'cha'], ['investigation', 'Investigation', 'int'],
    ['medecine', 'Médecine', 'sag'], ['nature', 'Nature', 'int'], ['perception', 'Perception', 'sag'],
    ['perspicacite', 'Perspicacité', 'sag'], ['persuasion', 'Persuasion', 'cha'], ['religion', 'Religion', 'int'],
    ['representation', 'Représentation', 'cha'], ['survie', 'Survie', 'sag'], ['tromperie', 'Tromperie', 'cha'],
  ];
  const EMPLACEMENTS = [
    ['tete', 'Tête'], ['cou', 'Cou'], ['epaules', 'Épaules'], ['cape', 'Cape'], ['torse', 'Torse'], ['poignets', 'Poignets'],
    ['mains', 'Mains'], ['taille', 'Taille'], ['jambes', 'Jambes'], ['pieds', 'Pieds'], ['anneau1', 'Anneau'], ['anneau2', 'Anneau'],
    ['main1', 'Main principale'], ['main2', 'Main secondaire'], ['distance', 'Distance'],
    ['ceinture1', 'Ceinture 1'], ['ceinture2', 'Ceinture 2'],
  ];
  const NOM_EMPLACEMENT = Object.fromEntries(EMPLACEMENTS);
  const FATIGUE = ['Aucun effet', 'Désavantage aux tests de caractéristique', 'Vitesse réduite de moitié',
    'Désavantage aux attaques et aux sauvegardes', 'PV maximum réduits de moitié', 'Vitesse réduite à 0', 'Mort'];
  const PIECES = [['pc', 'PC'], ['pa', 'PA'], ['pe', 'PE'], ['po', 'PO'], ['pp', 'PP']];
  // Cibles possibles d'un effet, dans l'ordre du menu déroulant.
  const CIBLES = [
    ['ca', 'Classe d’armure'], ['init', 'Initiative'], ['vitesse', 'Vitesse (m)'],
    ['pvmax', 'PV maximum'], ['pvniv', 'PV maximum, par niveau'],
    ...CARACS.map(([k, n]) => ['carac.' + k, n + ' (score)']), ...CARACS.map(([k, n]) => ['mini.' + k, n + ' : au moins']),
    ['sauv', 'Toutes les sauvegardes'], ...CARACS.map(([k, n]) => ['sauv.' + k, 'Sauvegarde de ' + n]),
    ['comp', 'Toutes les compétences'], ...COMPETENCES.map(([k, n]) => ['comp.' + k, n]),
    ['attaque', 'Jets d’attaque'], ['degats', 'Dégâts'],
    ['demimaitrise', 'Demi-maîtrise partout (Touche-à-tout)'],
    ['maitrise', 'Bonus de maîtrise'], ['attsort', 'Attaque des sorts'], ['ddsort', 'DD des sorts'],
    ['vitmin', 'Vitesse : au moins (m)'], ['canue', 'CA sans armure ni bouclier'], ['cabase', 'CA de base sans armure'],
    ['casans.con', 'CA sans armure : + Constitution'], ['casans.sag', 'CA sans armure : + Sagesse'],
  ];

  const n = v => { const x = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : 0; };
  const mod = score => Math.floor((n(score) - 10) / 2);
  const signe = v => (v >= 0 ? '+' : '−') + Math.abs(v);
  const niveau = p => (p.classes || []).reduce((t, c) => t + n(c.niveau), 0);
  const maitrise = niv => Math.ceil(Math.max(1, niv) / 4) + 1;
  const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .split(/[^a-z0-9]+/).map(m => m.replace(/[sx]$/, '')).filter(m => m && !['a', 'de', 'd', 'l', 'la', 'le', 'du'].includes(m)).join(' ');

  /* Éléments de bibliothèque attachés à la fiche (race, historique, classes). */
  function origines(p) {
    const o = [];
    if (p.race?.data) o.push({ genre: 'Race', nom: p.race.nom, data: p.race.data, niveau: 99 });
    if (p.historique?.data) o.push({ genre: 'Historique', nom: p.historique.nom, data: p.historique.data, niveau: 99 });
    (p.classes || []).forEach((c, i) => c.data && o.push({ genre: 'Classe', nom: c.nom, data: c.data, niveau: n(c.niveau), rang: i, sousClasse: c.sousClasse }));
    return o;
  }
  function capacites(p) {
    const l = [];
    origines(p).forEach(o => (o.data.capacites || []).forEach((c, i) => {
      if (n(c.niveau) > o.niveau) return;
      if (c.sousClasse && normal(c.sousClasse) !== normal(o.sousClasse)) return;
      l.push({ ...c, id: o.genre + o.nom + i, origine: o.genre + ' : ' + o.nom, auto: true });
    }));
    // Une capacité de classe déjà écrite à la main sur la fiche n'est pas répétée.
    const main = new Set((p.capacites || []).filter(c => /^Classe/.test(c.origine || '')).map(c => normal(c.nom)));
    return l.filter(c => !(/^Classe/.test(c.origine) && main.has(normal(c.nom)))).concat(p.capacites || []);
  }
  const objet = (p, id) => (p.sac || []).find(o => o.id === id);
  function equipes(p) {
    const vus = new Set();
    // Un consommable à la ceinture n'agit pas tant qu'il n'est pas utilisé.
    return Object.entries(p.equip || {}).filter(([s]) => !s.startsWith('ceinture')).map(([, id]) => id).filter(id => id && !vus.has(id) && vus.add(id)).map(id => objet(p, id)).filter(Boolean);
  }
  // Objets qui agissent : portés, ou simplement dans le sac pour ceux qui le permettent.
  function actifs(p) { const l = equipes(p); return l.concat((p.sac || []).filter(o => o.passif && !l.includes(o))); }
  /* Effets donnés par ces objets. Un objet magique sans effet rédigé donne sa description. */
  function pouvoirs(p) {
    return actifs(p).flatMap(o => {
      let l = (o.pouvoirs || []).filter(k => k.nom || k.texte);
      const chiffres = (o.effets || []).filter(e => e.cible);
      if (!l.length && (o.description || chiffres.length) && ((o.rarete || 'commun') !== 'commun' || o.lien || chiffres.length)) l = [{ nom: o.nom, texte: o.description || '' }];
      return l.map((k, i) => ({ nom: k.nom || o.nom, texte: k.texte || '', sorts: (k.sorts || []).filter(s => s.nom), effets: i ? [] : chiffres, objet: o.nom, id: o.id + '|' + i }));
    });
  }
  function effets(p) {
    const l = [];
    const prend = (src, nom) => (src || []).forEach(e => e.cible && l.push({ ...e, val: n(e.val), source: nom }));
    origines(p).forEach(o => prend(o.data.effets, o.nom));
    capacites(p).forEach(c => prend(c.effets, c.nom));
    // Le bonus d'attaque ou de dégâts d'une arme ne vaut que pour elle.
    actifs(p).forEach(o => prend((o.effets || []).map(e => o.categorie === 'arme' && /^(attaque|degats)$/.test(e.cible) ? { ...e, arme: o.id } : e), o.nom));
    return l;
  }
  const fixes = (l, ...cibles) => l.filter(e => cibles.includes(e.cible) && !e.condition && !e.mode);
  const rappels = (l, ...cibles) => l.filter(e => cibles.includes(e.cible) && (e.condition || e.mode));
  const somme = d => d.reduce((t, x) => t + x[1], 0);
  const lignes = l => l.map(e => [e.source, e.val]);

  function calculer(p) {
    const niv = niveau(p), ef = effets(p), pb = maitrise(niv) + somme(lignes(fixes(ef, 'maitrise'))), force = p.forces || {};
    const valeur = (cle, details, rap = []) => {
      const auto = somme(details), f = force[cle];
      const forcee = f !== undefined && f !== null && f !== '';
      return { total: forcee ? n(f) : auto, auto, forcee, details, rappels: rap };
    };
    const scores = {}, mods = {};
    CARACS.forEach(([k]) => { scores[k] = n(p.caracs?.[k] ?? 10) + fixes(ef, 'carac.' + k).reduce((t, e) => t + (n(e.max) ? Math.min(e.val, Math.max(0, n(e.max) - n(p.caracs?.[k] ?? 10) - t)) : e.val), 0); scores[k] = Math.max(scores[k], ...fixes(ef, 'mini.' + k).map(e => e.val)); mods[k] = mod(scores[k]); });

    // Sauvegardes : en multiclassage, seule la première classe donne les siennes.
    const sauvAuto = {}; origines(p).forEach(o => { if (o.genre !== 'Classe' || o.rang === 0) (o.data.sauvegardes || []).forEach(k => sauvAuto[k] = o.nom); });
    const sauv = {};
    CARACS.forEach(([k, nom]) => {
      const m = !!(sauvAuto[k] || p.sauvegardes?.[k]), d = [[nom, mods[k]]];
      if (m) d.push(['Maîtrise', pb]);
      sauv[k] = { ...valeur('sauv.' + k, d.concat(lignes(fixes(ef, 'sauv', 'sauv.' + k))), rappels(ef, 'sauv', 'sauv.' + k)), maitrise: m, donnee: sauvAuto[k] };
    });

    const compAuto = {}; origines(p).forEach(o => { if (o.genre !== 'Classe' || o.rang === 0) (o.data.competences || []).forEach(k => compAuto[k] = o.nom); });
    capacites(p).forEach(c => (c.competences || []).forEach(k => compAuto[k] = c.nom));
    const demi = fixes(ef, 'demimaitrise').length > 0;
    const calcComp = (cle, carac, m, donnee) => {
      const d = [[NOM_CARAC[carac], mods[carac]]];
      if (m) d.push([m > 1 ? 'Maîtrise doublée' : 'Maîtrise', pb * m]);
      else if (demi) d.push(['Demi-maîtrise', Math.floor(pb / 2)]);
      return { ...valeur('comp.' + cle, d.concat(lignes(fixes(ef, 'comp', 'comp.' + cle))), rappels(ef, 'comp', 'comp.' + cle)), maitrise: m, donnee, carac };
    };
    const comp = {};
    COMPETENCES.forEach(([k, , c]) => comp[k] = calcComp(k, c, Math.max(n(p.competences?.[k]), compAuto[k] ? 1 : 0), compAuto[k]));
    const compMaison = (p.compsMaison || []).map((c, i) => ({ nom: c.nom, ...calcComp('maison' + i, c.carac || 'for', n(c.maitrise)) }));

    // Classe d'armure
    const port = equipes(p), armure = port.find(o => o.categorie === 'armure' && n(o.caBase) > 0), bouclier = port.find(o => o.categorie === 'bouclier');
    let dca;
    if (armure) {
      dca = [[armure.nom, n(armure.caBase)]];
      if (armure.typeArmure === 'intermediaire') dca.push(['Dextérité (max 2)', Math.min(2, mods.dex)]);
      else if (armure.typeArmure !== 'lourde') dca.push(['Dextérité', mods.dex]);
    } else {
      dca = [['Base', 10], ['Dextérité', mods.dex]];
      if (fixes(ef, 'casans.con').length) dca.push(['Constitution', mods.con]);
      else if (fixes(ef, 'casans.sag').length && !bouclier) dca.push(['Sagesse', mods.sag]);
      const base = fixes(ef, 'cabase').sort((a, b) => b.val - a.val)[0]; // la meilleure des deux formules
      if (base && base.val + mods.dex > somme(dca)) dca = [[base.source, base.val], ['Dextérité', mods.dex]];
      if (!bouclier) dca.push(...lignes(fixes(ef, 'canue')));
    }
    if (bouclier) dca.push([bouclier.nom, n(bouclier.caBase) || 2]);
    const styles = capacites(p).map(c => normal(c.nom)).filter(x => x.startsWith('style combat'));
    const style = s => styles.some(x => x.includes(s));
    if (armure && style('defense')) dca.push(['Style : Défense', 1]);
    const ca = valeur('ca', dca.concat(lignes(fixes(ef, 'ca'))), rappels(ef, 'ca'));
    const init = valeur('init', [['Dextérité', mods.dex], ...lignes(fixes(ef, 'init'))], rappels(ef, 'init'));
    if (demi) { init.details.push(['Demi-maîtrise', Math.floor(pb / 2)]); init.auto = somme(init.details); if (!init.forcee) init.total = init.auto; }
    const vitesse = valeur('vitesse', [['Base', n(p.vitesse) || n(p.race?.data?.vitesse) || 9], ...lignes(fixes(ef, 'vitesse'))], rappels(ef, 'vitesse'));
    const mini = fixes(ef, 'vitmin').sort((a, b) => b.val - a.val)[0], manque = mini ? mini.val - vitesse.auto : 0;
    if (manque > 0) { vitesse.details.push([mini.source, manque]); vitesse.auto += manque; if (!vitesse.forcee) vitesse.total = vitesse.auto; }
    const passive = valeur('passive', [['Base', 10], ['Perception', comp.perception.total]]);
    const av = ef.find(e => e.cible === 'comp.perception' && e.mode === 'avantage' && !e.condition); // avantage permanent : +5
    if (av) { passive.details.push([av.source + ' (avantage)', 5]); passive.auto += 5; if (!passive.forcee) passive.total = passive.auto; }
    const pvMax = valeur('pvmax', [['Valeur de la fiche', n(p.pvMax)], ...lignes(fixes(ef, 'pvmax')), ...fixes(ef, 'pvniv').map(e => [e.source, e.val * niv])]);

    // Attaques avec les armes équipées
    const conn = maitrises(p).filter(m => m.type === 'Arme').map(m => normal(m.nom));
    const sait = o => {
      if (o.maitrise === 'oui') return true; if (o.maitrise === 'non') return false;
      return [o.nom, o.famille, o.classeArme].map(normal).filter(Boolean).some(x => conn.includes(x));
    };
    const attaques = port.filter(o => o.categorie === 'arme').map(o => {
      const c = o.distance && !o.lancer ? 'dex' : o.finesse ? (mods.dex > mods.for ? 'dex' : 'for') : o.distance ? 'dex' : 'for';
      const m = sait(o), enSecond = p.equip.main2 === o.id && p.equip.main1 !== o.id;
      const da = [[NOM_CARAC[c], mods[c]]]; if (m) da.push(['Maîtrise', pb]); if (n(o.magie)) da.push(['Arme magique', n(o.magie)]);
      const aDistance = o.distance && !o.lancer;
      if (aDistance && style('archerie')) da.push(['Style : Archerie', 2]);
      // Deuxième arme : le modificateur ne s'ajoute aux dégâts que s'il est négatif, sauf style « Combat à deux armes ».
      const dd = [[NOM_CARAC[c], enSecond && !style('deux arme') ? Math.min(0, mods[c]) : mods[c]]];
      // Duel : une seule arme de corps-à-corps, tenue à une main.
      if (style('duel') && !aDistance && !aDeuxMains(p, o) && !port.some(x => x.categorie === 'arme' && x.id !== o.id && (p.equip.main1 === x.id || p.equip.main2 === x.id))) dd.push(['Style : Duel', 2]); if (n(o.magie)) dd.push(['Arme magique', n(o.magie)]);
      const bonus = somme(da) + somme(lignes(fixes(ef, 'attaque').filter(e => !e.arme || e.arme === o.id))), bd = somme(dd) + somme(lignes(fixes(ef, 'degats').filter(e => !e.arme || e.arme === o.id)));
      const deuxMains = aDeuxMains(p, o), libre = !o.deuxMains || !p.equip.main2;
      const de = deuxMains && o.degats2 ? o.degats2 : (o.degats || '');
      return { id: o.id, nom: o.nom, bonus, maitrise: m, degats: de ? de + (bd ? ' ' + signe(bd).replace(/(.)/, '$1 ') : '') : '', de, bonusDegats: bd,
        type: o.typeDegats || '', enSecond, note: deuxMains ? 'à deux mains' + (libre ? '' : ', autre main à libérer pour tirer') : '', portee: o.portee || '', rappels: rappels(ef, 'attaque', 'degats').filter(e => !e.arme || e.arme === o.id) };
    });

    const pieces = PIECES.reduce((t, [k]) => t + n(p.monnaie?.[k]), 0);
    const poidsObjets = (p.sac || []).reduce((t, o) => t + n(o.poids) * n(o.qte ?? 1), 0);
    const arr = x => Math.round(x * 100) / 100;
    const poids = { objets: arr(poidsObjets), pieces: arr(pieces / 100), total: arr(poidsObjets + pieces / 100), max: arr(scores.for * 7.5) };
    poids.trop = poids.total > poids.max;
    return { niveau: niv, pb, scores, mods, sauv, comp, compMaison, ca, init, vitesse, passive, pvMax, attaques, poids, effets: ef };
  }

  function maitrises(p) {
    const l = [];
    origines(p).forEach(o => ((o.rang > 0 && o.data.maitrisesMulti) || o.data.maitrises || []).forEach(m => m.nom && l.push({ ...m, donnee: o.nom })));
    actifs(p).forEach(o => (o.maitrises || []).forEach(m => m.nom && l.push({ ...m, donnee: o.nom })));
    return l.concat((p.maitrises || []).map((m, i) => ({ ...m, i })));
  }
  // PV conseillés : dé maximum au premier niveau, moyenne arrondie au-dessus ensuite.
  function pvConseilles(p) {
    const con = calculer(p).mods.con; let t = 0, premier = true;
    (p.classes || []).forEach(c => { const de = n(c.de) || 8; for (let i = 0; i < n(c.niveau); i++) { t += Math.max(1, (premier ? de : de / 2 + 1) + con); premier = false; } });
    return t;
  }

  /* Sorts : DD de sauvegarde et bonus d'attaque. La caractéristique vient de la classe, sauf choix sur la fiche. */
  const caracClasse = p => (p.classes || []).map(c => c.data?.incantation).find(Boolean) || '';
  function incantation(p, c = calculer(p)) {
    const k = p.incantation || caracClasse(p); if (!k) return { carac: '', mod: 0 };
    const plus = x => somme(lignes(fixes(c.effets, x)));
    return { carac: k, mod: c.mods[k], dd: 8 + c.pb + c.mods[k] + plus('ddsort'), attaque: c.pb + c.mods[k] + plus('attsort'), rappels: rappels(c.effets, 'ddsort', 'attsort') };
  }
  /* Sorts préparés : limite de la règle selon la classe, sauf nombre choisi sur la fiche. 0 : la classe ne prépare pas ses sorts. */
  const PREPARE = { druide: ['sag', 1], clerc: ['sag', 1], magicien: ['int', 1], artificier: ['int', 2], paladin: ['cha', 2] };
  const reglePrep = (p, c = calculer(p)) => (p.classes || []).reduce((t, k) => { const r = PREPARE[(k.nom || '').trim().toLowerCase()]; return t + (r && n(k.niveau) ? Math.max(1, c.mods[r[0]] + Math.floor(n(k.niveau) / r[1])) : 0); }, 0);
  const limitePrep = (p, c) => n(p.prepMax) || reglePrep(p, c);
  const prepares = p => p.sorts.filter(s => s.prepare && !s.toujours && n(s.niveau)).length;
  const restants = (p, niv) => { const e = p.emplSorts?.[niv]; return Math.max(0, n(e?.max) - n(e?.use)); };
  function depenser(p, niv) { if (restants(p, niv) < 1) return false; p.emplSorts[niv].use = n(p.emplSorts[niv].use) + 1; return true; }
  const rendreSorts = p => Object.values(p.emplSorts || {}).forEach(e => { e.use = 0; });

  /* Équipement */
  function peutAller(o, slot) {
    const e = o.emplacements || [];
    if (slot.startsWith('ceinture')) return o.categorie === 'consommable';
    return slot.startsWith('anneau') ? e.includes('anneau') : e.includes(slot);
  }
  // Arme polyvalente (deux valeurs de dégâts) : à deux mains tant que l'autre main est libre, sauf si le joueur choisit une main (o.mains = 1).
  const polyvalente = o => !!o?.degats2 && !o.deuxMains;
  function aDeuxMains(p, o) {
    if (!o) return false; if (o.deuxMains) return true;
    return polyvalente(o) && p.equip?.main1 === o.id && !p.equip.main2 && n(o.mains) !== 1;
  }
  // Une vraie arme à deux mains occupe aussi la main secondaire.
  const mainPrise = p => { const o = objet(p, p.equip?.main1); return o?.deuxMains ? o : null; };
  function tenir(p, id, mains) {
    const o = objet(p, id); if (!polyvalente(o)) return false;
    o.mains = n(mains) === 2 ? 2 : 1; if (o.mains === 2 && p.equip?.main1 === id) p.equip.main2 = null;
    return true;
  }
  function equiper(p, id, slot) {
    const o = objet(p, id); if (!o || !peutAller(o, slot)) return false;
    p.equip = p.equip || {};
    if (slot === 'main2' && (o.deuxMains || (p.equip.main1 !== id && mainPrise(p)))) return false;
    retirer(p, id);
    if (o.deuxMains && slot === 'main1') p.equip.main2 = null;
    p.equip[slot] = id;
    return true;
  }
  // Case cochée dans le sac : place l'objet au premier endroit libre, sinon prend la place du premier.
  function placer(p, id) {
    const o = objet(p, id), l = o ? EMPLACEMENTS.map(x => x[0]).filter(s => peutAller(o, s)) : [], s = l.find(x => !p.equip?.[x] && !(x === 'main2' && l.includes('main1'))) || l[0];
    return !!s && equiper(p, id, s);
  }
  function retirer(p, id) { Object.keys(p.equip || {}).forEach(s => { if (p.equip[s] === id) p.equip[s] = null; }); }

  /* Repos */
  /* Faim (D&D 5) : on tient 3 jours + modificateur de Constitution (1 au moins). Chaque jour au-delà donne 1 niveau de fatigue.
     Une demi-ration compte pour un demi-jour sans manger, un vrai repas remet le compte à zéro. */
  const limiteFaim = p => Math.max(1, 3 + calculer(p).mods.con);
  function faimApres(p, manque) {
    const faim = manque > 0 ? Math.round((n(p.faim) + manque) * 100) / 100 : 0, limite = limiteFaim(p);
    return { faim, limite, fatigue: faim > limite ? 1 : 0 };
  }
  // « manque » : part de ration qui a manqué, de 0 (bien mangé) à 1 (rien mangé). La fatigue ne baisse que si on a mangé.
  function reposLong(p, manque = 0) {
    const f = faimApres(p, manque); p.faim = f.faim;
    p.fatigue = manque > 0 ? Math.min(6, n(p.fatigue) + f.fatigue) : Math.max(0, n(p.fatigue) - 1);
    const r = calculer(p); p.pv = r.pvMax.total; p.pvTemp = 0; p.mort = { s: 0, e: 0 };
    p.dvUtilises = Math.max(0, n(p.dvUtilises) - Math.max(1, Math.floor(r.niveau / 2)));
    (p.compteurs || []).forEach(c => { if (c.recharge && n(c.max)) c.val = n(c.max); });
    rendreSorts(p);
  }
  /* Nourriture : 1 ration par personnage et par repos long. */
  const RATION = 1, arrondi = x => Math.round(x * 100) / 100;
  const vivres = p => p.sac.filter(o => o.categorie === 'nourriture' && n(o.rations) > 0 && n(o.qte) > 0);
  const totalRations = (p, choix) => arrondi(vivres(p).reduce((t, o) => t + n(o.rations) * (choix ? Math.min(n(choix[o.id]), n(o.qte)) : n(o.qte)), 0));
  // Propose le repas d'un groupe : chacun mange d'abord dans son sac, les autres complètent, puis le surplus est retiré.
  function repas(persos) {
    const petit = (a, b) => n(a.rations) - n(b.rations), tout = persos.flatMap(vivres).sort(petit), besoin = arrondi(persos.length * RATION), choix = {}; let t = 0;
    const prendre = (l, but) => { let eu = 0; l.forEach(o => { while (eu < but && n(choix[o.id]) < n(o.qte)) { choix[o.id] = n(choix[o.id]) + 1; eu = arrondi(eu + n(o.rations)); } }); t = arrondi(t + eu); };
    persos.forEach(p => prendre(vivres(p).sort(petit), RATION));
    if (t < besoin) prendre(tout, arrondi(besoin - t));
    tout.forEach(o => { while (choix[o.id] && arrondi(t - n(o.rations)) >= besoin) { choix[o.id]--; t = arrondi(t - n(o.rations)); } });
    return choix;
  }
  const rationsGroupe = (persos, choix) => arrondi(persos.reduce((t, p) => t + totalRations(p, choix), 0));
  // Retire du sac ce qui est mangé et renvoie de quoi le remettre.
  function manger(p, choix) {
    const pris = vivres(p).filter(o => n(choix[o.id])).map(o => ({ o: JSON.parse(JSON.stringify(o)), nb: Math.min(n(choix[o.id]), n(o.qte)) }));
    pris.forEach(({ o, nb }) => { const x = objet(p, o.id); x.qte = n(x.qte) - nb; if (x.qte < 1) p.sac = p.sac.filter(y => y !== x); });
    return pris;
  }
  function rendreRepas(p, pris) { pris.forEach(({ o, nb }) => { const x = objet(p, o.id); if (x) x.qte = n(x.qte) + nb; else p.sac.push({ ...o, qte: nb }); }); }
  function reposCourt(p) { if (p.emplCourt) rendreSorts(p); (p.compteurs || []).forEach(c => { if (c.recharge === 'court' && n(c.max)) c.val = n(c.max); }); }

  /* Dés. alea(max) renvoie 1..max ; remplaçable pour les tests. */
  const hasard = max => { const t = new Uint32Array(1), lim = Math.floor(2 ** 32 / max) * max; do crypto.getRandomValues(t); while (t[0] >= lim); return t[0] % max + 1; };
  function lancer({ nb = 1, faces = 20, bonus = 0, mode = '' }, alea = hasard) {
    if (faces === 20 && nb === 1 && mode) {
      const a = alea(20), b = alea(20), g = mode === 'avantage' ? Math.max(a, b) : Math.min(a, b);
      return { des: [a, b], garde: g, total: g + bonus, bonus };
    }
    const des = Array.from({ length: nb }, () => alea(faces));
    return { des, garde: des.reduce((x, y) => x + y, 0), total: des.reduce((x, y) => x + y, 0) + bonus, bonus };
  }
  function lireDes(t) { const m = /^\s*(\d*)\s*d\s*(\d+)/i.exec(t || ''); return m ? { nb: Math.min(100, n(m[1]) || 1), faces: n(m[2]) } : null; }

  // « 3d4 + 3 » : dés et bonus fixe.
  function formule(t) { const d = lireDes(t); if (!d) return null; const m = /([+\-−])\s*(\d+)\s*$/.exec(t); return { ...d, bonus: m ? n(m[2]) * (m[1] === '+' ? 1 : -1) : 0 }; }

  // Dés d'un sort selon l'emplacement dépensé, ou selon le niveau du personnage pour un tour de magie (5, 11, 17).
  function desSort(p, s, emplacement) {
    const d = formule(s.degats), plus = formule(s.parNiveau); if (!d || !plus || plus.faces !== d.faces) return d;
    const fois = n(s.niveau) ? Math.max(0, n(emplacement || s.niveau) - n(s.niveau)) : [5, 11, 17].filter(x => niveau(p) >= x).length;
    return { ...d, nb: d.nb + fois * plus.nb, bonus: d.bonus + fois * plus.bonus };
  }

  // Expérience totale demandée pour les niveaux 1 à 20 (D&D 5).
  const XP_NIVEAUX = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
  const peutMonter = p => { const niv = (p.classes || []).reduce((t, k) => t + (Number(k.niveau) || 0), 0); return niv < 20 && (Number(p.xp) || 0) >= XP_NIVEAUX[niv]; };
  return { XP_NIVEAUX, peutMonter, reglePrep, limitePrep, prepares, rationsGroupe, RATION, vivres, totalRations, repas, manger, rendreRepas, limiteFaim, faimApres, placer, polyvalente, aDeuxMains, mainPrise, tenir, desSort, caracClasse, incantation, restants, depenser, formule, CARACS, NOM_CARAC, COMPETENCES, EMPLACEMENTS, NOM_EMPLACEMENT, FATIGUE, PIECES, CIBLES, n, mod, signe, niveau, maitrise, normal,
    capacites, maitrises, equipes, pouvoirs, objet, calculer, pvConseilles, peutAller, equiper, retirer, reposLong, reposCourt, lancer, lireDes };
})();
