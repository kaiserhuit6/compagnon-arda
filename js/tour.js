/* Règles du tour de combat (D&D 5) : une action, une action bonus, une réaction, un déplacement. Ce fichier ne connaît pas l'écran.
   Le tour est celui du compteur de rencontre du meneur (rencontre.js) ; les joueurs en reçoivent « publique() », rangé dans etat.jeu.tour.
   Ce qu'un personnage a dépensé est sur sa fiche : p.tour = { cle, a, b, r, att, batt, plus, foncer, arme, charge, sb, sa }. Le déplacement est compté sur son pion (pion.fait), par l'appareil du meneur.
   Le meneur n'est jamais bloqué. Hors combat, ou pour un personnage absent de l'ordre de jeu, rien n'est compté. */
const Tour = (() => {
  const D = Donnees, R = Regles, n = R.n;
  const BASES = [['foncer', 'Foncer', 'Double ton déplacement pour ce tour.'], ['desengager', 'Se désengager', 'Ton déplacement ne provoque pas d’attaque d’opportunité jusqu’à la fin du tour.'], ['esquiver', 'Esquiver', 'Jusqu’à ton prochain tour, les attaques contre toi ont un désavantage si tu vois l’attaquant, et tu as l’avantage aux sauvegardes de Dextérité.'], ['aider', 'Aider', 'Un allié a l’avantage à son prochain test, ou à sa prochaine attaque contre un ennemi à 1,5 m de toi.'], ['cacher', 'Se cacher', 'Test de Dextérité (Discrétion) pour disparaître à la vue.'], ['pret', 'Se tenir prêt', 'Choisis un déclencheur et une action : tu la feras avec ta réaction avant ton prochain tour.'], ['chercher', 'Chercher', 'Test de Sagesse (Perception) ou d’Intelligence (Investigation).']];
  const BLOQUE = { neutralise: 'neutralisé', etourdi: 'étourdi', paralyse: 'paralysé', petrifie: 'pétrifié', inconscient: 'inconscient' };
  const etats = p => (p.etats || []).map(e => e.id || e);
  function la() {
    if (Ligne.joueur) { const t = D.etat.jeu?.tour; return t?.cle && Ligne.meneurLa ? t : null; }
    const E = D.etat.rencontre, l = E?.tour && E.lignes.find(x => x.id === E.tour); if (!l) return null;
    return { cle: `${E.id || 'x'}|${E.round}|${E.tour}`, round: E.round, qui: l.perso || '', nom: l.perso ? D.etat.persos.find(p => p.id === l.perso)?.nom || l.nom : l.nom, pj: E.lignes.filter(x => x.perso && x.init !== null).map(x => x.perso) };
  }
  // Une créature n'est nommée que si les joueurs connaissent déjà son nom. L'identifiant de sa ligne n'en dit rien.
  const publique = connu => { const t = la(); return t ? { type: 'jeu', ...t, nom: t.qui ? t.nom : connu || '' } : undefined; };
  const joue = p => { const t = la(); return !t || !t.pj.includes(p.id) ? null : t; }; // le combat, si ce personnage y est
  const sonTour = p => { const t = joue(p); return !t || t.qui === p.id; };
  const neuf = cle => ({ cle, a: 0, b: 0, r: 0, att: 0, batt: 0, plus: 0, foncer: 0, arme: false, charge: false, sb: false, sa: false });
  // Tout revient au début de son propre tour, la réaction aussi.
  function eco(p) {
    const t = joue(p); if (!t) return null; const c = t.cle.split('|')[0], e = p.tour;
    if (t.qui === p.id) return e?.cle === t.cle ? e : neuf(t.cle);
    return e?.cle?.split('|')[0] === c ? e : neuf(c + '|0|');
  }
  const incapable = p => { if (n(p.pv) < 1) return 'Tu es à terre'; const e = etats(p).find(x => BLOQUE[x]); return e ? 'Tu es ' + BLOQUE[e] : ''; };
  const nivDe = (p, nom) => (p.classes || []).filter(c => R.normal(c.nom) === nom).reduce((t, c) => t + n(c.niveau), 0), texte = k => k.texte || k.description || '';
  // Nom sans accent ni majuscule, mots de liaison gardés (Regles.normal les retire).
  const nu = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/’/g, "'").trim();
  const capa = (p, re) => R.capacites(p).find(k => re.test(nu(k.nom)));
  /* Attaques d'une même action. Guerrier : 2 au niveau 5, 3 au 11, 4 au 20. Pour les autres, maison comprises, c'est la capacité qui le dit (« attaquer deux fois »).
     Deux « Attaque supplémentaire » de classes différentes ne s'additionnent pas (règle du multiclassage). */
  function attaques(p) {
    const g = nivDe(p, 'guerrier'); if (g >= 11) return g >= 20 ? 4 : 3;
    return g >= 5 || R.capacites(p).some(k => /^attaque supplementaire/.test(nu(k.nom)) || /attaquer deux fois/i.test(texte(k))) ? 2 : 1;
  }
  /* Utilisations limitées : { nom du compteur, max, recharge, nb dépensé }, ou null. Le compteur est celui de la fiche ; il est créé plein au premier usage s'il manque. */
  function reserve(p, k) {
    const m = nu(k.nom), cha = () => Math.max(1, n(R.calculer(p).mods.cha)), b = nivDe(p, 'barbare'), g = nivDe(p, 'guerrier');
    if (/^(fougue|sursaut d'activite)/.test(m)) return { nom: k.nom, max: g >= 17 ? 2 : 1, recharge: 'court', nb: 1 };
    if (/^second souffle/.test(m)) return { nom: k.nom, max: 1, recharge: 'court', nb: 1 };
    if (m === 'rage' && b && b < 20) return { nom: 'Rage', max: b >= 17 ? 6 : b >= 12 ? 5 : b >= 6 ? 4 : b >= 3 ? 3 : 2, recharge: 'long', nb: 1 };
    if (/^inspiration bardique/.test(m)) return { nom: k.nom, max: cha(), recharge: nivDe(p, 'barde') >= 5 ? 'court' : 'long', nb: 1 };
    if (/^faveur du protecteur/.test(m)) return { nom: k.nom, max: cha(), recharge: 'court', nb: 1 };
    const x = /dépens\S* (\d+) points? de (ki|sorcellerie)/i.exec(texte(k)); return x ? points(x[2].toLowerCase(), n(x[1])) : null;
  }
  const points = (de, nb) => ({ nom: 'Points de ' + de, max: 0, recharge: de === 'ki' ? 'court' : 'long', nb });
  const compteur = (p, r) => (p.compteurs || []).find(c => nu(c.nom) === nu(r.nom)), reste = (p, r) => { const c = compteur(p, r); return c ? n(c.val) : r.max; };
  /* Actions de base qu'une capacité permet de faire en action bonus. */
  const SOUPLES = [[/^ruse$/, ['foncer', 'desengager', 'cacher']], [/^disparition$/, ['cacher']], [/^defense patiente$/, ['esquiver'], 1], [/^(deplacement aerien|pas du vent)$/, ['foncer', 'desengager'], 1], [/^phalange$/, ['aider']]];
  const souples = p => SOUPLES.flatMap(([re, l, ki]) => { const k = capa(p, re); return k ? l.map(b => ({ base: b, nom: k.nom, ki })) : []; }).filter((x, i, t) => t.findIndex(y => y.base === x.base && !!y.ki === !!x.ki) === i);
  // Une capacité qui n'est qu'un choix du menu « Actions » : l'utiliser seule ne coûterait rien et ne ferait rien.
  const parActions = k => SOUPLES.some(([re]) => re.test(nu(k.nom))) || /^(arts martiaux|deluge de coups|attaque supplementaire)/.test(nu(k.nom));
  /* Coup à mains nues : 1 + Force. Moine : dé d'arts martiaux, Force ou Dextérité. « quoi » : a action, b bonus des arts martiaux, k déluge de coups (2 coups, 1 ki). */
  function poing(p, quoi) {
    const c = R.calculer(p), mo = nivDe(p, 'moine'), arts = !!capa(p, /^arts martiaux/); if (quoi === 'b' && !arts || quoi === 'k' && !capa(p, /^deluge de coups/)) return null;
    const v = arts ? Math.max(c.mods.for, c.mods.dex) : c.mods.for, de = arts ? '1d' + (mo >= 17 ? 10 : mo >= 11 ? 8 : mo >= 5 ? 6 : 4) : '';
    return { a: { bonus: v + c.pb, de, bonusDegats: v + (arts ? 0 : 1), type: 'contondants', degats: '' }, cout: quoi === 'a' ? { k: 'a', att: true } : { k: 'b', att: true, second: true, coups: quoi === 'k' ? 2 : 1, ...(quoi === 'k' ? { res: points('ki', 1) } : {}) } };
  }
  // Capacités qui donnent une attaque d'arme en action bonus (Frénésie, Posture défensive...). Leur condition reste à respecter par le joueur.
  const attaqueBonus = p => R.capacites(p).filter(k => !parActions(k) && /action bonus/i.test(texte(k)) && /(porter|faire|effectuer|exécuter) (une |un )?(unique |seule )?attaque(?! de griffe)/i.test(texte(k)));
  const sortVif = p => !!capa(p, /sort accelere/);
  // Attaque sournoise : nombre de d6. Roublard : la moitié du niveau, arrondie au-dessus ; classe maison : ce que dit la capacité.
  const sournoise = p => { const k = capa(p, /^attaque sournoise/); return k ? Math.max(Math.ceil(nivDe(p, 'roublard') / 2), n(/(\d+)d6/.exec(texte(k))?.[1])) : 0; };
  /* Ce que coûte une action. k : a action, b bonus, r réaction, x trop long ; rien si c'est gratuit. */
  const coutSort = s => { const t = s.incantation || ''; return { k: /action bonus/i.test(t) ? 'b' : /réaction/i.test(t) ? 'r' : /minute|heure|jour/i.test(t) ? 'x' : 'a', sort: true, niv: n(s.niveau) }; };
  const coutAttaque = (a, o) => a?.enSecond ? { k: 'b', second: true } : { k: 'a', att: true, charge: /chargement/i.test(o?.proprietes || '') };
  function coutCapa(k, p) {
    const t = texte(k), res = reserve(p, k) || undefined; if (/^(fougue|sursaut d'activite)/.test(nu(k.nom))) return { k: '', plus: 1, res }; if (parActions(k)) return { k: '' };
    return { res, k: /action bonus/i.test(t) ? 'b' : /(votre|ta|une) réaction/i.test(t) ? 'r' : /(par|avec|comme|utiliser|utilisant|prendre|dépenser|effectuer|consacrer) (une|votre) action\b/i.test(t) ? 'a' : '' };
  }
  const coutObjet = o => o.categorie === 'consommable' ? { k: 'b' } : { k: '' }; // potion en action bonus, comme dans Baldur's Gate 3
  // '' si c'est permis, sinon la raison.
  function manque(p, c) {
    if (!Ligne.joueur || !c) return ''; const t = joue(p), suite = t && c.coups > 1 && eco(p).batt > 0;
    if (c.res && !suite && reste(p, c.res) < c.res.nb) return c.res.max ? 'Plus d’utilisation avant un repos' + (c.res.recharge === 'court' ? '' : ' long') : `Pas assez de ${c.res.nom.toLowerCase()}`;
    if (!t || !c.k && !c.plus) return ''; const e = eco(p), non = incapable(p); if (non) return non;
    if (c.k === 'r') return e.r ? 'Réaction déjà utilisée' : '';
    if (t.qui !== p.id) return 'Ce n’est pas ton tour';
    if (c.plus) return e.plus ? 'Une seule fois par tour' : '';
    if (c.k === 'x') return 'Trop long à lancer en combat';
    if (c.k === 'b') return suite ? '' : e.b ? 'Action bonus déjà utilisée' : c.second && !e.arme ? 'Attaque d’abord avec ton action' : c.sort && e.sa ? 'Pas de sort bonus après un sort à emplacement' : '';
    if (c.k === 'a') return c.att && e.att > 0 ? c.charge && e.charge ? 'Arme à recharger : un seul tir par action' : '' : e.a > e.plus ? 'Action déjà utilisée' : c.sort && c.niv && e.sb ? 'Après un sort bonus, seulement un tour de magie' : '';
    return '';
  }
  // Dépense et renvoie de quoi annuler. À n'appeler que si « manque » ne dit rien.
  function payer(p, c) {
    if (!Ligne.joueur || !c) return () => {};
    const e0 = (c.k || c.plus) && eco(p) || null, suite = e0 && c.coups > 1 && e0.batt > 0; let rend = () => {};
    if (c.res && !suite) { let r = compteur(p, c.res); if (!r) (p.compteurs = p.compteurs || []).push(r = { nom: c.res.nom, val: c.res.max, max: c.res.max, recharge: c.res.recharge }); r.val = n(r.val) - c.res.nb; rend = () => { const x = compteur(p, c.res); if (x) x.val = n(x.val) + c.res.nb; }; }
    if (!e0) return rend;
    const avant = p.tour, e = { ...e0 };
    if (c.plus) e.plus += c.plus; if (c.k === 'r') e.r = 1;
    if (c.k === 'b') { if (suite) e.batt--; else { e.b = 1; e.batt = n(c.coups || 1) - 1; } if (c.sort) e.sb = true; }
    if (c.k === 'a') { if (c.att && e.att > 0) e.att--; else { e.a++; e.att = c.att ? attaques(p) - 1 : 0; e.charge = false; } if (c.att) e.arme = true; if (c.charge) e.charge = true; if (c.sort && c.niv) e.sa = true; }
    if (c.foncer) e.foncer++;
    p.tour = e; return () => { rend(); if (p.tour === e) p.tour = avant; };
  }
  /* Déplacement en mètres : { total, fait, reste }, ou null hors combat. */
  function marche(p, pion) {
    const t = joue(p); if (!t) return null; const e = eco(p), arret = incapable(p) || etats(p).some(x => x === 'entrave' || x === 'empoigne');
    const total = arret ? 0 : n(R.calculer(p).vitesse.total) * (1 + n(e.foncer)), fait = t.qui === p.id && pion?.fait?.cle === t.cle ? n(pion.fait.m) : 0;
    return { total, fait, reste: t.qui === p.id ? Math.max(0, Math.round((total - fait) * 100) / 100) : 0 };
  }
  // Un joueur dit qu'il a fini ; l'appareil du meneur passe au suivant.
  const finir = p => { const t = joue(p); if (!t || t.qui !== p.id) return false; const id = 'fin:' + p.id; D.etat.tableau = [...D.etat.tableau.filter(x => x.id !== id), { id, t: 'fin', cle: t.cle }]; return true; };
  function relever() {
    const l = D.etat.tableau.filter(d => d.t === 'fin'); if (Ligne.joueur || !l.length) return null; const dits = [];
    D.etat.tableau = D.etat.tableau.filter(d => d.t !== 'fin');
    l.forEach(d => { const t = la(); if (!t || d.cle !== t.cle || d.id !== 'fin:' + t.qui) return; Rencontre.avancer(1); dits.push(`${t.nom} a fini. À ${la()?.nom || 'la suite'}`); });
    return dits;
  }
  return { souples, parActions, poing, attaqueBonus, sortVif, sournoise, points, reste, BASES, la, publique, joue, sonTour, eco, incapable, attaques, coutSort, coutAttaque, coutCapa, coutObjet, manque, payer, marche, finir, relever };
})();
