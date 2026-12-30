/* Compteur de rencontre du MJ : qui joue, dans quel ordre, quel round. Ne contient que les règles, l'écran est dans app.js.
   etat.rencontre = { round, tour, vus, lignes: [{ id, nom, perso | note, init, dex, pv, pvMax, ca, memo }] }
   Les PV d'un personnage restent sur sa fiche, jamais copiés ici. */
const Rencontre = (() => {
  const D = Donnees, R = Regles, n = R.n;
  const annonces = () => D.etat.table.filter(a => a.init !== undefined).map(a => a.id);
  // Les jets d'initiative déjà au journal quand la rencontre commence ne comptent pas.
  const neuve = () => ({ id: D.id(), round: 1, tour: '', vus: annonces(), lignes: [] });
  const la = () => D.etat.rencontre || (D.etat.rencontre = neuve());
  const perso = l => l.perso && D.etat.persos.find(p => p.id === l.perso);
  const sonne = l => !l.perso && l.pvMax !== null && n(l.pv) <= 0; // une créature à 0 PV ne joue plus
  const ordre = () => [...la().lignes].sort((a, b) => (b.init !== null) - (a.init !== null) || n(b.init) - n(a.init) || n(b.dex) - n(a.dex) || a.nom.localeCompare(b.nom, 'fr', { numeric: true }));
  const d20 = bonus => R.lancer({ bonus });
  function ajouterPerso(p) {
    let l = la().lignes.find(x => x.perso === p.id); if (l) return l;
    l = { id: 'p-' + p.id, perso: p.id, nom: p.nom || 'Sans nom', init: null, dex: R.calculer(p).init.total, memo: '' }; la().lignes.push(l); return l;
  }
  function ajouterBete(x, nb = 1) {
    const f = Bestiaire.lire(x), L = la().lignes, pairs = L.filter(l => l.note === x.id), seul = pairs.length === 1 && pairs[0].nom === x.titre;
    if (seul) pairs[0].nom = x.titre + ' 1';
    let k = Math.max(0, ...pairs.map(l => n((/ (\d+)$/.exec(l.nom) || [])[1])));
    const plusieurs = nb > 1 || pairs.length > 0, neufs = Array.from({ length: Math.min(30, Math.max(1, nb)) }, () => ({ id: D.id(), note: x.id, nom: plusieurs ? `${x.titre} ${++k}` : x.titre, init: null, dex: f.init, pv: f.pv ?? null, pvMax: f.pv ?? null, ca: f.ca ?? null, memo: '' }));
    L.push(...neufs); return neufs;
  }
  // Règle D&D 5 : le MJ lance une seule fois pour un groupe de créatures identiques.
  function lancerGroupe(note) { const l = la().lignes.filter(x => x.note === note), libres = l.filter(x => x.init === null), r = d20(l[0]?.dex); (libres.length ? libres : l).forEach(x => { x.init = r.total; }); return r; }
  function lancerBetes() { const g = [...new Set(la().lignes.filter(l => l.note && l.init === null).map(l => l.note))]; return g.map(note => ({ note, r: lancerGroupe(note) })); }
  function avancer(sens) {
    const E = la(), l = ordre().filter(x => x.init !== null && (!sonne(x) || x.id === E.tour)), jouent = l.filter(x => !sonne(x)); if (!jouent.length) return;
    const i = l.findIndex(x => x.id === E.tour);
    if (i < 0) { E.tour = jouent[0].id; return; }
    for (let k = i + sens; ; k += sens) {
      if (k >= l.length) { E.round++; k = 0; } else if (k < 0) { if (E.round < 2) return; E.round--; k = l.length - 1; }
      if (!sonne(l[k])) { E.tour = l[k].id; return; }
    }
  }
  function oter(id) { const E = la(); if (E.tour === id) { avancer(1); if (E.tour === id) E.tour = ''; } E.lignes = E.lignes.filter(l => l.id !== id); }
  // Les jets d'initiative des joueurs, arrivés par le journal de la table, prennent leur place tout seuls. Le plus récent compte.
  function relever() {
    if (Ligne.joueur) return [];
    const E = la(), neufs = D.etat.table.filter(a => a.init !== undefined && !E.vus.includes(a.id)).reverse(); if (!neufs.length) return [];
    const faits = neufs.map(a => { const p = D.etat.persos.find(x => x.id === a.pid); if (!p) return null; const l = ajouterPerso(p); l.init = n(a.init); return `${l.nom} ${l.init}`; }).filter(Boolean);
    E.vus = [...new Set([...E.vus, ...neufs.map(a => a.id)])].filter(id => D.etat.table.some(a => a.id === id)); return faits;
  }
  // Multiplicateur du meneur (demande du MJ) : dégâts des joueurs sur les créatures, le temps d'un combat. Appliqué dans Jeu.relever ; les joueurs ne le voient pas.
  const MULTS = [1, 1.25, 1.5, 2, 3, 4, 5], choixMult = () => { const m = n(la().mult) || 1; return `<label class="r-mult ${m > 1 ? 'on' : ''}" title="Dégâts des joueurs sur les créatures. Les joueurs ne le voient pas."><span>Dégâts joueurs</span><select data-mult aria-label="Multiplicateur des dégâts des joueurs">${MULTS.map(x => `<option value="${x}" ${x === m ? 'selected' : ''}>× ${String(x).replace('.', ',')}</option>`).join('')}</select></label>`; };
  const finir = () => { D.etat.rencontre = neuve(); };
  return { la, ordre, perso, sonne, ajouterPerso, ajouterBete, lancerGroupe, lancerBetes, avancer, oter, relever, finir, choixMult };
})();
