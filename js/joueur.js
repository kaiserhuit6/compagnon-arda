/* Écran du joueur : la carte au centre, des fenêtres, une barre d'action, le chat (validé par le MJ sur maquette le 30 décembre 2026).
   Une action est une clé (« att|id », « sort|id »...) relue sur la fiche à chaque fois : jamais un chiffre copié.
   Rien n'est décidé ici : un coup part en demande, l'appareil du meneur le juge (Jeu.relever). Les règles du tour sont dans tour.js. */
const Joueur = o => {
  const { D, R, h, n, S, ui, btn, E, dire, maj, dessiner, noter, annoncer, blocs, sortNomme, idCapa, tous } = o, A = o.A, $ = s => document.querySelector(s);
  const TEL = () => innerWidth <= 640, ETROIT = () => innerWidth <= 1000, M = 1.5, TOUCHE = matchMedia('(hover:none)').matches;
  let fens = [], z = 20, choisi = '', cherche = '', place = '', caseVisee = 0, regle = false, tri = 'tout', chat = !ETROIT(), dernierChat = '', vuChat = '', dernierTour = '', demandes = {};
  const actif = () => Ligne.joueur && D.etat.persos.length > 0 && Ligne.etat !== 'refuse' && (['jeu', 'tableau', 'atlas'].includes(o.route().vue) || o.route().vue === 'perso' && D.etat.persos.some(p => p.id === o.route().id));
  const moi = () => D.etat.persos.find(p => p.id === o.route().id) || D.etat.persos.find(p => p.id === ui.moi) || D.etat.persos[0];
  const m = v => String(Math.round(v * 10) / 10).replace('.', ',') + ' m';

  /* ---------- Lire une action ---------- */
  const metres = t => { const x = /(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?\s*m/.exec(t || ''); return x ? [n(x[1]), n(x[2]) || n(x[1])] : null; };
  const soigne = s => /PV/.test(s.typeDegats || '') && !/temporaire/i.test(s.typeDegats), blesse = s => !!s.degats && !/PV|jet|test/.test(s.typeDegats || '');
  function zoneDe(s) { // forme et taille, lues dans la portée puis dans la description
    if (s.attaque || soigne(s)) return null; const t = (s.portee || '') + ' . ' + (s.description || ''), X = '(\\d+(?:[.,]\\d+)?) ?m', f = r => { const x = new RegExp(r, 'i').exec(t); return x && n(x[1]); }; let v;
    if ((v = f('cône de ' + X))) return { f: 'cone', m: v }; if ((v = f('(?:cube|carré) de ' + X))) return { f: 'cube', m: v };
    if ((v = f('(?:sphère|cylindre|globe|dôme|hémisphère)[^.]{0,30}?' + X + 'ètres de rayon') || f('(?:sphère|cylindre)[^.]{0,20}rayon de ' + X))) return { f: 'cercle', m: v };
    if (!blesse(s) && !s.sauvegarde) return null;
    if ((v = f('ligne[^.]{0,30}? ' + X))) return { f: 'ligne', m: v }; if ((v = f(X + 'ètres de rayon') || f('rayon de ' + X))) return { f: 'cercle', m: v }; return null;
  }
  const porteeSort = s => /personnelle/i.test(s.portee || '') ? [0, 0] : /contact/i.test(s.portee || '') ? [M, M] : (x => x && [x[0], x[0]])(metres(s.portee));
  function lireSort(p, s, plus) {
    const zone = zoneDe(s), portee = porteeSort(s); return { nom: s.nom, img: Images.de(s, 'sort'), s, zone, soi: /personnelle/i.test(s.portee || ''), portee: portee || [0, 0], loin: !!s.attaque && !!portee && portee[0] > M, cible: soigne(s) ? 'ami' : blesse(s) || s.sauvegarde || s.attaque ? 'ennemi' : 'ami', viser: !zone && !!portee && portee[0] > 0,
      cout: Tour.coutSort(s), dit: [n(s.niveau) ? 'Niveau ' + s.niveau : 'Tour de magie', s.portee, s.degats && `${s.degats} ${s.typeDegats || ''}`].filter(Boolean).join(' · '), ...plus };
  }
  function lire(cle, niveau) {
    const p = moi(), [t, v, w] = String(cle).split('|'), c = R.calculer(p);
    if (t === 'init') return { nom: 'Initiative', gros: S(c.init.total), jet: c.init.total };
    if (t === 'comp') { const k = R.COMPETENCES.find(x => x[0] === v); return k && { nom: k[1], gros: S(c.comp[v].total), jet: c.comp[v].total, sous: 'Compétence' }; }
    if (t === 'car') return R.NOM_CARAC[v] && { nom: R.NOM_CARAC[v], gros: S(c.mods[v]), jet: c.mods[v], sous: 'Test' };
    if (t === 'sauv') return R.NOM_CARAC[v] && { nom: 'Sauvegarde : ' + R.NOM_CARAC[v], gros: S(c.sauv[v].total), jet: c.sauv[v].total, sous: 'Sauvegarde' };
    if (t === 'jet') return { nom: v, gros: v, petit: true, libre: true };
    if (t === 'base') { const b = Tour.BASES.find(x => x[0] === v); return b && { nom: b[1], gros: b[1].slice(0, 2), dit: b[2], base: v, cout: { k: w || 'a', ...(v === 'foncer' ? { foncer: 1 } : {}), ...(w === 'k' ? { k: 'b', res: Tour.points('ki', 1) } : {}) } }; }
    if (t === 'poing') { const x = Tour.poing(p, v), nb = Tour.eco(p)?.batt; return x && { nom: { a: 'Coup à mains nues', b: 'Coup bonus (arts martiaux)', k: 'Déluge de coups' + (nb ? ` (${nb} restant)` : '') }[v], gros: 'Poing', petit: true, coin: S(x.a.bonus), a: x.a, portee: [M, M], loin: false, cible: 'ennemi', viser: true, cout: x.cout, dit: `Attaque ${S(x.a.bonus)}, dégâts ${x.a.de ? x.a.de + ' ' : ''}${S(x.a.bonusDegats)} contondants${v === 'k' ? '. Deux coups pour 1 point de ki' : ''}` }; }
    if (t === 'att') {
      const x = R.objet(p, v); if (!x) return null; const a = c.attaques.find(y => y.id === v), portee = metres(x.portee), loin = !!(x.distance && portee), allonge = /allonge/i.test([x.proprietes, x.description].join(' ')) ? 2 * M : M;
      return { nom: x.nom.replace(/[«»]/g, '').trim(), img: Images.de(x), coin: a ? S(a.bonus) : '', a, o: x, portee: loin ? portee : [allonge, allonge], loin, cible: 'ennemi', viser: true, gris: a ? '' : 'Arme rangée : équipe-la d’abord', cout: Tour.coutAttaque(a, x), dit: a ? `Attaque ${S(a.bonus)}, dégâts ${a.degats} ${a.type}` : '' };
    }
    if (t === 'sort') {
      const s = p.sorts.find(x => x.id === v); if (!s) return null; const niv = n(s.niveau), prep = R.limitePrep(p, c), rituel = niveau === 'rituel', lance = !niv || rituel ? 0 : n(niveau) || o.premierEmplacement(p, s) || 0;
      return lireSort(p, s, { coin: niv ? 'N' + niv : '', niv, lance, rituel, ...(rituel ? { cout: { k: 'x' } } : {}), gris: niv && prep && !s.prepare && !s.toujours && !rituel ? 'Sort non préparé' : niv && !rituel && !(lance && R.restants(p, lance)) ? 'Plus d’emplacement' : '' });
    }
    if (t === 'pouv') { const j = n(String(cle).slice(cle.lastIndexOf('|') + 1)), id = cle.slice(5, cle.lastIndexOf('|')), k = R.pouvoirs(p).find(x => x.id === id), x = k?.sorts[j], s = x && sortNomme(x.nom); return !x ? null : s ? lireSort(p, s, { coin: 'Objet', niv: 0, parObjet: k.objet, dd: n(x.dd), lance: ui.nivs[id + '|' + j] || n(x.niv) || n(s.niveau) }) : { nom: x.nom, img: Images.de({ nom: x.nom }, 'sort'), k: { nom: x.nom, origine: 'Sort donné par : ' + k.objet, texte: k.texte }, dit: k.texte, cout: { k: 'a' } }; }
    if (t === 'obj') { const x = R.objet(p, v); return x && { nom: x.nom, img: Images.de(x), coin: n(x.qte) > 1 ? '×' + x.qte : '', o: x, dit: x.description, cout: Tour.coutObjet(x) }; }
    if (t === 'capa') { const id = cle.slice(5), k = R.capacites(p).find(x => idCapa(x) === id); return k && { nom: k.nom, img: Images.de(k, 'capacite'), k, dit: k.texte || k.description, cout: Tour.coutCapa(k, p) }; }
    return null;
  }
  const COUT = { a: 'action', b: 'action bonus', r: 'réaction' }, nomCout = i => i.cout?.plus ? '' : COUT[i.cout?.k] || '';
  const empeche = i => i.gris || Tour.manque(moi(), i.cout);
  // La clé d'une action affichée dans une fiche existante, d'après son bouton.
  function cleDe(e) {
    const el = e.closest?.('[data-tire],[data-a]'); if (!el) return ''; if (el.dataset.tire) return el.dataset.tire;
    const { a, v = '' } = el.dataset, p = moi(), nom = v.replace(/ : attaque$/, ''), c = R.calculer(p);
    if (a === 'jet') { if (v === 'Initiative') return 'init'; const x = v !== nom && c.attaques.find(y => y.nom === nom); if (x) return 'att|' + x.id; const s = R.CARACS.find(k => v === 'Sauvegarde : ' + k[1]) || null; if (s) return 'sauv|' + s[0]; const k = R.CARACS.find(y => y[1] === v); if (k) return 'car|' + k[0]; const q = R.COMPETENCES.find(y => y[1] === v); return q ? 'comp|' + q[0] : ''; }
    if (a === 'degats') return c.attaques[n(v)] ? 'att|' + c.attaques[n(v)].id : '';
    if (['lancer', 'attsort', 'desort'].includes(a)) return 'sort|' + v.split('|')[0]; if (['lancerobjet', 'desobjet'].includes(a)) return 'pouv|' + v; if (a === 'montrecapa') return 'capa|' + v; if (['montreobjet', 'porter', 'utiliser'].includes(a)) return 'obj|' + v;
    if (a === 'slot') return p.equip?.[v] ? 'obj|' + p.equip[v] : ''; if (a === 'detail' && v === 'init') return 'init';
    if (a === 'depli') { const i = v.slice(2); return v[0] === 's' ? 'sort|' + i : v[0] === 'c' ? 'capa|' + i : v[0] === 'o' ? 'pouv|' + i : v[0] === 'x' && R.objet(p, i) ? 'obj|' + i : ''; } return '';
  }

  /* ---------- Agir ---------- */
  const scene = () => Jeu.scene() && Jeu.lanceur(Jeu.scene());
  function stop() { if (Jeu.visee) Jeu.viser(null); }
  function agir(cle, x = {}) {
    const p = moi(), i = lire(cle, x.niv); if (!i) return; const meme = Jeu.visee?.cle === cle && !x.force; stop(); if (meme) return dessinerBas(); demandes = {};
    if (x.reac) i.cout = { k: 'r' }; if (x.bonus) i.cout = { k: 'b' }; if (x.vite) i.cout = { ...Tour.coutSort(i.s), k: 'b', res: Tour.points('sorcellerie', 2) }; if (x.encore) { i.cout = null; i.gris = ''; i.encore = true; i.lance = ui.lances[p.id + '|' + i.s.id]?.niv || i.lance; }
    const non = empeche(i); if (non) return dire(non + '.');
    if (i.jet !== undefined) { if (cle === 'init') return A.jet('Initiative', { dataset: { n: i.jet } }); const r = R.lancer({ bonus: i.jet, mode: x.mode || ui.mode }); noter(i.nom, r, 20, 1); return maj(); }
    if (i.libre) return libre(i.nom);
    if (i.base) return base(i);
    if (i.k) return capacite(p, i);
    if (i.o && !i.a) return objet(p, i);
    if (scene() && (i.viser || i.zone && !x.seule || x.seule)) {
      const zone = i.zone && !x.seule ? i.zone : null; if (TEL()) fermerTout(); if (ETROIT()) chat = false;
      const v = { cle, i, perso: p.id, zone, soi: zone && i.soi, mode: x.mode || '', reac: !!x.reac, fin: q => { const plus = empeche(i); if (plus) { stop(); return dire(plus + '.'); } const vis = Jeu.visee; stop(); faire(p, i, q, vis); } };
      if (!zone && x.cible) { Jeu.viser(v); const q = Jeu.cibles().find(y => y.id === x.cible); if (q) return v.fin(q); } else Jeu.viser(v); return dessinerBas();
    }
    faire(p, i, null, { mode: x.mode || '', reac: !!x.reac });
  }
  function faire(p, i, q, v) {
    const s = i.s, inc = R.incantation(p), gene = q && (i.a || s?.attaque) ? Jeu.gene(q, i) : '', mode = (v.mode || ui.mode) === 'avantage' ? (gene ? '' : 'avantage') : gene || v.mode || ui.mode ? 'desavantage' : '', table = !!(q || v.pose), d = { nom: i.nom, portee: i.portee[1], reac: v.reac };
    if (q) d.vers = q.id; if (v.pose) d.z = { ...v.pose, sansMoi: i.soi, dure: !/instant/i.test(s.duree || '') };
    const jet = bonus => { const r = R.lancer({ bonus, mode }); noter(i.nom + ' : attaque', r, 20, 1, { note: gene ? 'Désavantage : ' + gene : table ? 'Le meneur vérifie…' : '', muet: table }); d.jet = { nat: r.garde ?? r.des[0], total: r.total, mode }; };
    if (i.a) { const de = R.formule(i.a.de) || { nb: 0, faces: 4 }; Tour.payer(p, i.cout); jet(i.a.bonus); Object.assign(d, { des: [{ ...de, bonus: i.a.bonusDegats }], type: i.a.type, arme: i.o?.id || '' }); }
    else {
      const x = i.niv && !i.rituel && !i.encore ? i.lance : 0; if (x && !R.depenser(p, x)) return dire(`${i.nom} : plus d’emplacement disponible.`); const rendre = Tour.payer(p, i.cout), cle = p.id + '|' + s.id; if (!i.parObjet) ui.lances[cle] = { niv: i.lance || n(s.niveau), faits: { attaque: true, des: true } };
      const de = R.desSort(p, s, i.lance || undefined), des = de ? [{ ...de, bonus: n(de.bonus) + (s.ajouteMod ? n(inc.mod) : 0) }] : [], note = i.parObjet ? 'par ' + i.parObjet : i.rituel ? 'en rituel' : x ? 'niveau ' + x : i.encore ? 'même sort' : '';
      if (note) d.nom = `${i.nom} (${note})`; Object.assign(d, { des, type: blesse(s) ? s.typeDegats : '', dd: i.dd || inc.dd });
      if (table && s.attaque) jet(n(inc.attaque)); else if (soigne(s)) d.soin = true; else if (s.sauvegarde) Object.assign(d, { sauv: s.sauvegarde, moitie: /moitié/i.test(s.description || '') });
      if (!table || !blesse(s) && !soigne(s) && !s.sauvegarde && !s.attaque) { // rien à juger : le sort est annoncé, avec ses dés s'il en a
        annoncer(p, s.nom + (q ? ' → ' + (q.perso === p.id ? 'soi' : q.nom || 'la créature') : ''), note || 'Tour de magie', s.description, `${p.nom || 'Sans nom'} lance ${s.nom}`, () => { rendre(); const f = D.etat.persos.find(y => y.id === p.id); if (x && f) f.emplSorts[x].use = Math.max(0, n(f.emplSorts[x].use) - 1); });
        if (s.attaque && !table) jet(n(inc.attaque)); if (de) noter(i.nom + (s.typeDegats ? ' : ' + s.typeDegats : ''), R.lancer(des[0]), de.faces, de.nb); return maj();
      }
    }
    if (table) Jeu.frappe(d); else { noter(i.nom + ' : dégâts', R.lancer(d.des[0]), d.des[0].faces, d.des[0].nb); maj(); }
  }
  /* Dégâts en attente : le meneur a dit « touché », c'est au joueur de lancer (demande du MJ). Lus dans le journal : une ligne « touche » sans ligne « pour ». */
  const lancesFaits = new Set(), attente = () => D.etat.table.filter(x => x.touche && x.pid2 === moi().id && !lancesFaits.has(x.touche.id) && Date.now() - x.quand < 18e5 && !D.etat.table.some(y => y.pour === x.touche.id)).reverse();
  const formule = l => l.map(d => (d.nb ? `${d.nb}d${d.faces}` : '') + (d.bonus ? (d.nb ? ` ${S(d.bonus)[0] === '+' ? '+' : '−'} ${Math.abs(d.bonus)}` : Math.max(0, d.bonus)) : '')).join(' + ');
  const boutonsDegats = x => btn('jdegats', `Dégâts <small>${formule(x.touche.des)}</small>`, 'v', x.touche.id) + (x.touche.sour ? btn('jdegats', `Avec attaque sournoise <small>+ ${x.touche.sour * (x.touche.crit ? 2 : 1)}d6</small>`, 'v', x.touche.id + '|s') : '');
  function lancerDegats(v) {
    const [id, s] = v.split('|'), x = attente().find(y => y.touche.id === id); document.querySelectorAll('#jets [data-a=jdegats]').forEach(b => { if (b.dataset.v.split('|')[0] === id) b.remove(); }); if (!x) return;
    const T = x.touche, des = [...T.des, ...(s ? [{ nb: T.sour * (T.crit ? 2 : 1), faces: 6, bonus: 0 }] : [])], jets = des.map(d => d.nb ? R.lancer(d) : { des: [], total: d.bonus });
    if (!Jeu.frappe({ touche: id, sour: !!s, jets: jets.map(r => r.des) })) return dire('Ton pion n’est pas sur la carte.'); lancesFaits.add(id);
    jets.forEach((r, i) => { if (r.des.length) noter(i && s ? 'Attaque sournoise' : x.titre.replace(/ → .*/, '') + ' : dégâts', { ...r, bonus: des[i].bonus }, des[i].faces, des[i].nb, { muet: true, note: T.crit ? 'Coup critique : dés doublés' : '' }); }); maj();
  }
  function capacite(p, i) { if (Tour.joue(p) && Tour.parActions(i.k)) return dire(/^attaque suppl/i.test(i.k.nom) ? `Automatique : ${Tour.attaques(p)} attaques par action.` : 'Choisis dans le bouton « Actions », pendant ton tour.'); const rendre = Tour.payer(p, i.cout), c = [Tour.joue(p) && nomCout(i), i.cout?.res && `reste ${Tour.reste(p, i.cout.res)}`].filter(Boolean).join(', '); annoncer(p, i.k.nom, [i.k.origine || 'Capacité', c].filter(Boolean).join(' · '), i.k.texte || i.k.description, `${i.k.nom} : noté dans le chat`, rendre); }
  function base(i) { const p = moi(), rendre = Tour.payer(p, i.cout); if (i.base === 'cacher') { const r = R.lancer({ bonus: lire('comp|discretion').jet, mode: ui.mode }); noter('Se cacher : Discrétion', r, 20, 1); if (scene()) Jeu.frappe({ cacher: 1, total: r.total }); return maj(); } annoncer(p, i.nom, COUT[i.cout.k], i.dit, i.nom, rendre); }
  function objet(p, i) { if (!/consommable|nourriture/.test(i.o.categorie)) return A.montreobjet(i.o.id); Tour.payer(p, i.cout); annoncer(p, i.o.nom, 'Utilisé', i.o.description, '', null, true); A.utiliser(i.o.id); }
  function libre(t) { const f = R.formule(t.replace(/\s/g, '')); if (!f?.faces) return false; noter(t, R.lancer(f), f.faces, f.nb); maj(); return true; }
  // Un clic venu d'une fiche existante : vrai s'il est traité ici.
  function clic(a, v, el) {
    if (['attsort', 'desort'].includes(a)) return agir('sort|' + v), true; if (a === 'lancer') { const [id, x] = v.split('|'); return agir('sort|' + id, { niv: x }), true; }
    if (['lancerobjet', 'desobjet'].includes(a)) return agir('pouv|' + v), true; if (a === 'montrecapa') return agir('capa|' + v), true; if (a === 'utiliser') return agir('obj|' + v), true;
    if (a === 'jet' && / : attaque$/.test(v)) { const k = cleDe(el); if (k) return agir(k), true; }
    if (a === 'slot') return voirPlace(v), true;
    if ((a === 'reposcourt' || a === 'reposlong') && Tour.joue(moi())) return dire('Pas de repos en plein combat.'), true;
    if (a === 'voirtable') { fermerTout(); if (ETROIT()) chat = false; dessiner(); return true; } if (a === 'tableau' || a === 'voiratlas') return ouvrir(a === 'tableau' ? 'aventure' : 'atlas'), true;
    if (a === 'mainplie') return fermerFen('connu'), true; return false;
  }

  /* ---------- Barre d'action, gardée sur cet appareil pour chaque personnage ---------- */
  const CLE = () => D.cle + '.barre.' + moi().id;
  function barre() {
    try { const b = JSON.parse(localStorage.getItem(CLE())); if (Array.isArray(b)) return b; } catch (e) { /* barre de départ */ }
    const p = moi(), l = ['init', ...R.calculer(p).attaques.map(a => 'att|' + a.id), ...p.sorts.filter(s => s.degats && !lire('sort|' + s.id).gris).slice(0, 3).map(s => 'sort|' + s.id), 'comp|perception']; return Array.from({ length: 10 }, (_, i) => l[i] || '');
  }
  const garder = b => { try { localStorage.setItem(CLE(), JSON.stringify(b)); } catch (e) { dire('Mémoire de l’appareil pleine.'); } dessiner(); };
  const pourBarre = k => k.startsWith('obj|') && R.objet(moi(), k.slice(4))?.categorie === 'arme' ? 'att|' + k.slice(4) : k;
  function ajouter(k) { const b = barre(); if (b.includes(k)) return dire('Déjà sur ta barre.'); const i = b.indexOf(''); if (i < 0) return dire('Ta barre est pleine : enlève une case d’abord.'); b[i] = k; garder(b); dire('Ajouté à la barre'); }
  function enlever(i) { const b = barre(), x = b[i] && lire(b[i]); b[i] = ''; garder(b); dire(`${x?.nom || 'Case'} : enlevé de la barre`); }

  /* ---------- Fenêtres ---------- */
  const I = { fiche: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-5 4-7 8-7s8 2 8 7', sac: 'M8 8V6a4 4 0 0 1 8 0v2M5 8h14l1 12H4zM9 13h6', sorts: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M12 6v5M9.500 8.500h5', aventure: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', connu: 'M12 6c-2-2-5-2-8-1v13c3-1 6-1 8 1 2-2 5-2 8-1V5c-3-1-6-1-8 1zM12 6v13', atlas: 'M12 21c4-5 6-8 6-11a6 6 0 0 0-12 0c0 3 2 6 6 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4', des: 'M12 2l9 5v10l-9 5-9-5V7zM12 8l5 8H7zM12 2v6M3 7l4 9M21 7l-4 9', chat: 'M4 5h16v11H10l-5 4v-4H4z', plus: 'M5 12h.1M12 12h.1M19 12h.1', table: 'M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16' };
  const NOMS = { fiche: () => moi().nom || 'Sans nom', sac: () => 'Sac', sorts: () => 'Sorts', aventure: () => 'Tableau d’aventure', connu: () => 'Ce que je connais', atlas: () => 'Atlas', choix: () => 'Que mettre dans cette case ?' }, TAILLE = { fiche: [1012, 2000], sac: [410, 0], sorts: [620, 2000], aventure: [920, 640], connu: [420, 640], atlas: [980, 660], choix: [400, 560] };
  const dock = () => [['fiche', 'Fiche'], ['sac', 'Sac'], ['sorts', 'Sorts'], ['aventure', 'Aventure'], ['connu', 'Connu'], ...(D.etat.notes.some(x => x.dossier === 'Cartes' && x.image) ? [['atlas', 'Atlas']] : [])];
  function fermerTout() { fens = []; place = ''; }
  function fermerFen(k) { fens = fens.filter(f => f.k !== k); if (k === 'sac') place = ''; dessiner(); }
  function ouvrir(k, garde) {
    const d = fens.find(f => f.k === k); if (d) { if (garde || TEL()) { d.z = ++z; return dessiner(); } return fermerFen(k); }
    const t = $('#n-carte').getBoundingClientRect(), [w, H] = TAILLE[k], W = Math.min(w, t.width - 100), base = k === 'sac' ? t.width - W - 14 : 88 + fens.length * 24; if (TEL()) fens = []; if (ETROIT()) chat = false;
    fens.push({ k, x: Math.max(8, Math.min(base, t.width - W - 8)), y: k === 'sac' ? 60 : 12 + fens.length * 20, w: W, h: H && Math.min(H, innerHeight - 130), z: ++z }); dessiner();
  }
  function voirPlace(s) { // emplacement vide du mannequin : le sac s'ouvre avec seulement ce qui peut y aller
    const p = moi(), id = p.equip?.[s], nom = s.startsWith('ceinture') ? 'Ceinture' : R.NOM_EMPLACEMENT[s]; place = id ? '' : s; choisi = id || '';
    if (!id && !p.sac.some(x => R.peutAller(x, s) && !Object.values(p.equip).includes(x.id))) { place = ''; return dire(R.mainPrise(p) && s === 'main2' ? `${R.mainPrise(p).nom} se tient à deux mains.` : `${nom} : rien dans ton sac ne va ici.`); }
    ouvrir('sac', true); if (place) dire(`${nom} : choisis un objet éclairé dans le sac.`);
  }
  const tireur = k => `${TOUCHE ? '' : 'draggable="true" '}data-tire="${h(k)}"`;
  const VUES = {
    fiche() { const p = moi(), c = R.calculer(p); return `<div class="fiche p-bloc">${blocs.planche(p, c)}<h2 class="n-titre">Équipement porté</h2>${blocs.blocMannequin(p)}${R.pouvoirs(p).length ? blocs.blocEffets(p) : ''}<h2 class="n-titre">Bio</h2><div class="n-bio">${blocs.blocBio(p).join('')}</div></div>`; },
    sorts() { const p = moi(); return `<div class="fiche p-bloc">${blocs.blocSorts(p, R.calculer(p))}</div>`; },
    sac() {
      const p = moi(), c = R.calculer(p), port = Object.values(p.equip || {}), l = p.sac.filter(x => !port.includes(x.id)), cols = TEL() ? 5 : 6, nb = Math.max(cols * 4, Math.ceil((l.length + 1) / cols) * cols), q = R.normal(cherche), x = choisi && R.objet(p, choisi);
      if (p.ordreSac?.length) { const ou = new Map(p.ordreSac.map((id, i) => [id, i])); l.sort((a, b) => (ou.get(a.id) ?? 999) - (ou.get(b.id) ?? 999)); }
      return `<input class="n-cherche" id="n-cherche" data-libre value="${h(cherche)}" placeholder="Chercher dans le sac" aria-label="Chercher dans le sac" autocomplete="off"><div class="n-sac" data-zone="sac">${Array.from({ length: nb }, (_, i) => { const y = l[i], im = y && Images.de(y); return y ? `<button class="n-cel plein r-${y.rarete || 'commun'} ${choisi === y.id ? 'choisi' : ''} ${q && !R.normal(y.nom).includes(q) || place && !R.peutAller(y, place) ? 'cache' : ''}" data-objet="${y.id}" ${tireur('obj|' + y.id)} aria-label="${h(y.nom)}${n(y.qte) > 1 ? ', ' + y.qte : ''}"><img src="${h(im)}" alt="" draggable="false">${/base\/sac/.test(im) ? `<small>${h(y.nom)}</small>` : ''}${n(y.qte) > 1 ? `<b>${n(y.qte)}</b>` : ''}</button>` : '<div class="n-cel"></div>'; }).join('')}</div>
        <div class="n-pied">${R.PIECES.map(([k, t]) => `<label>${t}<input inputmode="numeric" data-r="p" data-b="monnaie.${k}" data-t="n" value="${n(p.monnaie?.[k])}" aria-label="${t}"></label>`).join('')}</div>
        <div class="n-pied"><span>${blocs.rations(R.totalRations(p))}</span><span class="${c.poids.trop ? 'baisse' : ''}">${blocs.kg(c.poids.total)} / ${blocs.kg(c.poids.max)}</span></div>
        ${x ? `<div class="n-detail"><div class="rang"><h3 class="g">${h(x.nom)}</h3>${btn('jplus', 'Sur la barre', '', pourBarre('obj|' + x.id))}</div>${blocs.corpsObjet(p, x)}</div>` : ''}`;
    },
    connu: () => E.panneauConnu(moi()), atlas: () => E.atlasJoueur(),
    choix() {
      const p = moi(), c = R.calculer(p), port = Object.values(p.equip || {}), q = R.normal(cherche), b = k => { const i = lire(k); return `<button class="n-lig" data-prend="${h(k)}"><span>${h(i.nom)}${i.gris || nomCout(i) ? ` <small>${h(i.gris || nomCout(i))}</small>` : ''}</span><b>${h(i.coin || (i.petit || i.base ? '' : i.gros) || '')}</b></button>`; };
      const G = [['Attaques', [...c.attaques.map(a => 'att|' + a.id), ...p.sac.filter(x => x.categorie === 'arme' && !port.includes(x.id)).map(x => 'att|' + x.id)]], ['Sorts', [...p.sorts.map(s => 'sort|' + s.id), ...R.pouvoirs(p).flatMap(k => k.sorts.map((_, j) => `pouv|${k.id}|${j}`))]], ['Actions de combat', bases()], ['Capacités', R.capacites(p).map(k => 'capa|' + idCapa(k))], ['Jets', ['init', ...R.COMPETENCES.map(k => 'comp|' + k[0]), ...R.CARACS.map(k => 'sauv|' + k[0]), ...R.CARACS.map(k => 'car|' + k[0])]], ['Objets', p.sac.filter(x => x.categorie !== 'arme').map(x => 'obj|' + x.id)]];
      return `<input class="n-cherche" id="n-cherche" data-libre value="${h(cherche)}" placeholder="Chercher" aria-label="Chercher" autocomplete="off">` + G.map(([t, l]) => { l = l.filter(k => lire(k) && (!q || R.normal(lire(k).nom).includes(q))); return l.length ? `<h3 class="n-st">${t}</h3>${l.map(b).join('')}` : ''; }).join('');
    },
  };
  const bases = () => ['poing|a', ...Tour.BASES.map(b => 'base|' + b[0]), ...['poing|b', 'poing|k'].filter(k => lire(k)), ...Tour.souples(moi()).map(x => `base|${x.base}|${x.ki ? 'k' : 'b'}`)];

  function dessinerFens() {
    const F = $('#n-fens'); [...F.children].forEach(e => { if (!fens.some(f => f.k === e.dataset.k)) e.remove(); });
    fens.forEach(f => {
      let e = F.querySelector(`[data-k="${f.k}"]`); if (!e) { e = document.createElement('section'); e.className = 'n-fen f-' + f.k; e.dataset.k = f.k; e.setAttribute('role', 'dialog'); e.innerHTML = `<header><h2></h2><button data-ferme="${f.k}" aria-label="Fermer">×</button></header><div class="n-dedans" data-defile="n-${f.k}"></div>`; F.append(e); }
      e.style.cssText = `left:${f.x}px;top:${f.y}px;width:${f.w}px;z-index:${TEL() ? '' : f.z};${f.h ? `height:${f.h}px` : ''}`; e.querySelector('h2').textContent = NOMS[f.k](); e.setAttribute('aria-label', NOMS[f.k]());
      const c = e.querySelector('.n-dedans'); if (f.k === 'aventure') { if (!c.firstChild) c.innerHTML = aventure(); return; }
      const x = VUES[f.k](); if (e.vieux !== x) { const y = c.scrollTop; c.innerHTML = e.vieux = x; c.scrollTop = y; }
      c.style.setProperty('--zf', innerWidth < 600 ? 1 : Math.min(1, (c.clientWidth - 24) / 956)); c.style.setProperty('--zm', innerWidth < 600 ? 1 : Math.min(1, (c.clientWidth - 24) / 820));
    });
  }
  const aventure = () => Ligne.tableauPret ? '<div id="tableau"></div>' : '<p class="vide" style="padding:20px">Le tableau n’est pas encore ouvert par le meneur.</p>';

  /* ---------- Tour, barre, chat ---------- */
  function htmlTour() {
    const p = moi(), t = Tour.la(); if (!t) return ''; const e = Tour.eco(p), mien = e && t.qui === p.id, qui = t.qui ? t.nom : t.nom || 'une créature';
    const pip = (cls, on, nom) => `<span class="n-pip ${cls} ${on ? 'on' : ''}" role="img" aria-label="${nom} : ${on ? 'disponible' : 'utilisée'}"><i></i>${nom}</span>`;
    if (!e) return `<div class="n-tour"><b>Round ${n(t.round)}</b><span>Au tour de ${h(qui)}</span>${btn('jinit', 'Lancer l’initiative', 'v')}</div>`;
    if (!mien) return `<div class="n-tour"><b>Round ${n(t.round)}</b><span>Au tour de ${h(qui)}</span>${pip('r', !e.r, 'Réaction')}</div>`;
    const M2 = Tour.marche(p, Jeu.scene() && Jeu.pions(Jeu.scene()).find(x => x.perso === p.id)), fini = D.etat.tableau.some(d => d.id === 'fin:' + p.id && d.cle === t.cle), non = Tour.incapable(p);
    return `<div class="n-tour mien"><b>Ton tour</b>${non ? `<span>${h(non)}</span>` : `${pip('a', e.a <= e.plus || e.att > 0, e.att > 0 ? `${e.att} attaque${e.att > 1 ? 's' : ''}` : e.plus > 0 && e.a <= e.plus ? `Action${e.plus - e.a + 1 > 1 ? ' ×' + (e.plus - e.a + 1) : ''}` : Tour.attaques(p) > 1 && !e.a ? `Action (${Tour.attaques(p)} attaques)` : 'Action')}${pip('b', !e.b || e.batt > 0, e.batt > 0 ? '1 coup bonus' : 'Bonus')}${pip('r', !e.r, 'Réaction')}<span class="n-pas" title="Déplacement restant"><i style="width:${M2.total ? Math.min(100, 100 * M2.reste / M2.total) : 0}%"></i><em>${m(M2.reste)}</em></span>${btn('jactions', 'Actions')}`}${fini ? '<span>Tour fini…</span>' : btn('jfin', 'Finir mon tour', 'v')}</div>`;
  }
  function htmlConsigne() {
    const v = Jeu.visee, du = attente()[0]; if (!v) return du ? `<div class="n-consigne"><span><b>${du.touche.crit ? 'Coup critique !' : /^Touché/.test(du.sous) ? 'Touché !' : 'À toi :'}</b> ${h(du.titre)}</span>${boutonsDegats(du)}</div>` : ''; const i = v.i, stopb = btn('jstop', 'Annuler');
    if (v.zone) { const l = v.pose && Jeu.scene() ? Jeu.touches(v.pose).filter(q => !(i.soi && q.perso === v.perso)) : []; return `<div class="n-consigne"><span><b>${h(i.nom)}</b> : ${v.pose ? (l.length ? `${l.length} dans la zone` : 'personne de visible dans la zone') : v.zone.f === 'cercle' ? 'touche la carte pour placer la zone' : 'touche la carte puis tire pour l’orienter'}</span>${v.pose ? btn('jzone', 'Lancer', 'v') : ''}${stopb}</div>`; }
    const l = Jeu.cibles().length; return `<div class="n-consigne"><span><b>${h(i.nom)}</b> : ${l ? 'choisis une cible entourée' : 'personne à portée, approche ton pion'} (${i.portee[1] > i.portee[0] ? m(i.portee[0]) + ', ' + m(i.portee[1]) + ' avec désavantage' : m(i.portee[0])})</span>${stopb}</div>`;
  }
  function dessinerBas() {
    const b = $('#n-barre'); if (!b) return; $('#n-haut').innerHTML = htmlConsigne() + htmlTour(); const x = b.scrollLeft, v = Jeu.visee?.cle;
    b.innerHTML = barre().map((k, i) => { const y = k && lire(k), non = y && empeche(y), ck = y?.cout?.k; return y ? `<button class="n-act ${non ? 'gris' : ''} ${v === k ? 'vise' : ''} ${ck && 'abr'.includes(ck) ? 'c-' + ck : ''}" data-case="${i}" ${tireur('case|' + i)} aria-label="${h(y.nom)}${non ? ', ' + h(non) : ''}"><kbd>${(i + 1) % 10}</kbd>${y.coin ? `<sup>${h(y.coin)}</sup>` : ''}${y.img ? `<img src="${h(y.img)}" alt="" draggable="false">` : `<span class="gros" ${y.petit ? 'style="font-size:15px"' : ''}>${h(y.gros)}</span>`}<small>${h(y.nom.replace('Sauvegarde : ', 'Sauv. '))}</small>${regle ? '<span class="ote">×</span>' : ''}</button>` : `<button class="n-act nue" data-case="${i}" aria-label="Case ${(i + 1) % 10} vide, choisir une action"><kbd>${(i + 1) % 10}</kbd>+</button>`; }).join('') + `<button class="n-regle ${regle ? 'on' : ''}" data-regle aria-pressed="${regle}">${regle ? 'Fini' : 'Ré&shy;gler'}</button>`; b.scrollLeft = x;
  }
  const heure = q => new Date(q).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const genre = x => x.mot ? 'mot' : x.jet || x.g === 'coup' || x.init !== undefined ? 'jet' : 'fait';
  const messages = () => [...D.etat.table].reverse().filter(x => tri === 'tout' || genre(x) === tri || tri === 'jet' && genre(x) === 'fait');
  function dessinerChat() {
    const f = $('#n-fil'); if (!f) return; $('#n-ecran').classList.toggle('sanschat', !chat); $('#n-chat .n-tri').innerHTML = [['tout', 'Tout'], ['jet', 'Actions'], ['mot', 'Messages']].map(([k, t]) => `<button data-tri="${k}" class="${tri === k ? 'on' : ''}" aria-pressed="${tri === k}">${t}</button>`).join('');
    const tete = nom => { const q = tous().find(p => p.nom === nom); return q?.portrait ? `style="background-image:url('${h(q.portrait)}')"` : ''; };
    const x = messages().map(a => { const g = genre(a), cl = /^(Touché|Coup critique)/.test(a.sous) ? 'oui' : /^(Raté|Sans effet)/.test(a.sous) ? 'non' : ''; return `<article class="n-msg" data-msg="${h(a.id)}"><div class="qui"><i ${tete(a.perso)}></i>${h(a.perso)}<time>${heure(a.quand)}</time></div>${g === 'mot' ? `<p class="mot">${h(a.texte)}</p>` : `<h3>${h(a.titre)}</h3>${a.jet || a.init !== undefined ? `<div class="des"><b>${h(a.sous)}</b><span>${h(a.texte)}</span></div>` : `${a.sous ? `<p class="${cl}">${h(a.sous)}</p>` : ''}${a.texte ? a.texte.length > 90 ? `<details><summary>Lire</summary><p class="nb">${h(a.texte)}</p></details>` : `<p class="petit">${h(a.texte)}</p>` : ''}`}`}</article>`; }).join('') || '<p class="doux">Jets, sorts, messages : tout ce qui se passe s’affiche ici.</p>';
    const der = D.etat.table[0]?.id || ''; if (x !== dernierChat) { const bas = f.scrollHeight - f.scrollTop - f.clientHeight < 60 || der !== vuChat && D.etat.table[0]?.perso === moi().nom, ouverts = [...f.querySelectorAll('details[open]')].map(d => d.closest('.n-msg').dataset.msg); f.innerHTML = dernierChat = x; ouverts.forEach(i => f.querySelector(`[data-msg="${CSS.escape(i)}"] details`)?.setAttribute('open', '')); if (bas) f.scrollTop = 1e7; }
    // La carte du dé, restée sur « Le meneur vérifie… », donne le résultat dès qu'il arrive.
    const r = D.etat.table[0]; if (der !== vuChat && r?.g === 'coup' && r.perso === moi().nom) { const c = [...document.querySelectorAll('#jets .notejet')].filter(y => /vérifie/.test(y.textContent)).pop(); if (c) { c.textContent = r.sous; const x = attente().find(y => y.id === r.id); if (x) c.insertAdjacentHTML('afterend', `<div class="rang enroule">${boutonsDegats(x)}</div>`); } }
    // Chat replié : le dernier événement s'affiche un instant.
    if (der && vuChat && der !== vuChat && !chat) { const a = D.etat.table[0]; if (!a.jet || a.perso !== moi().nom) dire(a.mot ? `${a.perso} : ${a.texte}` : [a.perso + ' : ' + a.titre, a.sous].filter(Boolean).join(' · ')); } vuChat = der || '-';
  }
  function dessinerTete() {
    const p = moi(), c = R.calculer(p), e = o.etatsDe(p).map(x => x.nom).join(', '), t = Tour.joue(p);
    $('#n-moi').innerHTML = `<i style="background-image:url('${h(p.portrait || '')}')"></i><span><b>${h(p.nom || 'Sans nom')}</b><span class="vieb"><u style="width:${Math.min(100, 100 * n(p.pv) / Math.max(1, c.pvMax.total))}%"></u><em>${n(p.pv)} / ${c.pvMax.total}${n(p.pvTemp) ? ' + ' + n(p.pvTemp) : ''}</em></span><small>CA ${c.ca.total}${e ? ' · ' + h(e) : ''}</small></span>`; $('#n-moi').classList.toggle('joue', !!t && t.qui === p.id);
    const ic = (k, t, a, on) => `<button ${a} class="${on ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[k]}"/></svg>${t}</button>`;
    $('#n-dock').innerHTML = (Jeu.scene() && TEL() ? ic('table', 'Table', 'data-a="voirtable"', !fens.length && !chat) : '') + dock().map(([k, t]) => k === 'aventure' && !Jeu.scene() ? ic(k, t, 'data-a="voirtable"', !fens.length && !(ETROIT() && chat)) : ic(k, t, `data-fen="${k}"`, fens.some(f => f.k === k))).join('') + (TEL() ? '' : ic('des', 'Dés', 'data-a="des"')) + (ETROIT() ? ic('chat', 'Chat', 'data-chat', chat) : '') + ic('plus', 'Plus', 'data-plusmenu') + (Jeu.scene() && !TEL() ? '<button data-a="voirtable" class="n-cachee" tabindex="-1" aria-hidden="true"></button>' : '');
  }

  const squelette = () => `<div id="n-ecran"><main id="n-carte"></main><button id="n-moi" data-fen="fiche" aria-label="Ouvrir ma fiche"></button><nav id="n-dock" aria-label="Fenêtres"></nav>
    <div id="n-bas"><div id="n-haut" role="status"></div><div id="n-barre" role="toolbar" aria-label="Barre d’action"></div></div><button id="n-ouvrechat" data-chat>Chat</button>
    <aside id="n-chat" aria-label="Partie"><header><h2>Partie</h2><button data-chat aria-label="Replier le chat">×</button></header><div class="n-tri"></div><div id="n-fil" role="log"></div><form id="n-dire"><input id="n-mot" data-libre aria-label="Écrire à la table" placeholder="Un message, ou 2d6+3" autocomplete="off" maxlength="600"><button>Dire</button></form></aside><div id="n-fens"></div></div>`;
  // Les anciennes adresses (table, tableau, atlas, pages de la fiche) ouvrent la fenêtre correspondante.
  function arriver() {
    const r = o.route(), v = { tableau: 'aventure', atlas: 'atlas' }[r.vue] || { inventaire: 'sac', sorts: 'sorts', bio: 'fiche' }[r.sous]; ui.moi = moi().id;
    if (r.vue !== 'perso' || r.sous) { history.replaceState(null, '', '#/perso/' + ui.moi); if (r.vue === 'jeu') fermerTout(); if (v && !(v === 'aventure' && !Jeu.scene()) && $('#n-carte')) return () => ouvrir(v, true); } return null;
  }
  function dessinerTout() {
    let neuf = false;
    if (!$('#n-ecran')) { $('#app').innerHTML = squelette(); dernierChat = ''; vuChat = ''; neuf = true; } const versTableau = o.route().vue === 'tableau'; let suite = arriver(); if (neuf && !suite && !versTableau && !Jeu.scene() && !fens.length) suite = () => ouvrir('fiche', true); // hors partie : la fiche d'abord (demande du MJ)
    const C = $('#n-carte'), g = Jeu.scene() ? 'jeu' : 'aventure'; if (C.dataset.g !== g || g === 'aventure' && !C.querySelector('#tableau') && Ligne.tableauPret) { if (g === 'aventure' && Jeu.visee) Jeu.viser(null); fens = fens.filter(f => f.k !== 'aventure'); C.dataset.g = g; C.innerHTML = g === 'jeu' ? '<div id="jeu"></div>' : aventure(); }
    const t = Tour.la(), p = moi(), cle = t?.cle || ''; if (cle !== dernierTour) { const e = Tour.joue(p); if (dernierTour !== '' && Jeu.visee && !Jeu.visee.reac) stop(); if (e?.qui === p.id) dire('À toi de jouer !'); dernierTour = cle; }
    dessinerTete(); dessinerFens(); dessinerBas(); dessinerChat(); if (suite) suite();
  }

  /* ---------- Menus du clic droit ---------- */
  const voirDetail = k => { const [t] = k.split('|'); if (t === 'obj' || t === 'att') { choisi = k.split('|')[1]; return ouvrir('sac', true); } ui.ouverts.add((t === 'sort' ? 's|' : t === 'capa' ? 'c|' : 'o|') + k.slice(t.length + 1)); ouvrir(t === 'capa' ? 'fiche' : 'sorts', true); requestAnimationFrame(() => document.querySelector('.n-fen .depli.ouvert:has([data-v="' + CSS.escape((t === 'sort' ? 's|' : t === 'capa' ? 'c|' : 'o|') + k.slice(t.length + 1)) + '"])')?.scrollIntoView({ block: 'center' })); };
  function menuAction(k) {
    const i = lire(k), p = moi(), t = k.split('|')[0], non = i && empeche(i), c = i && Tour.joue(p) ? nomCout(i) : ''; if (!i) return [];
    const avec = t2 => [[t2 + ' avec avantage', () => agir(k, { mode: 'avantage', force: 1 }), '', non], [t2 + ' avec désavantage', () => agir(k, { mode: 'desavantage', force: 1 }), '', non]];
    if (t === 'obj') return menuObjet(i.o);
    if (t === 'att') return [['Attaquer', () => agir(k, { force: 1 }), non || c, non], ...avec('Attaquer'), Tour.joue(p) && i.a && !i.loin ? ['Attaque d’opportunité', () => agir(k, { reac: true, force: 1 }), 'réaction', !!Tour.manque(p, { k: 'r' })] : 0, ...(Tour.joue(p) && i.a && !i.a.enSecond ? Tour.attaqueBonus(p).map(y => ['Attaque bonus', () => agir(k, { bonus: true, force: 1 }), Tour.manque(p, { k: 'b' }) || y.nom, !!Tour.manque(p, { k: 'b' })]) : []), i.a?.de ? ['Lancer les dégâts seuls', () => { noter(i.nom + ' : dégâts', R.lancer({ ...R.formule(i.a.de), bonus: i.a.bonusDegats }), R.formule(i.a.de).faces, R.formule(i.a.de).nb); maj(); }] : 0, '-', ['Voir l’arme', () => voirDetail(k)], Object.values(p.equip).includes(i.o.id) ? ['Ranger dans le sac', () => A.porter(i.o.id)] : ['Équiper', () => A.porter(i.o.id)]];
    if (i.s) {
      const niv = t === 'sort' && i.niv ? [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(x => x > i.lance && i.lance && n(p.emplSorts?.[x]?.max)) : [];
      return [['Lancer', () => agir(k, { force: 1 }), non || [i.lance && t === 'sort' ? 'niveau ' + i.lance : '', c].filter(Boolean).join(', '), non], ...niv.map(x => [`Lancer au niveau ${x}`, () => agir(k, { niv: x, force: 1 }), `${R.restants(p, x)} reste`, non || !R.restants(p, x)]), t === 'sort' && i.cout?.k === 'a' && Tour.sortVif(p) ? ['Sort accéléré', () => agir(k, { vite: true, force: 1 }), 'action bonus, 2 points', i.gris || Tour.manque(p, { ...i.cout, k: 'b', res: Tour.points('sorcellerie', 2) })] : 0, i.s.rituel && i.niv ? ['Lancer en rituel', () => agir(k, { niv: 'rituel', force: 1 }), '', !!Tour.manque(p, { k: 'x' })] : 0, i.zone && scene() ? ['Viser une seule cible', () => agir(k, { seule: true, force: 1 }), '', non] : 0, ui.lances[p.id + '|' + i.s.id] && t === 'sort' ? ['Même sort, encore une fois', () => agir(k, { encore: true, force: 1 }), 'gratuit'] : 0, '-', ['Lire la description', () => voirDetail(k)]];
    }
    if (t === 'capa') return [['Utiliser', () => agir(k), non || c, non], ['Montrer à la table', () => annoncer(p, i.k.nom, i.k.origine || 'Capacité', i.k.texte || i.k.description, `${i.k.nom} : montré à la table`)], ['Lire la description', () => voirDetail(k)]];
    if (t === 'jet' || t === 'base' || t === 'poing') return [[t === 'jet' ? 'Lancer' : 'Faire', () => agir(k), non || c, non]];
    return [['Lancer', () => agir(k)], ...(t === 'init' ? [] : avec('Lancer'))];
  }
  function menuObjet(x) {
    const p = moi(), porte = Object.values(p.equip || {}).includes(x.id), l = R.EMPLACEMENTS.filter(([s]) => R.peutAller(x, s)), use = /consommable|nourriture/.test(x.categorie), i = lire('obj|' + x.id), non = use && Tour.manque(p, i.cout);
    return [use ? [x.categorie === 'nourriture' ? 'Manger' : 'Utiliser', () => agir('obj|' + x.id), non || 'reste ' + n(x.qte), non] : 0, porte ? ['Ranger dans le sac', () => A.porter(x.id)] : l.length ? ['Équiper', () => A.porter(x.id)] : 0, ['Voir le détail', () => voirDetail('obj|' + x.id)], ['Montrer à la table', () => A.montreobjet(x.id)], '-', tous().length > 1 ? ['Donner à…', () => A.offre(x.id)] : 0, ['Jeter', () => A.jeter(x.id)]];
  }
  const surBarre = k => { const i = barre().indexOf(k); return i < 0 ? ['Mettre sur la barre', () => ajouter(k)] : ['Enlever de la barre', () => enlever(i), 'case ' + (i + 1) % 10]; };
  const menuMoi = () => [...dock().map(([k, t]) => [t, () => ouvrir(k, true)]), '-', ['Lancer l’initiative', () => agir('init')], ['États…', () => A.etats(moi().id)], ['Modifier ma fiche', () => A.modifier()], ...D.etat.persos.filter(p => p !== moi()).map(p => ['Jouer ' + (p.nom || 'Sans nom'), () => A.ouvrir(p.id)]), '-', ['Réglages de l’appareil', () => A.reglages()], ['Sortir', () => A.sortir()]];
  function menuCarte(x, y) {
    const s = Jeu.sousSouris(x, y), q = s?.pion, p = moi(); if (!q) return ['Carte', '', [s?.porte ? [s.porte.o ? 'Fermer la porte' : 'Ouvrir la porte', () => Jeu.porte(s.porte)] : 0, '-', ['Centrer sur moi', () => Jeu.voirMoi()], ['Voir toute la carte', () => Jeu.zoom('0')], ['Mesurer', () => Jeu.commande('outil|regle')], ['Signaler un endroit', () => Jeu.commande('outil|signal')], '-', ...dock().map(([k, t]) => [t, () => ouvrir(k, true)])]];
    if (q.perso === p.id) return [p.nom, '', [q.cache ? ['Ne plus me cacher', () => Jeu.frappe({ cacher: 0 })] : 0, ['Lumière que je porte…', () => { Jeu.sel = { id: q.id }; Jeu.rafraichir(); }], ['Centrer sur moi', () => Jeu.voirMoi()], '-', ...menuMoi()]];
    const v = Jeu.visee, l = [...R.calculer(p).attaques.map(a => 'att|' + a.id), ...p.sorts.map(x2 => 'sort|' + x2.id)].map(k => [k, lire(k)]).filter(([, i]) => i.viser && !i.gris && i.cible === (q.perso ? 'ami' : 'ennemi'));
    const lignes = l.map(([k, i]) => { Jeu.viser({ i, perso: p.id }); const non = empeche(i) || Jeu.possible(Jeu.scene(), q), g = !non && (i.a || i.s.attaque) && Jeu.gene(q, i); return [i.nom, () => agir(k, { cible: q.id, force: 1 }), non || (g ? 'désavantage' : ''), non]; }); Jeu.viser(v || null);
    return [q.nom || 'Créature', 'à ' + m(Jeu.ecart(q)), lignes.length ? lignes : [['Aucune action possible', () => {}, '', true]]];
  }
  function menuPour(c, x, y) {
    const q = s => c.closest(s); let e;
    if (q('.j-toile')) return menuCarte(x, y);
    if ((e = q('[data-case]'))) { const i = +e.dataset.case, k = barre()[i], a = k && lire(k), choisir = () => { caseVisee = i; cherche = ''; ouvrir('choix', true); }; return a ? [a.nom, empeche(a) || '', [...menuAction(k), '-', ['Remplacer…', choisir], ['Enlever de la barre', () => enlever(i)]]] : [`Case ${(i + 1) % 10}`, 'vide', [['Choisir une action…', choisir]]]; }
    if (q('#n-barre')) return ['Barre d’action', '', [[regle ? 'Fini de régler' : 'Régler la barre', () => { regle = !regle; dessinerBas(); }], ['Vider la barre', () => garder(Array(10).fill(''))]]];
    if (q('#n-moi') || q('#n-dock')) return [moi().nom || 'Sans nom', '', menuMoi()];
    if ((e = q('.n-msg'))) { const a = D.etat.table.find(y => y.id === e.dataset.msg); return a && [a.titre || 'Message', `${a.perso}, ${heure(a.quand)}`, [['Copier le texte', () => navigator.clipboard.writeText([a.titre, a.sous, a.texte].filter(Boolean).join('\n')).then(() => dire('Copié'), () => dire('Le navigateur a refusé la copie.'))]]]; }
    if (q('#n-chat')) return ['Partie', '', [['Replier le chat', () => { chat = false; dessiner(); }]]];
    if (q('#tableau')) return ['Tableau d’aventure', '', [['Déplacer', () => Tableau.outil('main')], ['Dessiner', () => Tableau.outil('crayon')], ['Écrire', () => Tableau.outil('texte')], ['Poser un repère', () => Tableau.outil('repere')], '-', ['Tout voir', () => Tableau.zoom('0')]]];
    const k = cleDe(c) || (e = q('.depli,.lobj,.att,.comp,.ecu')) && [...e.querySelectorAll('[data-a]')].map(cleDe).find(Boolean), a = k && lire(k); if (a) return [a.nom, a.s || a.a ? a.dit : '', [...menuAction(k), '-', surBarre(pourBarre(k))]];
    if ((e = q('.zone,.case'))) return [R.NOM_EMPLACEMENT[e.dataset.v] || 'Ceinture', 'vide', [['Choisir dans le sac…', () => voirPlace(e.dataset.v)]]];
    if ((e = q('.n-fen'))) return [NOMS[e.dataset.k](), '', [['Fermer la fenêtre', () => fermerFen(e.dataset.k)], fens.length > 1 ? ['Fermer toutes les fenêtres', () => { fermerTout(); dessiner(); }] : 0]];
    return null;
  }

  /* ---------- Gestes ---------- */
  Object.assign(A, {
    jstop() { stop(); const p = moi(); D.etat.tableau = D.etat.tableau.filter(x => x.id !== 'zone:' + D.etat.persos[0]?.id); maj(); return p; }, jplus: ajouter, jinit: () => agir('init'),
    jzone() { const v = Jeu.visee; if (v?.pose) v.fin(null); }, jfin() { stop(); if (attente().length) return dire('Lance d’abord tes dégâts.'); if (Tour.finir(moi())) maj(); },
    jactions(_, el) { const r = el.getBoundingClientRect(); Menu.montrer(r.left, r.top - 330, 'Actions', '', bases().map(k => { const i = lire(k), non = empeche(i); return [i.nom, () => agir(k), non || COUT[i.cout.k] + (i.cout.res ? ', 1 ki' : ''), non]; })); }, jdegats: lancerDegats,
  });
  document.addEventListener('click', e => {
    if (!$('#n-ecran') || !e.target.closest('#n-ecran')) return; const t = e.target.closest('button'), d = t?.dataset; if (!d || d.a) return;
    if (d.fen) return ouvrir(d.fen); if (d.ferme) return fermerFen(d.ferme); if ('chat' in d) { chat = !chat; if (chat && TEL()) fermerTout(); dessiner(); $('#n-fil').scrollTop = 1e7; return; } if (d.tri) { tri = d.tri; dernierChat = ''; dessinerChat(); $('#n-fil').scrollTop = 1e7; return; }
    if ('plusmenu' in d) { const r = t.getBoundingClientRect(); return Menu.montrer(r.right + 6, r.top - 200, 'Plus', '', [['Dés…', () => A.des()], ...menuMoi().slice(dock().length)]); }
    if (d.case !== undefined) { const i = +d.case, b = barre(); if (regle && b[i]) return enlever(i); if (!b[i] || !lire(b[i])) { caseVisee = i; cherche = ''; return ouvrir('choix', true); } return agir(b[i]); }
    if ('regle' in d) { regle = !regle; if (regle) dire('Touche une case pour la vider, une case vide pour la remplir.'); return dessinerBas(); }
    if (d.prend) { const b = barre(), deja = b.indexOf(d.prend); if (deja >= 0) b[deja] = ''; b[caseVisee] = d.prend; cherche = ''; fens = fens.filter(f => f.k !== 'choix'); return garder(b); }
    if (d.objet) { if (place) { const s = place; place = ''; const x = R.objet(moi(), d.objet); if (R.peutAller(x, s)) return A.equiper(d.objet + '|' + s); } choisi = choisi === d.objet ? '' : d.objet; return dessiner(); }
  });
  document.addEventListener('dblclick', e => { const x = e.target.closest('.n-sac [data-objet]'), y = x && R.objet(moi(), x.dataset.objet); if (y && R.EMPLACEMENTS.some(([s]) => R.peutAller(y, s))) A.porter(y.id); });
  document.addEventListener('input', e => { if (e.target.id === 'n-cherche') { cherche = e.target.value; dessiner(); } });
  document.addEventListener('submit', e => { if (e.target.id !== 'n-dire') return; e.preventDefault(); const i = $('#n-mot'), v = i.value.trim(); if (!v) return; i.value = ''; if (/^\d*d\d+([+-]\d+)?$/i.test(v.replace(/\s/g, '')) && libre(v)) return; annoncer(moi(), '', '', v, '', null, true, { mot: true }); });
  document.addEventListener('keydown', e => {
    if (!$('#n-ecran') || ui.modale) return;
    if (e.key === 'Escape') { if (Jeu.visee) return A.jstop(); if (regle) { regle = false; return dessinerBas(); } const f = [...fens].sort((a, b) => b.z - a.z)[0]; if (f) fermerFen(f.k); return; }
    if (e.target.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return; const k = /^(?:Digit|Numpad)(\d)$/.exec(e.code), c = k && barre()[(+k[1] + 9) % 10]; if (c) { e.preventDefault(); agir(c); }
  });
  // Déplacer une fenêtre par son titre ; sur téléphone, la tirer vers le bas la ferme.
  let f0 = null; document.addEventListener('pointerdown', e => { const s = e.target.closest?.('.n-fen'); if (!s) return; const f = fens.find(x => x.k === s.dataset.k); if (!f) return; f.z = ++z; if (!TEL()) s.style.zIndex = f.z; if (e.target.closest('.n-fen>header') && !e.target.closest('button')) f0 = { f, s, x: e.clientX - f.x, y: e.clientY - f.y, y0: e.clientY }; });
  document.addEventListener('pointermove', e => { if (!f0) return; if (TEL()) { f0.s.style.transform = `translateY(${Math.max(0, e.clientY - f0.y0)}px)`; return; } f0.f.x = Math.min(innerWidth - 90, Math.max(90 - f0.f.w, e.clientX - f0.x)); f0.f.y = Math.min(innerHeight - 60, Math.max(0, e.clientY - f0.y)); f0.s.style.left = f0.f.x + 'px'; f0.s.style.top = f0.f.y + 'px'; });
  const fin0 = e => { if (!f0) return; const f = f0; f0 = null; if (TEL()) { f.s.style.transform = ''; if (e.type === 'pointerup' && e.clientY - f.y0 > 90) fermerFen(f.f.k); } }; document.addEventListener('pointerup', fin0); document.addEventListener('pointercancel', fin0);
  // Glisser : tout ce qui se lance, s'utilise ou s'équipe va sur la barre ; une case lâchée dehors est enlevée ; un objet va du sac au mannequin et retour.
  let tire = ''; const but = e => e.target.closest?.('[data-case],#n-barre,.n-sac,.mannequin'), net = () => document.querySelectorAll('.n-sur').forEach(x => x.classList.remove('n-sur'));
  document.addEventListener('pointerover', e => { if (TOUCHE || !e.target.closest) return; const x = e.target.closest('.n-fen [data-a]'); if (x && !x.draggable && cleDe(x) && !x.closest('svg')) x.draggable = true; });
  document.addEventListener('dragstart', e => { if (!e.target.closest?.('#n-ecran')) return; tire = e.target.dataset?.tire || cleDe(e.target); if (!tire) return; e.dataTransfer.setData('text/plain', tire); e.dataTransfer.effectAllowed = 'copyMove'; });
  document.addEventListener('dragover', e => { if (!tire) return; const c = but(e); net(); if (c || tire.startsWith('case|')) e.preventDefault(); c?.classList.add('n-sur'); });
  document.addEventListener('dragend', () => { tire = ''; net(); });
  document.addEventListener('drop', e => {
    const k = tire, c = but(e); tire = ''; net(); if (!k) return; const b = barre(), id = k.slice(k.indexOf('|') + 1), p = moi();
    if (k.startsWith('case|') && !e.target.closest('#n-barre')) { e.preventDefault(); return enlever(+id); } if (!c) return; e.preventDefault();
    if (c.dataset.case !== undefined) { const i = +c.dataset.case; if (k.startsWith('case|')) [b[i], b[+id]] = [b[+id], b[i]]; else { const x = pourBarre(k), deja = b.indexOf(x); if (deja >= 0) b[deja] = ''; b[i] = x; } return garder(b); }
    if (c.id === 'n-barre') { if (!k.startsWith('case|')) ajouter(pourBarre(k)); return; } if (!/^(obj|att)\|/.test(k)) return; const x = R.objet(p, id), porte = Object.values(p.equip).includes(id); if (!x) return;
    if (c.matches('.mannequin')) { const s = e.target.closest('.case,.zone')?.dataset.v; if (s && !R.peutAller(x, s)) return dire(`${x.nom} ne va pas là.`); return s ? A.equiper(id + '|' + s) : porte ? undefined : A.porter(id); }
    if (porte) return A.porter(id); const avant = e.target.closest('[data-objet]')?.dataset.objet, l = [...document.querySelectorAll('.n-sac [data-objet]')].map(y => y.dataset.objet).filter(y => y !== id); l.splice(avant ? l.indexOf(avant) : l.length, 0, id); p.ordreSac = l; maj();
  });
  // Bulle au survol de la barre et du sac, à la souris seulement.
  const bulle = Object.assign(document.createElement('div'), { id: 'n-bulle', hidden: true }); document.body.append(bulle);
  document.addEventListener('pointerover', e => {
    const t = e.pointerType === 'mouse' && !tire && e.target.closest?.('#n-ecran [data-objet],#n-ecran [data-case]'), i = t && $('#n-ecran') && lire(t.dataset.objet ? 'obj|' + t.dataset.objet : barre()[+t.dataset.case] || ''); if (!i) { bulle.hidden = true; return; }
    const non = empeche(i), c = nomCout(i); bulle.innerHTML = t.dataset.objet ? Bulle.html(moi(), i.o) : `<b>${h(i.nom)}</b>${c ? `<i>${c}</i>` : ''}${h((i.dit || i.sous || '').slice(0, 240))}${non ? `<br><span class="baisse">${h(non)}</span>` : ''}`; bulle.hidden = false;
    const r = t.getBoundingClientRect(), w = bulle.offsetWidth, H = bulle.offsetHeight; bulle.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + 'px'; bulle.style.top = Math.max(4, r.top - H - 8 > 4 ? r.top - H - 8 : Math.min(innerHeight - H - 4, r.bottom + 8)) + 'px';
  });
  let large = ETROIT(); addEventListener('resize', () => { if (large !== ETROIT()) { large = ETROIT(); chat = !large; } if ($('#n-ecran')) dessiner(); });
  return { actif, moi, dessiner: dessinerTout, clic, menuPour, chat: dessinerChat, bas: dessinerBas };
};
