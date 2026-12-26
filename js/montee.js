/* Montée de niveau : ce que donne le niveau suivant d'une classe et les choix à faire, comme dans Baldur's Gate 3.
   Tout est calculé sur une copie de la fiche : rien ne change avant « Valider ». Tables dans niveaux.js. */
const Montee = (() => {
  const R = Regles, n = R.n, N = R.normal, T = NIVEAUX.classes, C = NIVEAUX.choix;
  const plat = s => N(String(s || '').replace(/[’]/g, "'").replace(/\(.*?\)/g, '')).trim();
  const borne = l => Math.max(1, Math.min(20, l)) - 1;
  const NOM = { for: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', sag: 'Sagesse', cha: 'Charisme' };

  /* Multiclassage : 13 dans la caractéristique de chaque classe, la nouvelle et les anciennes (« | » : l'une ou l'autre). */
  const PREREQ = { Artificier: ['int'], Barbare: ['for'], Barde: ['cha'], Clerc: ['sag'], Druide: ['sag'], Ensorceleur: ['cha'], Guerrier: ['for|dex'], Magicien: ['int'],
    Moine: ['dex', 'sag'], Paladin: ['for', 'cha'], 'Rôdeur': ['dex', 'sag'], Roublard: ['dex'], Sorcier: ['cha'] };
  const manquePrereq = (classes, scores) => [...new Set(classes.flatMap(c => (PREREQ[c] || []).filter(x => !x.split('|').some(k => scores[k] >= 13)).map(x => `${x.split('|').map(k => NOM[k]).join(' ou ')} 13 (${c})`)))];

  const tiersDe = k => (T[k.nom]?.tiers || []).find(t => plat(k.sousClasse) === plat(t.voie));
  /* La magie d'une classe à un niveau donné. */
  function magie(k) {
    const t = T[k.nom] || {}, l = n(k.niveau), i = borne(l), pb = 2 + Math.floor((Math.max(1, l) - 1) / 4);
    const x = tiersDe(k);
    if (x) {
      const max = x.points ? [0, 0, 1, 2, 3, 3, 4][pb] || 1 : x.emplacements[i].filter(v => v).length;
      return { genre: 'connus', liste: x.liste, tours: l ? x.tours[i] : 0, connus: l ? x.connus[i] : 0, max: l >= 3 ? max : 0 };
    }
    const places = k.data?.emplacements?.[i] || [], max = k.nom === 'Sorcier' ? (l ? t.pacteNiveau[i] : 0) : places.reduce((m, v, j) => v ? j + 1 : m, 0);
    if (!l) return { genre: '', liste: k.nom, tours: 0, connus: 0, max: 0 };
    const genre = t.connus ? 'connus' : ['Clerc', 'Druide', 'Magicien', 'Paladin', 'Artificier'].includes(k.nom) ? 'prepare' : '';
    return { genre, liste: k.nom, tours: t.tours?.[i] || 0, connus: t.connus?.[i] || 0, max };
  }
  const limite = (k, mods) => { const r = { Clerc: ['sag', 1], Druide: ['sag', 1], Magicien: ['int', 1], Artificier: ['int', 2], Paladin: ['cha', 2] }[k.nom]; return r ? Math.max(1, mods[r[0]] + Math.floor(k.niveau / r[1])) : 0; };

  /* Emplacements de sorts. Jamais baissés (saisis à la main), sauf la magie de pacte dont le niveau monte. */
  function places(q, table) {
    const PART = { Paladin: l => Math.floor(l / 2), 'Rôdeur': l => Math.floor(l / 2), Artificier: l => Math.ceil(l / 2) };
    const tiers = k => tiersDe(k)?.emplacements;
    const l = q.classes.filter(k => n(k.niveau) > 0 && (k.data?.emplacements || tiers(k)));
    const pacte = q.classes.find(k => k.nom === 'Sorcier' && k.data && n(k.niveau));
    if (!l.length) {
      if (!pacte || q.classes.some(k => k !== pacte && magie(k).max)) return {};
      const i = borne(pacte.niveau), niv = T.Sorcier.pacteNiveau[i];
      return Object.fromEntries([1, 2, 3, 4, 5].map(j => [j, j === niv ? T.Sorcier.pactePlaces[i] : 0]).filter(([j, v]) => v !== n(q.emplSorts?.[j]?.max)));
    }
    let ligne;
    if (l.length === 1) ligne = tiers(l[0]) ? tiers(l[0])[borne(l[0].niveau)] : l[0].data.emplacements[borne(l[0].niveau)];
    else {
      const niv = l.reduce((t, k) => t + (tiers(k) ? Math.floor(k.niveau / 3) : PART[k.nom] ? PART[k.nom](n(k.niveau)) : n(k.niveau)), 0);
      ligne = niv ? table?.[borne(niv)] : [];
    }
    return Object.fromEntries((ligne || []).map((v, i) => [i + 1, v]).filter(([i, v]) => v > n(q.emplSorts?.[i]?.max)));
  }

  /* Réserves qui grandissent avec le niveau. */
  function reserves(q) {
    const l = [];
    q.classes.forEach(k => {
      const niv = n(k.niveau), t = tiersDe(k);
      if (k.nom === 'Ensorceleur' && niv >= 2) l.push(['Points de sorcellerie', niv, 'long']);
      if (t?.points && niv >= 3) l.push(['Points de sorcellerie', niv, 'long']);
      if (k.nom === 'Moine' && niv >= 2) l.push(['Points de ki', niv, 'court']);
      if (k.nom === 'Barbare' && niv < 20) l.push(['Rage', niv >= 17 ? 6 : niv >= 12 ? 5 : niv >= 6 ? 4 : niv >= 3 ? 3 : 2, 'long']);
    });
    return l.reduce((m, [nom, max, recharge]) => m.set(nom, { max: (m.get(nom)?.max || 0) + max, recharge }), new Map());
  }

  /* p : la fiche. m : les choix en cours. ctx : { biblio, classesSort, copieClasse } */
  function calculer(p, m, ctx) {
    const q = JSON.parse(JSON.stringify(p)), avant = R.calculer(p), lib = t => ctx.biblio.filter(b => b.type === t);
    let i = m.idx;
    if (i === 'nouvelle') { const b = ctx.biblio.find(x => x.id === m.classe); q.classes.push(ctx.copieClasse(b)); i = q.classes.length - 1; }
    const k = q.classes[i], data = k.data || {}, ancien = { ...k }, neuve = !n(k.niveau), multi = m.idx === 'nouvelle' && p.classes.length > 0;
    k.niveau = n(k.niveau) + 1;
    const officielle = !!k.data && !!(T[k.nom] || k.nom === 'Barbare' || k.nom === 'Moine');
    const sections = [], recus = [], introuvables = [], sel = m.sel || (m.sel = {});

    /* Une liste à choisir. nb : nombre exact demandé ; max : au plus. */
    function choix(cle, titre, liste, o = {}) {
      const ids = new Set(liste.map(x => x.id));
      let pris = (sel[cle] ?? o.defaut ?? []).filter(x => ids.has(x));
      const nb = o.max !== undefined ? undefined : Math.min(o.nb ?? 1, liste.length);
      const haut = o.max ?? nb;
      pris = pris.slice(0, Math.max(haut, o.defaut && sel[cle] === undefined ? pris.length : 0));
      const bon = nb !== undefined ? pris.length === nb : pris.length <= haut && pris.length >= (o.min || 0);
      sections.push({ cle, titre, liste, pris, nb, max: haut, min: o.min || 0, bon, aide: o.aide || '', sorts: ['tours', 'oublie', 'sorts', 'arcanum', 'grimoire', 'prepare'].includes(cle) || !!liste[0]?.groupe });
      return pris.map(id => liste.find(x => x.id === id));
    }
    const capacite = (nom, origine, texte, plus) => q.capacites.push({ id: Math.random().toString(36).slice(2, 10), nom, origine, texte: texte || '', effets: [], ...plus });
    const deja = debut => q.capacites.filter(c => c.nom.startsWith(debut)).map(c => plat(c.nom.slice(debut.length)));
    const options = (liste, debut) => liste.map(([nom, texte]) => ({ id: nom, nom, texte })).filter(x => !deja(debut).includes(plat(x.nom)));
    const ajouter = (cle, titre, origine, debut, liste, o) => choix(cle, titre, options(liste, debut), o).forEach(x => capacite(debut + x.nom, origine, x.texte));

    // Sous-classe, au bon niveau seulement.
    const voie = !!data.sousClasses?.length && !ancien.sousClasse && k.niveau >= ctx.niveauVoie(data);
    if (voie) k.sousClasse = m.voie || '';

    // Caractéristiques ou don.
    const asiOfferte = data.ameliorations ? data.ameliorations.includes(k.niveau) : !k.data;
    let don = null;
    if (asiOfferte) {
      const plus = (c, v) => { if (c) q.caracs[c] = n(q.caracs[c]) + Math.max(0, Math.min(v, 20 - avant.scores[c])); };
      if (m.asi === 'deux') plus(m.car1, 2);
      if (m.asi === 'un' && m.car1 !== m.car2) { plus(m.car1, 1); plus(m.car2, 1); }
      don = m.asi === 'don' && ctx.biblio.find(b => b.id === m.don);
      if (don) { const { id, noteMJ, essai, ...r } = JSON.parse(JSON.stringify(don)); q.capacites.push({ ...r, id: 'don-' + id, libId: id }); }
    }

    const nom = officielle ? k.nom : '', origine = 'Choix : ' + k.nom;
    // Compétence donnée par le multiclassage.
    if (multi && ['Barde', 'Rôdeur', 'Roublard'].includes(nom)) {
      const libres = R.COMPETENCES.filter(([c]) => !avant.comp[c].maitrise && (nom === 'Barde' || (data.listeComp || []).includes(c)));
      choix('maitrise', 'Compétence', libres.map(([id, t]) => ({ id, nom: t }))).forEach(x => { q.competences = { ...q.competences, [x.id]: 1 }; });
    }
    if (nom === 'Clerc' && !(q.domaines || []).length) {
      const pris = choix('domaine', 'Domaine divin', Object.keys(NIVEAUX.domaines).map(d => ({ id: d, nom: d, texte: 'Sorts : ' + Object.values(NIVEAUX.domaines[d]).flat().join(', ') })), { max: 2, min: 1, aide: 'Un ou deux, selon la divinité.' });
      q.domaines = pris.map(x => x.id);
    }
    // Choix propres à la classe, au niveau prévu.
    const L = k.niveau, a = (...v) => v.includes(L);
    if ((nom === 'Guerrier' && L === 1) || (['Paladin', 'Rôdeur'].includes(nom) && L === 2) || (nom === 'Guerrier' && L === 10 && plat(k.sousClasse) === 'champion'))
      ajouter('style', 'Style de combat', origine, 'Style de combat : ', C.style[nom], {});
    if (nom === 'Ensorceleur' && a(3, 10, 17)) ajouter('meta', 'Métamagie', origine, 'Métamagie : ', C.meta, { nb: L === 3 ? 2 : 1 });
    if (nom === 'Sorcier' && L >= 3 && !deja('Pacte ').length) choix('pacte', 'Pacte', C.pacte.map(([id, texte]) => ({ id, nom: id, texte }))).forEach(x => capacite(x.nom, origine, x.texte));
    if (nom === 'Rôdeur' && a(1, 6, 14)) ajouter('ennemi', 'Ennemi juré', origine, 'Ennemi juré : ', C.ennemi.map(x => [x, '']), {});
    if (nom === 'Rôdeur' && a(1, 6, 10)) ajouter('terrain', 'Terrain de prédilection', origine, 'Terrain : ', C.terrain.map(x => [x, '']), {});
    if ((nom === 'Barde' && a(3, 10)) || (nom === 'Roublard' && a(1, 6))) {
      const calc = R.calculer(q), l = R.COMPETENCES.filter(([c]) => calc.comp[c].maitrise === 1).map(([id, t]) => ({ id, nom: t }));
      if (nom === 'Roublard' && !deja('Expertise : ').length) l.push({ id: 'voleur', nom: 'Outils de voleur' });
      choix('expertise', 'Expertise', l, { nb: 2, aide: 'Le bonus de maîtrise est doublé.' }).forEach(x => { if (x.id === 'voleur') capacite('Expertise : outils de voleur', origine, 'Bonus de maîtrise doublé avec les outils de voleur.'); else q.competences = { ...q.competences, [x.id]: 2 }; });
    }
    // Imprégnations de l'artificier : connues 4 au niveau 2, puis +2 aux niveaux 6, 10, 14 et 18.
    if (nom === 'Artificier' && L >= 2) {
      const connues = l => [2, 6, 10, 14, 18].filter(x => x <= l).length * 2 + (l >= 2 ? 2 : 0);
      const miennes = q.capacites.filter(c => c.nom.startsWith('Imprégnation : '));
      let rendues = 0;
      if (miennes.length) {
        const x = choix('oublie-imp', 'Remplacer une imprégnation (facultatif)', miennes.map(c => ({ id: c.id, nom: c.nom.slice(15), texte: c.texte })), { max: 1 });
        x.forEach(o => { q.capacites = q.capacites.filter(c => c.id !== o.id); }); rendues = x.length;
      }
      const nb = connues(L) - connues(n(ancien.niveau)) + rendues;
      if (nb > 0) choix('impregnations', 'Imprégnations', C.impregnations.filter(x => x.niveau <= L && !deja('Imprégnation : ').includes(plat(x.nom)) && !miennes.some(c => c.nom === 'Imprégnation : ' + x.nom)).map(x => ({ id: x.nom, nom: x.nom, texte: x.texte })), { nb })
        .forEach(x => capacite('Imprégnation : ' + x.nom, origine, x.texte));
    }
    // Invocations occultes.
    if (nom === 'Sorcier') {
      const t = T.Sorcier.invocations, delta = t[borne(L)] - (ancien.niveau ? t[borne(ancien.niveau)] : 0);
      const miennes = q.capacites.filter(c => /^Sorcier : /.test(c.origine || ''));
      let rendues = 0;
      if (miennes.length) {
        const x = choix('oublie-inv', 'Remplacer une invocation (facultatif)', miennes.map(c => ({ id: c.id, nom: c.nom, texte: c.texte })), { max: 1 });
        x.forEach(o => { q.capacites = q.capacites.filter(c => c.id !== o.id); }); rendues = x.length;
      }
      if (delta + rendues > 0) {
        const pactes = q.capacites.map(c => plat(c.nom)), sorts = q.sorts.map(s => plat(s.nom));
        const permise = b => { const pre = /Prérequis\s*:\s*([^\n]+)/.exec(b.texte || '')?.[1] || '', niv = +(/niveau (\d+)/i.exec(pre)?.[1] || 0), pc = /pacte d[eu] ?(?:la )?(\S+)/i.exec(pre)?.[1];
          return niv <= L && (!pc || pactes.some(x => x.startsWith('pacte') && x.includes(plat(pc)))) && (!/explosion occulte/i.test(pre) || sorts.includes('explosion occulte') || (sel.tours || []).some(id => plat(ctx.biblio.find(b => b.id === id)?.nom) === 'explosion occulte')); };
        const l = lib('capacite').filter(b => /^Sorcier : /.test(b.origine || '') && permise(b) && !q.capacites.some(c => plat(c.nom) === plat(b.nom)));
        choix('invocations', 'Invocations occultes', l.map(b => ({ id: b.id, nom: b.nom, texte: b.texte })), { nb: delta + rendues }).forEach(x => { const { id, noteMJ, essai, ...r } = JSON.parse(JSON.stringify(ctx.biblio.find(b => b.id === x.id))); q.capacites.push({ ...r, id: 'inv-' + id, libId: id }); });
      }
    }

    /* Sorts */
    const mg = magie(k), mg0 = magie(ancien), tous = lib('sort');
    const trouve = s => tous.find(b => plat(b.nom) === plat(s)) || tous.find(b => plat(b.aussi) === plat(s));
    const surFiche = b => q.sorts.find(s => s.libId === b.id || plat(s.nom) === plat(b.nom));
    const ligne = b => ({ id: b.id, nom: b.nom, groupe: n(b.niveau) ? 'Niveau ' + n(b.niveau) : 'Tours de magie', sous: b.ecole || '', texte: b.description || '' });
    const trier = l => l.sort((x, y) => n(x.niveau) - n(y.niveau) || x.nom.localeCompare(y.nom, 'fr'));
    const delaListe = liste => tous.filter(b => ctx.classesSort(b).some(c => c.split(' (')[0] === liste) || (liste === 'Sorcier' && (NIVEAUX.etendues[k.sousClasse] || []).some(s => plat(s) === plat(b.nom))));
    const apprendre = (b, plus) => { const ici = surFiche(b); if (ici) return Object.assign(ici, plus); const { noteMJ, essai, ...r } = JSON.parse(JSON.stringify(b)); const s = { ...r, libId: b.id, id: 'n-' + b.id, classe: k.nom, ...plus }; q.sorts.push(s); return s; };

    // Choix propres à la sous-classe, à ce niveau.
    const terrain = () => q.capacites.find(c => c.nom.startsWith('Terrain du cercle : '))?.nom.split(' : ')[1];
    const ecole = () => q.capacites.find(c => c.nom.startsWith('École de magie : '))?.nom.split(' : ')[1];
    NIVEAUX.sousClasses.filter(x => x.classe === nom && x.niveau === L && plat(k.sousClasse) === plat(x.voie)).forEach(x => {
      const cle = 'sc-' + x.titre;
      (x.offertes || []).forEach(c => { q.competences = { ...q.competences, [c]: Math.max(1, n(q.competences?.[c])) }; });
      if (x.type === 'cap') ajouter(cle, x.titre, origine, x.titre + ' : ', x.options, { nb: x.nb });
      else if (x.type === 'style') ajouter(cle, x.titre, origine, 'Style de combat : ', x.options, { nb: x.nb });
      else if (x.type === 'carac') choix(cle, x.titre, x.options.map(([id, , plus]) => ({ id, nom: id, plus }))).forEach(o => Object.entries(o.plus).forEach(([c, v]) => { q.caracs[c] = n(q.caracs[c]) + v; }));
      else if (x.type === 'comp') {
        const calc = R.calculer(q), l = R.COMPETENCES.filter(([c]) => x.options.includes(c) && calc.comp[c].maitrise === (x.double ? 1 : 0)).map(([id, t]) => ({ id, nom: t }));
        choix(cle, x.titre, l, { nb: x.nb }).forEach(o => { q.competences = { ...q.competences, [o.id]: x.double ? 2 : 1 }; });
      } else {
        const haut = magie(k).max, tous = lib('sort');
        const l = tous.filter(b => (x.options.length ? x.options.some(s => plat(s) === plat(b.nom) || plat(s) === plat(b.aussi)) : true)
          && (x.niveauSort !== undefined ? n(b.niveau) === x.niveauSort : x.options.length || (n(b.niveau) > 0 && n(b.niveau) <= haut))
          && (!x.liste || ctx.classesSort(b).some(c => c.split(' (')[0] === x.liste)) && (!x.ecole || plat(b.ecole) === plat(ecole()))
          && !q.sorts.some(s => s.libId === b.id || plat(s.nom) === plat(b.nom)));
        if (x.ecole && !ecole()) return;
        choix(cle, x.titre, l.sort((u, v) => n(u.niveau) - n(v.niveau) || u.nom.localeCompare(v.nom, 'fr')).map(b => ({ id: b.id, nom: b.nom, groupe: n(b.niveau) ? 'Niveau ' + n(b.niveau) : 'Tours de magie', sous: b.ecole || '', texte: b.description || '' })), { nb: x.nb })
          .forEach(o => { const { noteMJ, essai, ...r } = JSON.parse(JSON.stringify(tous.find(b => b.id === o.id))); q.sorts.push({ ...r, libId: o.id, id: 'n-' + o.id, classe: k.nom, ...(x.ecole ? { prepare: false } : x.niveauSort === 0 ? {} : { prepare: true, toujours: true }) }); });
      }
    });
    if (nom === 'Magicien' && plat(k.sousClasse) === 'academicien' && L === 10 && NIVEAUX.maitrises[ecole()]) { const [t, x] = NIVEAUX.maitrises[ecole()]; capacite(t, origine, x); }

    // Sorts toujours prêts de la sous-classe et des domaines.
    const donnes = [NIVEAUX.voies[k.sousClasse], NIVEAUX.terrains[terrain()], ...(nom === 'Clerc' ? (q.domaines || []).map(d => NIVEAUX.domaines[d]) : [])].filter(Boolean);
    donnes.forEach(v => Object.entries(v).filter(([niv]) => +niv <= L).forEach(([, l]) => l.forEach(s => {
      const b = trouve(s); if (!b) return introuvables.push(s);
      const ici = surFiche(b); if (ici?.toujours) return;
      apprendre(b, { prepare: true, toujours: true }); recus.push(b.nom);
    })));
    // Métamorphose des listes : nouveaux tours, sorts appris, grimoire, préparation.
    const maxNiv = mg.max, dispo = (liste, min, max) => trier(delaListe(liste).filter(b => n(b.niveau) >= min && n(b.niveau) <= max && !surFiche(b)));
    if (mg.tours > mg0.tours) choix('tours', 'Nouveaux tours de magie', dispo(mg.liste, 0, 0).map(ligne), { nb: mg.tours - mg0.tours }).forEach(x => apprendre(tous.find(b => b.id === x.id)));
    if (mg.genre === 'connus' && maxNiv) {
      let rendus = [];
      const connus = q.sorts.filter(s => n(s.niveau) && !s.toujours && delaListe(mg.liste).some(b => plat(b.nom) === plat(s.nom)));
      if (mg0.connus && connus.length) rendus = choix('oublie', 'Remplacer un sort connu (facultatif)', connus.map(s => ({ id: s.id, nom: s.nom, sous: 'Niveau ' + n(s.niveau), texte: s.description })), { max: 1 });
      const nb = Math.max(0, mg.connus - mg0.connus) + rendus.length;
      // Barde, secrets magiques : ces sorts peuvent venir de n'importe quelle classe.
      const secrets = nom === 'Barde' && a(10, 14, 18);
      const l = secrets ? trier(tous.filter(b => n(b.niveau) && n(b.niveau) <= maxNiv && !surFiche(b))) : dispo(mg.liste, 1, maxNiv);
      rendus.forEach(x => { q.sorts = q.sorts.filter(s => s.id !== x.id); });
      if (nb) choix('sorts', 'Nouveaux sorts appris', l.map(ligne), { nb, aide: secrets ? 'Secrets magiques : sorts de n’importe quelle classe.' : `Jusqu’au niveau ${maxNiv}.` }).forEach(x => apprendre(tous.find(b => b.id === x.id)));
    }
    if (nom === 'Sorcier' && a(11, 13, 15, 17)) { const niv = { 11: 6, 13: 7, 15: 8, 17: 9 }[L]; choix('arcanum', `Arcanum mystique (niveau ${niv})`, dispo('Sorcier', niv, niv).map(ligne)).forEach(x => apprendre(tous.find(b => b.id === x.id), { toujours: true })); }
    if (nom === 'Magicien') choix('grimoire', 'Sorts ajoutés au grimoire', dispo('Magicien', 1, maxNiv).map(ligne), { nb: neuve ? 6 : 2 }).forEach(x => apprendre(tous.find(b => b.id === x.id), { prepare: false }));
    let lim = 0;
    if (mg.genre === 'prepare' && maxNiv) {
      const apres = R.calculer(q); lim = limite(k, apres.mods);
      const base = trier(delaListe(mg.liste).filter(b => n(b.niveau) && n(b.niveau) <= maxNiv && !surFiche(b)?.toujours));
      // Le magicien prépare depuis son grimoire ; les autres depuis toute la liste de leur classe.
      const l = nom === 'Magicien' ? base.filter(surFiche) : base;
      const prets = l.filter(b => surFiche(b)?.prepare).map(b => b.id);
      const pris = choix('prepare', 'Sorts préparés', l.map(ligne), { max: Math.max(lim, 0), defaut: prets.slice(0, lim), aide: `Jusqu’à ${lim}. Tu peux en changer après chaque repos long.` }).map(x => x.id);
      l.forEach(b => { if (pris.includes(b.id)) apprendre(b, { prepare: true }); else if (surFiche(b)) surFiche(b).prepare = false; });
    }

    // Réserves (points de sorcellerie, ki, rage).
    const r0 = reserves(p), comptes = [];
    reserves(q).forEach(({ max, recharge }, nomR) => {
      let c = (q.compteurs = q.compteurs || []).find(x => plat(x.nom) === plat(nomR));
      if (!c) { c = { nom: nomR, val: max, max, recharge }; q.compteurs.push(c); comptes.push(`${nomR} : ${max}`); }
      else if (max > n(c.max)) { c.val = n(c.val) + max - (r0.get(nomR)?.max || n(c.max)); c.max = max; comptes.push(`${nomR} : ${max}`); }
    });

    const apres = R.calculer(q), faces = n(k.de) || 8, moyenne = faces / 2 + 1;
    // Une Constitution qui monte compte aussi pour les niveaux déjà acquis.
    // Au tout premier niveau, le dé de vie est au maximum.
    const premier = p.classes.every(c => !n(c.niveau));
    const pv = premier ? Math.max(1, faces + apres.mods.con) : Math.max(1, (m.de || moyenne) + apres.mods.con) + (apres.mods.con - avant.mods.con) * avant.niveau;
    q.pvMax = n(p.pvMax) + pv; q.pv = n(p.pv) + pv;
    const slots = places(q, ctx.biblio.find(b => b.type === 'classe' && b.nom === 'Barde')?.emplacements);
    Object.entries(slots).forEach(([niv, max]) => { q.emplSorts = q.emplSorts || {}; q.emplSorts[niv] = { use: 0, ...q.emplSorts[niv], max }; q.emplSorts[niv].use = Math.min(n(q.emplSorts[niv].use), max); });
    if (slots && nom === 'Sorcier' && q.classes.length === 1) q.emplCourt = true;

    const cle = c => c.origine + '|' + c.nom, anciennes = new Set(R.capacites(p).map(cle));
    const manque = sections.filter(s => !s.bon).map(s => s.titre);
    if (voie && !m.voie) manque.unshift('Sous-classe');
    if ((m.asi === 'deux' && !m.car1) || (m.asi === 'un' && (!m.car1 || !m.car2 || m.car1 === m.car2)) || (m.asi === 'don' && !m.don)) manque.push('Caractéristiques ou don');
    return { q, k, i, avant, apres, faces, moyenne, pv, voie, asiOfferte, sections, recus, introuvables, comptes, slots, maxNiv, max0: mg0.max, lim, manque, pret: !manque.length,
      caps: R.capacites(q).filter(c => !anciennes.has(cle(c)) && !sections.some(s => s.pris.some(id => c.nom.endsWith(id)))) };
  }
  return { calculer, magie, manquePrereq, PREREQ };
})();
