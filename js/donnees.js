/* Sauvegarde de cet appareil. Tout passe par cet objet ; ligne.js envoie ensuite les changements à la table. */
const VERSION = 'bêta 0.95'; // à changer avec VERSIONS.md à chaque version publiée
const Donnees = (() => {
  // « ?appareil=nom », sur le Mac seulement : un deuxième appareil pour essayer, sans toucher aux vraies données.
  const essai = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('appareil');
  const CLE = 'compagnon-arda.v1' + (essai ? '.' + essai : '');
  const vide = () => ({ version: 1, persos: [], biblio: [], jets: [], table: [], compagnons: [], repos: {}, notes: [], tableau: [], rencontre: null, scenes: {}, jeux: {}, fonds: {}, jeu: {} });
  let etat = vide(), erreur = '';
  try { const t = localStorage.getItem(CLE); if (t) etat = { ...vide(), ...JSON.parse(t) }; }
  catch (e) { erreur = 'La sauvegarde de cet appareil est illisible. Une copie a été mise de côté.'; try { localStorage.setItem(CLE + '.illisible', localStorage.getItem(CLE)); } catch (x) { /* mémoire pleine */ } }
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  let apres = () => {}, fige = false; // fige : un autre onglet a pris la main, celui-ci n'écrit plus rien
  function garder(recu) {
    if (fige) return true;
    try { localStorage.setItem(CLE, JSON.stringify(etat)); if (recu !== true) apres(); return true; }
    catch (e) { return false; }
  }
  // Avant de rejoindre une table : les données de l'appareil sont gardées à part, puis on repart à vide.
  function mettreDeCote() {
    if (etat.persos.length) { try { localStorage.setItem(CLE + '.avant-table', JSON.stringify({ ...etat, biblio: [] })); } catch (e) { return false; } }
    etat = vide(); return true;
  }
  const copie = x => JSON.parse(JSON.stringify(x));
  const nouveauPerso = () => ({
    id: id(), nom: '', portrait: '', race: { nom: '' }, historique: { nom: '' }, alignement: '', xp: 0, classes: [{ nom: '', niveau: 1, de: 8, sousClasse: '' }],
    caracs: { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 }, sauvegardes: {}, competences: {}, maitrises: [], pvMax: 8, pv: 8, pvTemp: 0,
    dvUtilises: 0, mort: { s: 0, e: 0 }, fatigue: 0, faim: 0, etats: [], inspiration: false, vitesse: '', traits: {}, capacites: [], compteurs: [], compsMaison: [], sac: [], equip: {},
    monnaie: { pc: 0, pa: 0, pe: 0, po: 0, pp: 0 }, forces: {}, notes: '', sorts: [], incantation: '', emplSorts: {}, emplCourt: false, prepMax: '',
  });
  // Les fiches créées avant une mise à jour reçoivent les rubriques ajoutées depuis.
  etat.persos = etat.persos.map(p => ({ ...nouveauPerso(), ...p }));
  // Ajoute une seule fois chaque liste livrée avec l'app. Un élément supprimé par le MJ ne revient pas.
  function installer(livres) {
    etat.livres = etat.livres || []; let nb = 0;
    livres.filter(l => !etat.livres.includes(l.cle)).forEach(l => {
      // Liste corrigée : l'élément déjà présent est remplacé, et les fiches reliées suivent.
      if (l.remplacer) (l.elements || []).forEach(e => { const b = etat.biblio.find(x => x.type === e.type && Import.plat(x.nom) === Import.plat(e.nom)); if (!b) return; Object.assign(b, copie(e)); nb++;
        const { id: libId, noteMJ, essai, ...data } = copie(b); etat.persos.forEach(p => (p.classes || []).forEach(c => { if (c.libId === libId) c.data = copie(data); })); });
      if (l.charisme) etat.persos.filter(p => p.nom === l.charisme.nom).forEach(p => { const d = l.charisme.val - Regles.calculer(p).scores.cha; if (d > 0) { p.caracs.cha = (Number(p.caracs.cha) || 0) + d; nb++; } });
      (l.elements || []).forEach(e => { const i = etat.biblio.findIndex(b => b.type === e.type && Import.plat(b.nom) === Import.plat(e.nom)); if (i < 0) { etat.biblio.push({ ...copie(e), id: id() }); nb++; } else if (/coupée dans le PDF\.\)$/.test(etat.biblio[i].description || '')) { etat.biblio[i].description = e.description; nb++; } else if (etat.biblio[i].essai) { etat.biblio[i] = { ...copie(e), id: etat.biblio[i].id }; nb++; } });
      if (l.complements) { // effets des objets : ajoutés dans la bibliothèque et sur les objets déjà donnés
        const c = new Map(l.complements.map(x => [Import.plat(x.nom), x]));
        [...etat.biblio.filter(b => b.type === 'objet'), ...etat.persos.flatMap(p => p.sac || [])].forEach(o => { const x = c.get(Import.plat(o.nom)); if (x && !o.pouvoirs) { completer(o, copie(x)); nb++; } });
      }
      (l.valeurs || []).forEach(([nom, rations, genre]) => [...etat.biblio.filter(b => b.type === 'objet'), ...etat.persos.flatMap(p => p.sac || [])].forEach(o => { if (Import.plat(o.nom) === Import.plat(nom) && o.rations === undefined) { o.rations = rations; o.categorie = 'nourriture'; if (genre) o.genre = genre; nb++; } }));
      // Compteurs devenus inutiles : un aliment déjà compté dans le sac.
      if (l.compteursEnDouble) etat.persos.forEach(p => { p.compteurs = (p.compteurs || []).filter(c => { const o = (p.sac || []).find(x => x.categorie === 'nourriture' && Import.plat(x.nom) === Import.plat(c.nom)); const oter = o && (Import.plat(c.nom) === 'canard' || Number(c.val) === Number(o.qte)); if (oter) nb++; return !oter; }); });
      // La « Réserve magique » de Roll20 était la limite de sorts préparés : gardée à la main seulement si elle diffère de la règle.
      if (l.reservePrepares) etat.persos.forEach(p => { p.compteurs = (p.compteurs || []).filter(c => { if (Import.plat(c.nom) !== 'reserve magique') return true; const v = Number(c.val) || 0; if (v && v !== Regles.reglePrep(p)) p.prepMax = v; nb++; return false; }); });
      Object.entries(l.portraits || {}).forEach(([nom, f]) => etat.persos.forEach(p => { if (!p.portrait && Import.plat(p.nom) === Import.plat(nom)) { p.portrait = `images/portraits/${f}.jpg`; nb++; } }));
      // Fiches en texte libre : reliées à la bibliothèque quand le nom est exactement le même.
      if (l.lierFiches) etat.persos.forEach(p => [['race', p.race], ['historique', p.historique], ...(p.classes || []).map(c => ['classe', c])].forEach(([type, o]) => {
        if (!o?.nom || o.libId) return;
        const b = etat.biblio.find(x => x.type === type && Import.plat(x.nom) === Import.plat(o.nom)); if (!b) return;
        const { id: libId, noteMJ, essai, ...data } = copie(b); Object.assign(o, { libId, nom: b.nom, data }); nb++;
        if (type !== 'classe') return;
        o.de = Number(b.de) || 8;
        const s = o.sousClasse && (b.sousClasses || []).find(x => Import.plat(x.nom).includes(Import.plat(o.sousClasse))); if (s) o.sousClasse = s.nom;
      }));
      if (l.regleSorts) etat.persos.filter(p => Import.plat(p.nom) === Import.plat(l.regleSorts.perso) && Number(p.prepMax) === l.regleSorts.limite).forEach(p => {
        p.prepMax = ''; nb++; const s = p.sorts.find(x => x.prepare && Import.plat(x.nom) === Import.plat(l.regleSorts.decocher));
        if (s && Regles.prepares(p) > Regles.limitePrep(p)) s.prepare = false;
      });
      // Notes de campagne : secrets du MJ, installées sur le Mac seulement (fichier vidé pour tout autre appareil).
      // Corrections d'une note déjà installée : seulement si le MJ n'a pas changé la rubrique entre-temps.
      Object.entries(l.corrige || {}).forEach(([k, c]) => { const x = etat.notes.find(y => y.id === k); if (!x) return; let fait = 0; Object.entries(c).forEach(([r, [avant, apres]]) => { if ((x[r] || '') === avant) { x[r] = apres; fait = 1; } }); nb += fait; });
      (l.notes || []).forEach(x => { if (!etat.notes.some(y => y.id === x.id)) { etat.notes.push(copie(x)); nb++; } });
      // Scènes de la table de jeu, prêtes avec leurs murs : fermées aux joueurs.
      (l.scenes || []).forEach(s => { if (!etat.scenes[s.id]) { etat.scenes[s.id] = copie(s); nb++; } });
      etat.livres.push(l.cle);
    });
    return nb;
  }
  function completer(o, x) {
    o.pouvoirs = x.pouvoirs; o.effets = o.effets || [];
    if (x.remplace) o.effets = x.remplace;
    (x.effets || []).forEach(e => { if (!o.effets.some(y => y.cible === e.cible && (y.mode || '') === (e.mode || '') && (y.condition || '') === (e.condition || ''))) o.effets.push(e); });
    if (x.passif) o.passif = true;
    if (x.maitrises && !o.maitrises) o.maitrises = x.maitrises;
    if (x.emplacements && !(o.emplacements || []).length) o.emplacements = x.emplacements;
  }
  function importer(texte) {
    const d = JSON.parse(texte);
    if (!d || !Array.isArray(d.persos) || !Array.isArray(d.biblio)) throw new Error('format');
    const avant = etat;
    etat = { ...vide(), ...d, persos: d.persos.map(p => ({ ...nouveauPerso(), ...p })) };
    if (garder()) return true;
    etat = avant; return false;
  }
  return { cle: CLE, set apres(f) { apres = f; }, figer() { fige = true; }, mettreDeCote, get etat() { return etat; }, get erreur() { return erreur; }, id, garder, copie, nouveauPerso, importer, installer, exporter: () => JSON.stringify(etat, null, 1) };
})();
