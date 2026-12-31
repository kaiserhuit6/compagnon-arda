/* Table de jeu : une carte, une grille, des pions et le brouillard de guerre (calculé par vision.js).
   Chez le meneur : etat.scenes[id] = carte, murs, lumières, réglages ; etat.jeux[id] = { pions, vu }. Les deux restent secrets (genre « reglage »).
   Les joueurs reçoivent seulement « publique() » : la scène ouverte, sans portes secrètes, et les pions que le groupe voit vraiment.
   Un joueur ne modifie rien directement : il demande (déplacement, porte, signal) dans le tableau partagé, l'appareil du meneur vérifie et applique. */
const Jeu = (() => {
  const D = Donnees, V = Vision, n = x => Number.isFinite(Number(x)) ? Number(x) : 0, r1 = x => Math.round(x * 10) / 10;
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const scenes = () => Object.values(D.etat.scenes || {}).sort((a, b) => a.titre.localeCompare(b.titre, 'fr', { numeric: true }));
  const active = () => scenes().find(s => s.active);
  const mj = () => !Ligne.joueur;
  let choix = '';
  const scene = () => mj() ? D.etat.scenes?.[choix] || active() || D.etat.scenes?.[D.etat.derniere] || scenes()[0] : Ligne.meneurLa ? D.etat.jeu?.fond : undefined;
  // L'image d'une carte : celle d'une note, ou une image ajoutée, rangée à part (« @identifiant ») pour ne pas repartir à chaque mur.
  const adresse = S => !S ? '' : !mj() ? D.etat.jeu.image?.src : S.image[0] === '@' ? D.etat.fonds[S.image.slice(1)]?.src : S.image;
  const jeuDe = S => D.etat.jeux[S.id] || (D.etat.jeux[S.id] = { id: S.id, pions: [], vu: {} });
  const demande = id => D.etat.tableau.find(x => x.id === id);
  // Position à jour : la demande d'un joueur compte tout de suite, sans attendre le meneur.
  const pions = S => { if (!S) return []; if (mj()) return jeuDe(S).pions; return (D.etat.jeu?.pions?.l || []).map(p => { const d = p.perso && demande('pion:' + p.id); if (!d || n(d.q) <= n(p.q)) return p; const cle = D.etat.jeu.tour?.cle; return { ...p, x: n(d.x), y: n(d.y), q: d.q, lum: d.lum || null, ...(cle ? { fait: { cle, m: (p.fait?.cle === cle ? n(p.fait.m) : 0) + coutChemin(S, chemin(p, d)) } } : {}) }; }); };
  const chemin = (p, d) => { const P = [[p.x, p.y]]; for (let i = 0; Array.isArray(d.ch) && i + 1 < d.ch.length && i < 800; i += 2) P.push([n(d.ch[i]), n(d.ch[i + 1])]); P.push([n(d.x), n(d.y)]); return P; };
  const coutChemin = (S, P) => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.max(Math.abs(P[i][0] - P[i - 1][0]), Math.abs(P[i][1] - P[i - 1][1])) / V.pas(S); return (S.grille ? Math.round(s) : s) * (S.metres || 1.5); };
  const aMoi = p => mj() || !!p.perso && D.etat.persos.some(x => x.id === p.perso);
  const personnage = p => p.perso && (D.etat.persos.find(x => x.id === p.perso) || D.etat.compagnons.find(x => x.id === p.perso));
  const ligneDe = p => p.ligne && D.etat.rencontre?.lignes.find(l => l.id === p.ligne);

  /* Vision d'un personnage : lue sur sa fiche, modifiable sur le pion. */
  function nuitDe(p) { const c = Regles.capacites(p).find(x => /vision (dans le noir|nocturne)|vision des ténèbres/i.test(x.nom || '')); if (!c) return 0; const m = /(\d+)(?:,\d+)?\s*m(?:ètres)?\b/i.exec(c.texte || c.description || ''); return m ? Math.min(60, n(m[1])) : 18; }
  const oeil = p => ({ x: p.x, y: p.y, nuit: n(p.nuit), aveugle: (personnage(p)?.etats || p.etats || []).some(e => (e.id || e) === 'aveugle' || (e.id || e) === 'inconscient') });
  const yeux = l => l.filter(p => p.perso).map(oeil);

  /* ---------- Ce qui part chez les joueurs ---------- */
  let cachePub = { cle: '', v: null };
  function publique() {
    const S = active(); if (!S) return {};
    const J = jeuDe(S), tour = D.etat.rencontre?.tour, l = J.pions.map(p => [p, p.perso ? D.etat.persos.find(x => x.id === p.perso)?.etats : null, ligneDe(p)?.pv]), cle = JSON.stringify([S, J.vu, l, tour]);
    if (cachePub.cle === cle) return cachePub.v;
    const fond = { type: 'jeu', id: S.id, cols: S.cols, dx: S.dx, dy: S.dy, grille: S.grille, metres: S.metres, h: S.h, fog: S.fog, ambiance: S.ambiance, explorer: S.explorer, partage: S.partage, gel: S.gel, gen: S.gen, voile: S.voile || '',
      // Une porte secrète fermée est envoyée comme un mur ordinaire.
      murs: S.murs.map(w => w.k === 's' && !w.o ? { k: 'm', a: w.a } : 'ps'.includes(w.k) ? { id: w.id, k: 'p', a: w.a, o: !!w.o, q: n(w.q) } : { k: w.k, a: w.a }), lums: S.lums.filter(x => x.on !== false).map(({ x, y, v, f, c }) => ({ x, y, v, f, c: c || '' })) };
    const table = J.pions.filter(p => p.couche !== 'mj'), c = V.clarte(S, table, yeux(table));
    const vus = table.filter(p => p.perso || S.fog === 'aucun' || V.seVoit(c, S, p));
    const petit = p => ({ id: p.id, x: p.x, y: p.y, q: n(p.q), t: p.t, ...(p.cache ? { cache: true } : {}), couleur: p.couleur || '', lum: p.lum || null, etats: (p.perso ? D.etat.persos.find(x => x.id === p.perso)?.etats : p.etats) || [], ...(p.perso ? { perso: p.perso, nuit: n(p.nuit), nom: p.nom, ...(p.fait ? { fait: p.fait } : {}) } : { image: p.image || '', nom: p.nomVu ? p.nom : '', ko: mort(p) }), tour: !!tour && (p.ligne === tour || !!p.perso && 'p-' + p.perso === tour) });
    cachePub = { cle, v: { fond, image: { type: 'jeu', src: adresse(S) || '' }, pions: { type: 'jeu', l: vus.map(petit) }, vu: { type: 'jeu', gen: S.gen, l: S.fog === 'vision' && S.explorer ? J.vu : {} } } };
    return cachePub.v;
  }
  const mort = p => { const l = ligneDe(p); return !!l && !l.perso && l.pvMax !== null && n(l.pv) <= 0; };

  /* ---------- Exploration ---------- */
  // Tout ce qui est aperçu le long du chemin entre dans la mémoire du personnage.
  function parcourir(S, tous, p, points, g) {
    if (S.fog !== 'vision' || !S.explorer) return false; const pas = V.pas(S) / 2, L = []; let neuf = false;
    points.forEach(([x, y], i) => { if (!i) { L.push([x, y]); return; } const [a, b] = points[i - 1], k = Math.max(1, Math.ceil(Math.hypot(x - a, y - b) / pas)); for (let j = 1; j <= k; j++) L.push([a + (x - a) * j / k, b + (y - b) * j / k]); });
    const saut = Math.ceil(L.length / 40); L.filter((_, i) => i % saut === 0 || i === L.length - 1).forEach(([x, y]) => { const q = { ...p, x, y }; if (V.retenir(g, V.clarte(S, tous.map(t => t.id === p.id ? q : t), [oeil(q)], V.N), S)) neuf = true; });
    return neuf;
  }
  function explorer(S, p, points) { if (!p.perso || !S.active) return; const J = jeuDe(S), g = V.deranger(J.vu[p.perso], S); if (parcourir(S, J.pions.filter(x => x.couche !== 'mj'), p, points || [[p.x, p.y]], g)) J.vu[p.perso] = V.ranger(g); }
  const explorerTous = S => jeuDe(S).pions.forEach(p => explorer(S, p));

  /* ---------- Demandes des joueurs, vérifiées par l'appareil du meneur ---------- */
  function relever() {
    const S = !Ligne.joueur && active(); if (!S) { if (!Ligne.joueur && D.etat.tableau.some(d => d.t === 'coup')) { D.etat.tableau = D.etat.tableau.filter(d => d.t !== 'coup'); return []; } return null; } const J = jeuDe(S), dits = [], defaire = []; let fait = false, portes = false;
    D.etat.tableau.forEach(d => {
      if (d.t === 'pion') {
        const p = J.pions.find(x => 'pion:' + x.id === d.id); if (!p || !p.perso || n(d.q) <= n(p.q)) return; fait = true; p.q = n(d.q);
        const P = chemin(p, d), m = coutChemin(S, P), f = D.etat.persos.find(x => x.id === p.perso), M = f && m > 0 ? Tour.marche(f, p) : null;
        const libre = P.every(([x, y], i) => x >= 0 && y >= 0 && x <= 1000 && y <= S.h && (!i || !V.bloque(S, ...P[i - 1], x, y)));
        const L = Array.isArray(d.lum) ? d.lum.slice(0, 2).map(v => Math.min(60, Math.max(0, n(v)))) : null; if (JSON.stringify(L) !== JSON.stringify(p.lum || null)) p.lum = L;
        if (!S.gel && libre && (!M || m <= M.reste + .01)) { if (M) { const cle = Tour.la().cle; p.fait = { cle, m: Math.round((M.fait + m) * 100) / 100 }; } p.x = n(d.x); p.y = n(d.y); explorer(S, p, P); } else explorer(S, p);
      } else if (d.t === 'porte') {
        const w = S.murs.find(x => 'porte:' + x.id === d.id); if (!w || n(d.q) <= n(w.q)) return; fait = true; w.q = n(d.q); const nom = String(d.nom || 'Un joueur').slice(0, 40);
        if (S.gel || !J.pions.some(p => p.perso && procheDe(S, p, w))) return;
        if (w.v) dits.push(`${nom} : porte verrouillée`); else { w.o = !!d.o; portes = true; dits.push(`${nom} ${w.o ? 'ouvre' : 'ferme'} une porte`); }
      } else if (d.t === 'coup') { fait = true; const t = coup(S, J, d, defaire); if (t) dits.push(t); }
    });
    if (D.etat.tableau.some(d => d.t === 'coup')) D.etat.tableau = D.etat.tableau.filter(d => d.t !== 'coup');
    if (defaire.length) { dits.retour = true; Mouvements.noter(dits.join('. '), () => { defaire.reverse().forEach(f => f()); return true; }); }
    if (portes) explorerTous(S); return fait ? dits : null;
  }
  const procheDe = (S, p, w) => { const [a, b, c, d] = w.a, dx = c - a, dy = d - b, l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((p.x - a) * dx + (p.y - b) * dy) / l)) : 0; return Math.hypot(a + t * dx - p.x, b + t * dy - p.y) <= V.pas(S) * (1.6 + n(p.t) / 2); };

  /* ---------- Coups : attaques, sorts et soins des joueurs ----------
     Le joueur envoie son jet et ce que vaut son attaque. Ici on vérifie le tour, la portée et les murs, on compare à la CA, on lance dégâts et sauvegardes, on applique.
     Il ne reçoit en retour que « touché » ou « raté » et les dégâts, par le journal : jamais la CA ni les PV. */
  const large2 = p => Math.max(1, n(p.t) || 1);
  const ecartEntre = (S, a, b) => { const c = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) / V.pas(S) - (large2(a) + large2(b)) / 2 + 1; return Math.max(0, S.grille ? Math.round(c) : c) * (S.metres || 1.5); };
  // '' si la cible est atteignable, sinon la raison.
  const horsAtteinte = (S, a, b, portee) => a.id === b.id ? '' : ecartEntre(S, a, b) > n(portee) + .01 ? 'hors de portée' : V.abrite(S, a.x, a.y, b.x, b.y) || n(portee) <= 3 && V.bloque(S, a.x, a.y, b.x, b.y) ? 'derrière un mur' : '';
  const noteDe = p => p.note && D.etat.notes.find(x => x.id === p.note);
  function sauvegarde(p, k) {
    const f = p.perso && D.etat.persos.find(x => x.id === p.perso); if (f) return n(Regles.calculer(f).sauv[k]?.total);
    const x = noteDe(p); if (!x) return 0; const t = Bestiaire.texte(x), l = /^\W*(?:Sauvegardes?|Jets de sauvegarde)\b(.*)$/im.exec(t)?.[1] || '', m = new RegExp(k + '[a-zé]*\\.?\\s*([+\\-−]\\s*\\d+)', 'i').exec(l);
    return m ? Number(m[1].replace(/\s/g, '').replace('−', '-')) : Regles.mod(Bestiaire.lire(x).caracs[k] ?? 10);
  }
  const caDe = p => { const f = p.perso && D.etat.persos.find(x => x.id === p.perso); return f ? Regles.calculer(f).ca.total : ligneDe(p)?.ca ?? (noteDe(p) && Bestiaire.lire(noteDe(p)).ca) ?? null; };
  const nomPublic = p => p.perso || p.nomVu ? p.nom : 'la créature';
  function changerVie(p, v) { // v > 0 soigne, v < 0 blesse ; renvoie de quoi annuler, ou null si cette créature n'a pas de PV suivis
    const f = p.perso && D.etat.persos.find(x => x.id === p.perso), l = ligneDe(p), o = f || (l && l.pv !== null ? l : null); if (!o) return null;
    const avant = f ? { pv: f.pv, pvTemp: f.pvTemp, mort: D.copie(f.mort || { s: 0, e: 0 }) } : { pv: l.pv };
    if (f) liens.degats(f, -v); else l.pv = Math.max(0, Math.min(l.pvMax ?? 9999, n(l.pv) + v)); return () => Object.assign(o, avant);
  }
  const lances = (des, fois = 1) => (Array.isArray(des) ? des.slice(0, 4) : []).map(d => { const nb = Math.min(60, Math.max(0, n(d.nb))) * fois, r = nb ? Regles.lancer({ nb, faces: Math.min(100, Math.max(2, n(d.faces))), bonus: n(d.bonus) }) : { total: n(d.bonus), des: [] }; return { ...r, faces: n(d.faces), bonus: n(d.bonus) }; });
  const somme = l => Math.max(0, l.reduce((t, r) => t + r.total, 0)), detailDes = l => l.map(r => (r.des.length ? `${r.des.length}d${r.faces} : ${r.des.join(' + ')}` : '') + (r.bonus ? ` ${r.bonus > 0 ? '+' : '−'} ${Math.abs(r.bonus)}` : '')).join(', ');
  function coup(S, J, d, defaire) {
    J.coups = J.coups || []; if (J.coups.includes(d.id)) return ''; J.coups = [...J.coups, d.id].slice(-60);
    const a = J.pions.find(p => p.id === d.de && p.perso), f = a && D.etat.persos.find(x => x.id === a.perso); if (!f || d.sc !== S.id) return '';
    // Se cacher grise le pion (demande du MJ) ; attaquer ou blesser le montre de nouveau. Qui le voit vraiment reste au meneur.
    const montrer = v => { const av = !!a.cache; if (av === v) return; a.cache = v; defaire.push(() => { a.cache = av; }); };
    if ('cacher' in d) { if (d.cacher && !Tour.sonTour(f)) return ''; montrer(!!d.cacher); return `${f.nom} ${d.cacher ? `se cache (Discrétion ${n(d.total)})` : 'ne se cache plus'}`; }
    if (d.touche) return degatsDe(S, J, d, f, a, defaire);
    const nom = String(d.nom || 'Action').slice(0, 80), type = String(d.type || '').slice(0, 40), refuse = r => { ecrire(f, nom, 'Sans effet : ' + r, ''); return `${f.nom}, ${nom} : ${r}`; };
    if (!d.reac && !Tour.sonTour(f)) return refuse('ce n’est plus son tour');
    let cibles; const table = J.pions.filter(p => p.couche !== 'mj');
    if (d.z) { const z = { f: d.z.f, m: Math.min(300, n(d.z.m)), x: n(d.z.x), y: n(d.z.y), a: n(d.z.a) }; if (Math.hypot(z.x - a.x, z.y - a.y) > V.unites(S, n(d.portee) + 1.5) * 1.5) return refuse('hors de portée'); cibles = table.filter(p => dedans(S, z, p) && !(d.z.sansMoi && p.id === a.id)); if (!d.z.dure) D.etat.tableau = D.etat.tableau.filter(x => x.id !== 'zone:' + a.perso); }
    else { const q = table.find(p => p.id === d.vers); if (!q) return ''; const non = horsAtteinte(S, a, q, d.portee); if (non) return refuse(non); cibles = [q]; }
    // Un soin est lancé ici. Des dégâts attendent que le joueur les lance (demande du MJ) : on garde qui les prendra, et quelle part.
    const l = d.des && d.soin ? lances(d.des) : [], plein = somme(l), blesse = !d.soin && (Array.isArray(d.des) ? d.des : []).some(x => n(x.nb) || n(x.bonus)), secret = [], dits = [], pris = []; let crit = false, sour = 0; if (d.jet || blesse || d.sauv) montrer(false);
    cibles.forEach(q => {
      const qui = nomPublic(q), lui = q.id === a.id ? 'soi' : qui; let v = plein, t = '';
      if (d.jet) {
        const nat = n(d.jet.nat), ca = caDe(q); if (ca === null) { dits.push(`${qui} : ${n(d.jet.total)} pour toucher, au meneur de juger`); secret.push(`${q.nom} : ${n(d.jet.total)}, pas de CA connue`); return; }
        crit = nat === 20; const oui = crit || nat !== 1 && n(d.jet.total) >= ca; if (!oui) { dits.push('Raté'); secret.push(`${q.nom} : raté`); return; }
        t = crit ? 'Coup critique' : 'Touché'; pris.push({ id: q.id, part: 1 }); const o = d.arme && Regles.objet(f, d.arme), appui = table.some(p => p.perso && p.id !== a.id && !mort(p) && ecartEntre(S, p, q) <= 1.51);
        if (o && (o.finesse || o.distance) && d.jet.mode !== 'desavantage' && (d.jet.mode === 'avantage' || appui) && J.sour?.[f.id] !== (Tour.la()?.cle || 0)) sour = Tour.sournoise(f);
      } else if (d.soin) t = `${lui} : ${v} PV rendus`;
      else if (d.sauv) { const j = Regles.lancer({ bonus: sauvegarde(q, d.sauv) }), ok = j.total >= n(d.dd); if (!ok || d.moitie) pris.push({ id: q.id, part: ok ? .5 : 1 }); t = `${qui} : sauvegarde ${ok ? 'réussie' : 'ratée'}`; }
      else { t = qui; pris.push({ id: q.id, part: 1 }); }
      const undo = d.soin && v ? changerVie(q, v) : null; if (undo) defaire.push(undo); dits.push(t.trim()); secret.push(d.soin ? `${q.nom} : +${v}` : t === qui ? q.nom : t.replace(qui, q.nom));
    });
    const attend = blesse && pris.length ? { id: d.id, des: d.des.slice(0, 4).map(x => ({ nb: Math.min(60, Math.max(0, n(x.nb))) * (crit ? 2 : 1), faces: Math.min(100, Math.max(2, n(x.faces))), bonus: n(x.bonus) })), type, crit, sour } : null;
    if (attend) { J.touches = { ...Object.fromEntries(Object.entries(J.touches || {}).slice(-20)), [d.id]: { ...attend, de: a.id, nom, pris } }; defaire.push(() => { delete J.touches[d.id]; }); }
    const id = ecrire(f, nom + (!d.z && cibles[0] ? ` → ${cibles[0].id === a.id ? 'soi' : nomPublic(cibles[0])}` : ''), dits.join(' · ') || 'Personne n’est touché', detailDes(l), attend ? { touche: attend } : {}); defaire.push(() => { D.etat.table = D.etat.table.filter(x => x.id !== id); });
    return `${f.nom}, ${nom} : ${secret.join(', ') || 'personne'}`;
  }
  /* Le joueur a lancé ses dégâts. Ses dés sont contrôlés (nombre, faces) ; le multiplicateur du meneur ne compte que contre ce qui n'est pas un personnage, et reste secret. */
  function degatsDe(S, J, d, f, a, defaire) {
    const T = J.touches?.[d.touche]; if (!T || T.de !== a.id) return ''; delete J.touches[d.touche];
    const avec = d.sour && T.sour && J.sour?.[f.id] !== (Tour.la()?.cle || 0), des = [...T.des, ...(avec ? [{ nb: T.sour * (T.crit ? 2 : 1), faces: 6, bonus: 0 }] : [])]; if (avec && Tour.la()) J.sour = { ...J.sour, [f.id]: Tour.la().cle };
    const l = des.map((x, i) => { const r = Array.isArray(d.jets?.[i]) ? d.jets[i] : [], bon = r.length === x.nb && r.every(v => Number.isInteger(v) && v >= 1 && v <= x.faces); return bon ? { ...x, des: r, total: r.reduce((t, v) => t + v, 0) + x.bonus } : lances([x])[0]; });
    const plein = somme(l), E = D.etat.rencontre, fois = E?.tour ? n(E.mult) || 1 : 1, dits = [], secret = [];
    T.pris.forEach(({ id, part }) => {
      const q = J.pions.find(p => p.id === id); if (!q) return; const v = Math.floor(plein * part), vrai = q.perso ? v : Math.floor(v * fois), qui = nomPublic(q), av = mort(q), undo = vrai ? changerVie(q, -vrai) : null; if (undo) defaire.push(undo);
      const tombe = !av && (mort(q) || q.perso && n(D.etat.persos.find(x => x.id === q.perso)?.pv) < 1);
      dits.push(`${T.pris.length > 1 ? qui + ' : ' : ''}${v} dégâts ${T.type}`.trim() + (tombe ? `. ${qui[0].toUpperCase() + qui.slice(1)} tombe` : '')); secret.push(`${q.nom} : −${vrai}${vrai !== v ? ` (${v} × ${String(fois).replace('.', ',')})` : ''}${undo ? '' : ', PV non suivis'}${tombe ? ', à terre' : ''}`);
    });
    const id = ecrire(f, `${T.nom} : dégâts${avec ? ' et attaque sournoise' : ''}`, dits.join(' · ') || 'Sans effet', detailDes(l), { pour: d.touche }); defaire.push(() => { D.etat.table = D.etat.table.filter(x => x.id !== id); });
    return `${f.nom}, ${T.nom} : ${secret.join(', ') || 'rien'}`;
  }
  function ecrire(f, titre, sous, texte, plus) { const id = D.id(); D.etat.table.unshift({ id, quand: Date.now(), perso: f.nom || 'Sans nom', pid2: f.id, titre, sous, texte, g: 'coup', ...plus }); D.etat.table.length = Math.min(50, D.etat.table.length); return id; }

  /* ---------- Changements du meneur ---------- */
  let pile = [];
  const noter = f => { pile.push(f); if (pile.length > 60) pile.shift(); };
  const garderScene = (S, ...cles) => { const v = cles.map(k => [k, D.copie(S[k] ?? null)]), id = S.id; noter(() => { const T = D.etat.scenes[id]; if (T) v.forEach(([k, x]) => { T[k] = x; }); }); };
  const suivant = p => Math.max(n(p.q), n(demande('pion:' + p.id)?.q)) + 1;
  function creer(titre, image, carte) { const s = { id: D.id(), titre: titre || 'Scène', image, carte: carte || '', cols: 30, dx: 0, dy: 0, grille: true, metres: 1.5, h: 0, fog: 'vision', ambiance: 'jour', explorer: true, partage: false, gel: false, gen: 1, voile: '', murs: [], lums: [], active: false }; D.etat.scenes[s.id] = s; choix = s.id; vue = null; pile = []; liens.change?.(); return s; }
  function caler(S, x, y, t) { const c = V.pas(S), ox = n(S.dx) * c, oy = n(S.dy) * c, f = (v, o) => { const k = (v - o) / c; return (Math.round(n(t)) % 2 || n(t) < 1 ? Math.floor(k) + .5 : Math.round(k)) * c + o; }; return S.grille ? [r1(Math.min(1000, Math.max(0, f(x, ox)))), r1(Math.min(S.h, Math.max(0, f(y, oy))))] : [r1(Math.min(1000, Math.max(0, x))), r1(Math.min(S.h, Math.max(0, y)))]; }
  // Une place libre au plus près d'un point.
  function place(S, x, y, t) { const l = jeuDe(S).pions, c = V.pas(S); for (let r = 0; r < 12; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const [a, b] = caler(S, x + i * c, y + j * c, t); if (!l.some(p => Math.hypot(p.x - a, p.y - b) < c * .7) && !V.bloque(S, x, y, a, b)) return [a, b]; } return caler(S, x, y, t); }
  const TAILLES = [['.5', 'Très petite'], ['1', 'Petite ou moyenne'], ['2', 'Grande'], ['3', 'Très grande'], ['4', 'Gigantesque']];
  const tailleDe = x => { const t = (Bestiaire.texte(x) || '').slice(0, 300); return /gigantesque|\bGig\b/i.test(t) ? 4 : /très grande?|taille TG/i.test(t) ? 3 : /très petite?|taille TP/i.test(t) ? .5 : /\bgrande? taille|taille grande?|taille G\b|de grande|\(grande?\)|, grande?\b/i.test(t) ? 2 : 1; };
  function ajouter(quoi) { // « p-<perso> », « l-<ligne de rencontre> » ou « n-<note> »
    const S = scene(); if (!S || !S.h) return null; const J = jeuDe(S), k = quoi[0], id = quoi.slice(2), [cx, cy] = milieu(); let p;
    if (k === 'p') { const x = D.etat.persos.find(y => y.id === id); if (!x || J.pions.some(y => y.perso === id)) return null; p = { perso: id, nom: x.nom || 'Sans nom', t: 1, nuit: nuitDe(x), couche: 'table' }; }
    else { const l = k === 'l' && D.etat.rencontre?.lignes.find(y => y.id === id), x = D.etat.notes.find(y => y.id === (l ? l.note : id)); if (k === 'l' && (!l || J.pions.some(y => y.ligne === id))) return null; if (!l && !x) return null; p = { note: x?.id || '', ligne: l ? id : '', nom: l ? l.nom : x.titre, image: x?.image || '', t: x ? tailleDe(x) : 1, nuit: 0, couche: 'table' }; }
    [p.x, p.y] = place(S, cx, cy, p.t); p.id = D.id(); p.q = 1; J.pions.push(p); noter(() => { const K = jeuDe(S); K.pions = K.pions.filter(y => y.id !== p.id); }); explorer(S, p); return p;
  }
  function retirer(id) { const S = scene(), J = jeuDe(S), p = J.pions.find(x => x.id === id); if (!p) return; J.pions = J.pions.filter(x => x !== p); D.etat.tableau = D.etat.tableau.filter(x => x.id !== 'pion:' + id); noter(() => { jeuDe(S).pions.push({ ...p, id: D.id() }); }); if (sel?.id === id) sel = null; }
  function bouger(p, x, y, P) {
    const S = scene(); p = pions(S).find(t => t.id === p.id); if (!p) return;
    if (mj()) { const a = { x: p.x, y: p.y }, id = p.id; p.q = suivant(p); p.x = x; p.y = y; noter(() => { const z = jeuDe(S).pions.find(t => t.id === id); if (z) { z.q = suivant(z); Object.assign(z, a); } }); explorer(S, p, P); }
    else demander(p, { x, y, ch: P.slice(1, -1).flat() }, P);
    change();
  }
  // Côté joueur : la demande part, et ce qui est aperçu en chemin est gardé ici en attendant la réponse du meneur.
  let ici = { cle: '', g: {} };
  const local = S => { const c = S.id + '|' + S.gen; if (ici.cle !== c) ici = { cle: c, g: {} }; return ici.g; };
  function demander(p, d, P) {
    const S = scene(), id = 'pion:' + p.id, v = demande(id), recu = (D.etat.jeu?.pions?.l || []).find(y => y.id === p.id), suite = v && recu && n(v.q) > n(recu.q) ? [...(v.ch || []), ...(P ? [n(v.x), n(v.y)] : [])] : []; // un déplacement pas encore lu par le meneur garde son chemin
    const x = { id, t: 'pion', x: p.x, y: p.y, lum: p.lum || null, ...d, ch: [...suite, ...(d.ch || [])].slice(0, 800), q: suivant(p) };
    D.etat.tableau = [...D.etat.tableau.filter(y => y.id !== id), x]; const G = local(S), g = G[p.perso] || (G[p.perso] = V.deranger('', S)); parcourir(S, pions(S), { ...p, lum: x.lum }, P || [[x.x, x.y]], g);
  }
  function porte(w) {
    const S = scene();
    if (mj()) { garderScene(S, 'murs'); w.o = !w.o; w.q = Math.max(n(w.q), n(demande('porte:' + w.id)?.q)) + 1; if (S.active) explorerTous(S); return change(); }
    if (S.gel) return liens.dire('Le meneur a bloqué les déplacements.'); const p = pions(S).find(x => aMoi(x) && procheDe(S, x, w)); if (!p) return liens.dire('Trop loin : approche ton personnage de la porte.');
    const id = 'porte:' + w.id; D.etat.tableau = [...D.etat.tableau.filter(y => y.id !== id), { id, t: 'porte', o: !w.o, nom: personnage(p)?.nom || '', q: Math.max(n(w.q), n(demande(id)?.q)) + 1 }]; liens.dire(w.o ? 'Tu fermes la porte…' : 'Tu essaies d’ouvrir la porte…'); change();
  }

  /* ---------- Écran ---------- */
  const MODES = [['jouer', 'Jouer'], ['voile', 'Brouillard'], ['murs', 'Murs'], ['lum', 'Lumières']];
  const I = { zone: 'M12 4a8 8 0 1 0 .1 0M12 12l6-5M12 12h.1', rideau: 'M4 4h16M6 4c0 6 2 8-1 16M12 4c0 6 1 8 0 16M18 4c0 6-2 8 1 16', main: 'M8 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1V4a1.5 1.5 0 0 1 3 0v6m0-4.5a1.5 1.5 0 0 1 3 0V13m0-4a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1c-3 0-4.5-1.5-6-4l-2.5-4.5c-.8-1.5 1-2.8 2.2-1.5L8 14', regle: 'M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2', signal: 'M12 12a1 1 0 1 0 .1 0M8 16a6 6 0 0 1 0-8M16 8a6 6 0 0 1 0 8M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14', pinceau: 'M14 4l6 6-8 7-4 1-1-4zM7 15c-3 0-2 4-5 5 3 1 7 0 7-3', rect: 'M4 6h16v12H4z', poly: 'M5 8l8-4 7 6-3 9-10 1z', mur: 'M4 20L20 4M2 18l4 4M18 2l4 4', salle: 'M4 5h16v14H4zM4 12h7M11 5v14', porte: 'M6 21V4h12v17M3 21h18M15 12v1', secrete: 'M6 21V4h12v17M3 21h18M10 9a2 2 0 1 1 3 2c-1 .6-1 1-1 2M12 16v.1', obstacle: 'M3 12h4M10 12h4M17 12h4M5 8v8M12 8v8M19 8v8', ajuster: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', gomme: 'M8 19l-4-4L14 5l6 6-8 8zM9 10l6 6M12 19h8', lum: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.500 1.500M16.900 16.900l1.500 1.500M18.400 5.600l-1.500 1.500M7.100 16.900l-1.500 1.500M12 8a4 4 0 1 0 .1 0' };
  const OUTILS = { jouer: [['main', 'Déplacer', I.main], ['regle', 'Mesurer', I.regle], ['zone', 'Zone', I.zone], ['signal', 'Signaler', I.signal]], voile: [['v-pinceau', 'Pinceau', I.pinceau], ['v-rect', 'Rectangle', I.rect], ['v-poly', 'Contour', I.poly]], murs: [['m-m', 'Mur', I.mur], ['m-salle', 'Salle', I.salle], ['m-p', 'Porte', I.porte], ['m-s', 'Secrète', I.secrete], ['m-f', 'Obstacle', I.obstacle], ['m-r', 'Rideau', I.rideau], ['m-ajuste', 'Ajuster', I.ajuster], ['m-gomme', 'Gomme', I.gomme]], lum: [['l-pose', 'Placer', I.lum]] };
  const LUMS = [['Aucune', 0, 0], ['Bougie', 1.5, 3], ['Torche', 6, 12], ['Lampe', 4.5, 13.5], ['Lanterne', 9, 18], ['Feu de camp', 9, 18], ['Sort Lumière', 6, 12]];
  const COULEURS = [['', 'Naturelle'], ['#ff9a3c', 'Feu'], ['#ff4b30', 'Braise'], ['#6fb4ff', 'Lune'], ['#62e08a', 'Poison'], ['#b77bff', 'Magie'], ['#fff2b0', 'Elfique']];
  const FORMES = [['cercle', 'Cercle'], ['cone', 'Cône'], ['ligne', 'Ligne'], ['cube', 'Cube']];
  let forme = 'cercle', portee = 6, degats = '', parts = {};
  let visee = null, traverse = false; // visée d'un joueur : { i: { portee: [normale, longue], cible, nom }, zone, fin }
  // Un pion s'arrête aux murs, celui du meneur aussi (demande du MJ). Alt, ou « Traverser les murs », le laisse passer.
  const passe = e => mj() && (traverse || !!e?.altKey);
  // Pourquoi ce pion ne peut pas bouger maintenant ; '' s'il le peut.
  const retenu = p => { const f = !mj() && p.perso && D.etat.persos.find(x => x.id === p.perso); if (!f) return ''; if (!Tour.sonTour(f)) return 'Ce n’est pas ton tour.'; const M = Tour.marche(f, p); return M && M.reste < .01 ? (M.total ? 'Tu as utilisé tout ton déplacement.' : 'Tu ne peux pas te déplacer.') : ''; };
  const resteDe = p => { const f = !mj() && p.perso && D.etat.persos.find(x => x.id === p.perso), M = f && Tour.marche(f, p); return M ? M.reste : Infinity; };
  let boite = null, ctx, toile, liens = {}, vue = null, mode = 'jouer', outil = 'main', sens = 1, taillePinceau = 2, sel = null, panneau = '', parQui = '', doigts = new Map(), g = null, pince = null, chaine = null, survol = null, anim = 0, ombre = null, lueur = null, cleOmbre = '', clarteVue = null, vuGrille = null, vusCle = '', vusMJ = null, dernierPan = '', signaux = new Map(), premiers = true;
  const images = new Map();
  function image(src) { if (!src) return null; const u = liens.claire(src); if (!u) { clearTimeout(image.t); image.t = setTimeout(peindre, 250); return null; } let i = images.get(u); if (!i) { i = new Image(); i.onload = () => { if (adresse(scene()) === src) mesurer(i); peindre(); }; i.src = u; images.set(u, i); if (images.size > 80) images.delete(images.keys().next().value); } return i.complete && i.naturalWidth ? i : null; }
  function mesurer(i) { const S = scene(), H = Math.round(1000 * i.naturalHeight / i.naturalWidth); if (S && mj() && Math.abs(n(S.h) - H) > 2) { S.h = H; cleOmbre = ''; vue = null; liens.change(); } }
  const taille = () => toile.getBoundingClientRect(), H = () => scene()?.h || 700;
  const milieu = () => { if (!boite || !vue) return [500, H() / 2]; const t = taille(); return [Math.min(990, Math.max(10, (t.width / 2 - vue.x) / vue.k)), Math.min(H() - 10, Math.max(10, (t.height / 2 - vue.y) / vue.k))]; };
  function cadrer() { const t = taille(), min = Math.min(t.width / 1000, t.height / H()) * .8; vue.k = Math.min(14, Math.max(min, vue.k)); const b = (v, m, e) => m <= e ? Math.min(e - m, Math.max(0, v)) : Math.min(e * .4, Math.max(e * .6 - m, v)); vue.x = b(vue.x, 1000 * vue.k, t.width); vue.y = b(vue.y, H() * vue.k, t.height); peindre(); }
  function autour(f, px, py) { const k = vue.k; vue.k = Math.min(14, Math.max(.05, k * f)); vue.x = px - (px - vue.x) * vue.k / k; vue.y = py - (py - vue.y) * vue.k / k; cadrer(); }
  function centrer(x, y, k) { const t = taille(); vue = { k, x: t.width / 2 - x * k, y: t.height / 2 - y * k }; cadrer(); }
  function ajuster() { const t = taille(), S = scene(); if (!t.width || !S) return; const moi = !mj() && pions(S).find(aMoi); moi ? centrer(moi.x, moi.y, Math.max(Math.min(t.width / 1000, t.height / H()), t.width / (V.pas(S) * (t.width < 700 ? 12 : 22)))) : centrer(500, H() / 2, Math.min(t.width / 1000, t.height / H())); }
  const zoom = v => { const t = taille(); v === '0' ? centrer(500, H() / 2, Math.min(t.width / 1000, t.height / H())) : autour(v === '+' ? 1.4 : 1 / 1.4, t.width / 2, t.height / 2); };
  const point = e => { const t = taille(); return [(e.clientX - t.left - vue.x) / vue.k, (e.clientY - t.top - vue.y) / vue.k]; };
  function change() { liens.change(); rafraichir(); }

  /* Le brouillard n'est recalculé que si quelque chose a bougé. */
  function regards(S, l) {
    const P = l.filter(p => p.perso);
    if (mj()) return parQui && parQui !== 'groupe' ? P.filter(p => p.perso === parQui) : P.filter(p => p.couche !== 'mj');
    const moi = P.filter(aMoi); return S.partage || !moi.length ? P : moi;
  }
  function preparer(S) {
    const l = pions(S), R = regards(S, l), qui = R.map(p => p.perso), J = mj() ? jeuDe(S).vu : D.etat.jeu?.vu?.gen === S.gen ? D.etat.jeu.vu.l || {} : {}, G = mj() ? {} : local(S);
    const lis = mj() && !parQui || S.partage || !R.length ? Object.keys(J) : qui, cle = JSON.stringify([S.id, S.h, S.cols, S.metres, S.fog, S.ambiance, S.explorer, S.voile, S.murs, S.lums, l.map(p => [p.x, p.y, p.lum, p.couche]), R.map(oeil), lis.map(i => J[i]), parQui, mj()]);
    if (cle === cleOmbre) return; cleOmbre = cle; const c = clarteVue = V.clarte(S, l.filter(p => p.couche !== 'mj'), R.map(oeil), innerWidth < 700 ? 480 : 720);
    vuGrille = null; if (S.fog === 'vision' && S.explorer) { vuGrille = V.deranger('', S); lis.forEach(i => V.deranger(J[i], S).forEach((v, k) => { if (v) vuGrille[k] = 1; })); (S.partage ? Object.keys(G) : qui).forEach(i => G[i]?.forEach((v, k) => { if (v) vuGrille[k] = 1; })); }
    const lu = V.lueurs(S, S.lums); lueur = lu && (lueur || document.createElement('canvas')); if (lu) { lueur.width = lu.width; lueur.height = lu.height; lueur.getContext('2d').drawImage(lu, 0, 0); }
    const o = V.ombre(c, S, vuGrille, mj() && !parQui ? .55 : 1); ombre = ombre || document.createElement('canvas'); ombre.width = o.width; ombre.height = o.height; ombre.getContext('2d').drawImage(o, 0, 0);
  }
  const vuIci = (S, p) => S.fog === 'aucun' || V.seVoit(clarteVue, S, p);
  const montres = S => { const l = pions(S); if (mj() && !parQui) return l; return l.filter(p => p.couche !== 'mj' && (!mj() && aMoi(p) || parQui && p.perso === parQui || vuIci(S, p))); };

  function peindre() { if (!anim && boite) anim = requestAnimationFrame(() => { anim = 0; if (boite?.isConnected) dessine(); }); }
  function dessine() {
    const S = scene(), t = taille(), d = Math.min(2.5, devicePixelRatio || 1), W = Math.round(t.width * d), Ht = Math.round(t.height * d); if (!W) return;
    if (toile.width !== W || toile.height !== Ht) { toile.width = W; toile.height = Ht; }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0e0b08'; ctx.fillRect(0, 0, W, Ht); if (!S) return; const im = image(adresse(S)); if (im) mesurer(im); if (!im || !S.h) return; if (!vue) return ajuster();
    const k = vue.k, c = V.pas(S), px = 1 / k; ctx.setTransform(k * d, 0, 0, k * d, vue.x * d, vue.y * d); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, 0, 0, 1000, S.h);
    if (S.grille && c * k > 7) { ctx.beginPath(); for (let x = ((n(S.dx) % 1) + 1) % 1 * c; x <= 1000; x += c) { ctx.moveTo(x, 0); ctx.lineTo(x, S.h); } for (let y = ((n(S.dy) % 1) + 1) % 1 * c; y <= S.h; y += c) { ctx.moveTo(0, y); ctx.lineTo(1000, y); } ctx.strokeStyle = 'rgba(10,8,4,.42)'; ctx.lineWidth = px; ctx.stroke(); }
    const plein = mj() && !parQui; preparer(S); if (lueur) { ctx.globalCompositeOperation = 'soft-light'; ctx.drawImage(lueur, 0, 0, 1000, S.h); ctx.globalAlpha = .35; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(lueur, 0, 0, 1000, S.h); ctx.globalAlpha = 1; } if (!plein) portes(S, px);
    if (S.fog !== 'aucun') { ctx.imageSmoothingEnabled = true; ctx.drawImage(ombre, 0, 0, 1000, S.h); }
    if (plein) { mode === 'murs' || mode === 'lum' ? murs(S, px) : portes(S, px); if (mode === 'lum') lumieres(S, px); }
    montres(S).sort((a, b) => n(b.t) - n(a.t) || (a.id === sel?.id) - (b.id === sel?.id)).forEach(p => pion(S, p, c, px));
    gestes(S, c, px); signaler(px);
  }
  function trait(a, coul, l, tirets) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[2], a[3]); ctx.strokeStyle = coul; ctx.lineWidth = l; ctx.setLineDash(tirets || []); ctx.lineCap = tirets ? 'butt' : 'round'; ctx.stroke(); ctx.setLineDash([]); }
  function porteDessin(w, px, mjVoit) {
    const [a, b, c, d] = w.a, g2 = Math.max(4 * px, 3.2), coul = mjVoit && w.k === 's' ? '#b06adf' : '#d79a3c'; trait(w.a, 'rgba(15,8,2,.85)', g2 + 3 * px, w.o ? [6 * px, 6 * px] : null); trait(w.a, coul, g2, w.o ? [6 * px, 6 * px] : null);
    if (mjVoit && w.v) { ctx.beginPath(); ctx.arc((a + c) / 2, (b + d) / 2, 6 * px, 0, 7); ctx.fillStyle = '#a01818'; ctx.fill(); ctx.strokeStyle = '#fff3d3'; ctx.lineWidth = 1.5 * px; ctx.stroke(); }
  }
  const portes = (S, px) => S.murs.forEach(w => { if ('ps'.includes(w.k) && (mj() && !parQui || w.k === 'p' || w.o)) porteDessin(w, px, mj() && !parQui); });
  function murs(S, px) {
    const vifs = mode === 'murs'; S.murs.forEach(w => { if ('ps'.includes(w.k)) return porteDessin(w, px, true); trait(w.a, 'rgba(0,0,0,.6)', 5 * px); trait(w.a, w.k === 'f' ? '#58b7c9' : w.k === 'r' ? '#d58be8' : '#ff5a43', 2.6 * px, 'fr'.includes(w.k) ? [8 * px, 5 * px] : null); });
    if (vifs && outil === 'm-ajuste') { ctx.fillStyle = '#fff3d3'; ctx.strokeStyle = '#3a2917'; ctx.lineWidth = px; S.murs.forEach(w => [0, 2].forEach(i => { ctx.beginPath(); ctx.arc(w.a[i], w.a[i + 1], 4.5 * px, 0, 7); ctx.fill(); ctx.stroke(); })); }
  }
  function lumieres(S, px) { S.lums.forEach(l => { const on = l.on !== false, moi = sel?.lum === l.id; if (moi) [[l.v, '#ffe08a'], [l.f, '#c79b3b']].forEach(([m, c]) => { ctx.beginPath(); ctx.arc(l.x, l.y, V.unites(S, n(m)), 0, 7); ctx.strokeStyle = c; ctx.lineWidth = 1.5 * px; ctx.setLineDash([6 * px, 5 * px]); ctx.stroke(); ctx.setLineDash([]); }); ctx.beginPath(); ctx.arc(l.x, l.y, 9 * px, 0, 7); ctx.fillStyle = on ? '#ffd257' : '#6f675a'; ctx.fill(); ctx.strokeStyle = moi ? '#a01818' : '#3a2917'; ctx.lineWidth = (moi ? 3 : 1.5) * px; ctx.stroke(); }); }
  function pion(S, p, c, px) {
    const enMain = g?.p?.id === p.id && g.pos, [x, y] = enMain ? g.pos : [p.x, p.y], r = c * Math.max(.5, n(p.t) || 1) * .44, q = personnage(p), im = image(q ? q.portrait : p.image), l = ligneDe(p), tour = mj() ? !!D.etat.rencontre?.tour && (p.ligne === D.etat.rencontre.tour || !!p.perso && 'p-' + p.perso === D.etat.rencontre.tour) : p.tour, ko = p.ko || mort(p), cache = mj() && !parQui && (p.couche === 'mj' || S.active && !p.perso && !vuIci(S, p));
    ctx.save(); ctx.globalAlpha = p.couche === 'mj' && mj() ? .55 : ko ? .6 : p.cache ? .85 : 1;
    if (tour) { ctx.beginPath(); ctx.arc(x, y, r + 4 * px, 0, 7); ctx.fillStyle = 'rgba(255,214,102,.55)'; ctx.fill(); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = p.perso ? '#e8d5a5' : '#4a2a20'; ctx.fill(); ctx.save(); ctx.clip();
    if (im) { const z = Math.max(2 * r / im.naturalWidth, 2 * r / im.naturalHeight), w = im.naturalWidth * z, hh = im.naturalHeight * z; if (ko) ctx.filter = 'grayscale(1)'; ctx.drawImage(im, x - w / 2, hh > 2 * r ? y - r - (hh - 2 * r) * .12 : y - r, w, hh); ctx.filter = 'none'; }
    else { ctx.fillStyle = p.perso ? '#3a2917' : '#f3e6c4'; ctx.font = `${r * 1.1}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((p.nom || '?')[0].toUpperCase(), x, y + r * .06); }
    if (p.cache) { ctx.fillStyle = 'rgba(120,120,120,.38)'; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); }
    ctx.restore(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = Math.max(2 * px, r * .09); ctx.strokeStyle = sel?.id === p.id ? '#ffe08a' : p.couleur || (p.perso ? '#2f6b2a' : '#a01818'); if (cache) ctx.setLineDash([5 * px, 4 * px]); ctx.stroke(); ctx.setLineDash([]);
    if (ko) { trait([x - r * .6, y - r * .6, x + r * .6, y + r * .6], '#a01818', r * .14); trait([x + r * .6, y - r * .6, x - r * .6, y + r * .6], '#a01818', r * .14); }
    // Les PV ne s'affichent que chez le meneur, et chez le joueur pour son propre personnage.
    const f = p.perso && D.etat.persos.find(z => z.id === p.perso), pv = f ? [n(f.pv), Regles.calculer(f).pvMax.total] : mj() && l && l.pvMax ? [n(l.pv), l.pvMax] : null;
    if (pv && pv[1] && r * vue.k > 13 && !parQui) { const w = r * 1.7, e = Math.max(3 * px, r * .13); ctx.fillStyle = 'rgba(15,8,2,.85)'; ctx.fillRect(x - w / 2 - px, y + r * .82 - px, w + 2 * px, e + 2 * px); ctx.fillStyle = pv[0] / pv[1] > .5 ? '#5e9a3c' : pv[0] / pv[1] > .25 ? '#d79a3c' : '#c23b2a'; ctx.fillRect(x - w / 2, y + r * .82, w * Math.min(1, Math.max(0, pv[0] / pv[1])), e); }
    const et = (f || p).etats || []; if (et.length && r * vue.k > 13) { const t = Math.max(14 * px, r * .5); et.slice(0, 5).forEach((e, i) => { const X = x - r + i * t * .95, Y = y - r - t * .35, im2 = image(`images/etats/${e}.png`); ctx.beginPath(); ctx.arc(X + t / 2, Y + t / 2, t / 2, 0, 7); ctx.fillStyle = '#f0e2bd'; ctx.fill(); ctx.strokeStyle = '#3a2917'; ctx.lineWidth = px; ctx.stroke(); if (im2) ctx.drawImage(im2, X + t * .1, Y + t * .1, t * .8, t * .8); else { ctx.fillStyle = '#7a1f1a'; ctx.font = `700 ${t * .7}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((ETATS.find(z => z.id === e)?.nom || '?')[0], X + t / 2, Y + t * .54); } }); }
    if (p.nom && r * vue.k > 15) { const s = Math.min(15 * px, Math.max(11 * px, r * .42)); ctx.font = `600 ${s}px Alegreya, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineWidth = s * .28; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(15,8,2,.9)'; const yy = y + r * 1.02 + (pv ? r * .1 : 0) + 2 * px; ctx.strokeText(p.nom, x, yy); ctx.fillStyle = '#fbefd2'; ctx.fillText(p.nom, x, yy); }
    ctx.restore();
  }
  function etiquette(x, y, s, px) { ctx.font = `600 ${15 * px}px Georgia, serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const w = ctx.measureText(s).width; ctx.fillStyle = 'rgba(20,12,4,.88)'; ctx.fillRect(x + 12 * px, y - 26 * px, w + 14 * px, 24 * px); ctx.fillStyle = '#fbefd2'; ctx.fillText(s, x + 19 * px, y - 14 * px); }
  const metres = (S, cases) => String(r1(cases * (S.metres || 1.5))).replace('.', ',') + ' m';
  // Règle D&D 5 : une case en diagonale compte comme une case.
  const cases = (S, P) => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.max(Math.abs(P[i][0] - P[i - 1][0]), Math.abs(P[i][1] - P[i - 1][1])) / V.pas(S); return S.grille ? Math.round(s) : s; };
  function gestes(S, c, px) {
    if (visee) dessineVisee(S, c, px);
    zones(S).filter(z => !g?.zoneN || z.id !== maZone()).forEach(z => dessineZone(S, z, px)); if (g?.zoneN) dessineZone(S, g.zoneN, px);
    if (g?.p && g.P?.length) { ctx.beginPath(); g.P.forEach(([x, y]) => ctx.lineTo(x, y)); if (g.pos) ctx.lineTo(...g.pos); const v = vitesseDe(g.p), d = cases(S, g.P) * (S.metres || 1.5), R2 = g.reste; ctx.strokeStyle = R2 < 1e6 ? '#9be26a' : !v || d <= v + .01 ? '#9be26a' : d <= 2 * v + .01 ? '#ffd257' : '#ff5a43'; ctx.lineWidth = 3 * px; ctx.setLineDash([7 * px, 6 * px]); ctx.stroke(); ctx.setLineDash([]); if (g.pos) etiquette(g.pos[0], g.pos[1] - c * .4, metres(S, cases(S, g.P)) + (R2 < 1e6 ? `, reste ${metres(S, Math.max(0, R2 - d) / (S.metres || 1.5))}` : ''), px); }
    if (g?.regle) { trait([...g.a, ...g.b], '#20140a', 5 * px); trait([...g.a, ...g.b], '#ffe08a', 2.5 * px); etiquette(g.b[0], g.b[1], metres(S, cases(S, [g.a, g.b])), px); }
    const coul = sens === 1 ? '#8fd14f' : sens === 2 ? '#ff5a43' : '#ffe08a';
    if (g?.zone) { ctx.beginPath(); const [a, b] = g.zone; ctx.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.fillStyle = coul + '44'; ctx.fill(); ctx.strokeStyle = coul; ctx.lineWidth = 2 * px; ctx.stroke(); }
    if (g?.brosse) { ctx.beginPath(); g.brosse.forEach(([x, y]) => ctx.lineTo(x, y)); if (g.brosse.length === 1) ctx.lineTo(g.brosse[0][0] + .1, g.brosse[0][1]); ctx.strokeStyle = coul + '88'; ctx.lineWidth = c * taillePinceau; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(); }
    if (outil === 'v-pinceau' && mode === 'voile' && survol) { ctx.beginPath(); ctx.arc(...survol, c * taillePinceau / 2, 0, 7); ctx.strokeStyle = coul; ctx.lineWidth = 1.5 * px; ctx.stroke(); }
    if (chaine) { const P = [...chaine, ...(survol ? [accroche(S, survol)] : [])]; ctx.beginPath(); P.forEach(([x, y]) => ctx.lineTo(x, y)); if (outil === 'v-poly') { ctx.fillStyle = coul + '33'; ctx.fill(); } ctx.strokeStyle = outil === 'v-poly' ? coul : '#ffe08a'; ctx.lineWidth = 2.5 * px; ctx.stroke(); chaine.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 4 * px, 0, 7); ctx.fillStyle = '#fff3d3'; ctx.fill(); }); }
    if (g?.mur) trait([...g.mur[0], ...g.mur[1]], '#ffe08a', 3 * px);
  }
  function signaler(px) {
    D.etat.tableau.filter(x => x.t === 'signal').forEach(x => { const s = signaux.get(x.id); if (!s || s.n !== x.n) signaux.set(x.id, { n: x.n, t: premiers ? 0 : Date.now(), x: n(x.x), y: n(x.y), sc: x.sc }); }); premiers = false; let encore = false;
    signaux.forEach(s => { const a = (Date.now() - s.t) / 3000; if (a >= 1 || s.sc !== scene()?.id) return; encore = true; for (let i = 0; i < 3; i++) { const b = (a * 3 + i / 3) % 1; ctx.beginPath(); ctx.arc(s.x, s.y, (8 + 46 * b) * px, 0, 7); ctx.strokeStyle = `rgba(255,214,102,${(1 - b) * (1 - a * a)})`; ctx.lineWidth = 4 * px; ctx.stroke(); } }); if (encore) peindre();
  }

  /* ---------- Zones d'effet ----------
     Une par personne, rangée dans le tableau partagé. a : direction ; m : rayon, longueur ou côté, en mètres. */
  const zones = S => D.etat.tableau.filter(z => z.t === 'zone' && z.sc === S.id && FORMES.some(f => f[0] === z.f)).map(z => ({ ...z, x: n(z.x), y: n(z.y), a: n(z.a), m: Math.min(300, Math.max(0, n(z.m))) }));
  const maZone = () => 'zone:' + (mj() ? 'mj' : D.etat.persos[0]?.id || 'x');
  function dedans(S, z, p) { // touché si un morceau du pion est dans la forme, et sans mur entre lui et l'origine
    const u = V.unites(S, z.m), l = V.unites(S, 1.5) / 2, r = V.pas(S) * Math.max(.5, n(p.t)) * .34, c = Math.cos(-z.a), s = Math.sin(-z.a);
    return [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([i, j]) => { const X = p.x + i - z.x, Y = p.y + j - z.y, a = X * c - Y * s, b = Math.abs(X * s + Y * c); return z.f === 'cercle' ? Math.hypot(X, Y) <= u : a >= 0 && a <= u && b <= (z.f === 'cone' ? a / 2 : z.f === 'ligne' ? l : u / 2); }) && !V.abrite(S, z.x, z.y, p.x, p.y);
  }
  const touches = (S, z) => montres(S).filter(p => dedans(S, z, p));
  function dessineZone(S, z, px) {
    const u = V.unites(S, z.m), l = z.f === 'ligne' ? V.unites(S, 1.5) / 2 : u / 2; ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(z.a); ctx.beginPath();
    if (z.f === 'cercle') ctx.arc(0, 0, u, 0, 7); else if (z.f === 'cone') { ctx.moveTo(0, 0); ctx.lineTo(u, -u / 2); ctx.lineTo(u, u / 2); ctx.closePath(); } else ctx.rect(0, -l, u, 2 * l);
    ctx.fillStyle = 'rgba(226,84,40,.26)'; ctx.fill(); ctx.strokeStyle = '#ff8a4a'; ctx.lineWidth = 2.5 * px; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 4 * px, 0, 7); ctx.fillStyle = '#ffe08a'; ctx.fill(); ctx.restore();
    touches(S, z).forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, V.pas(S) * Math.max(.5, n(p.t)) * .5, 0, 7); ctx.strokeStyle = '#ff8a4a'; ctx.lineWidth = 3 * px; ctx.setLineDash([4 * px, 3 * px]); ctx.stroke(); ctx.setLineDash([]); });
  }
  function frapper(z) {
    const S = scene(), v = Math.round(n(degats)); if (v <= 0) return liens.dire('Écris d’abord les dégâts.'); const avant = [], dits = [];
    touches(S, z).forEach(p => { const k = parts[p.id] ?? 1, d = Math.floor(v * k); if (!d) return; const f = p.perso && D.etat.persos.find(x => x.id === p.perso), l = ligneDe(p);
      if (f) { avant.push([f.id, 'p', { pv: f.pv, pvTemp: f.pvTemp }]); liens.degats(f, d); } else if (l && l.pv !== null) { avant.push([l.id, 'l', { pv: l.pv }]); l.pv = Math.max(0, n(l.pv) - d); } else return; dits.push(`${p.nom} −${d}`); });
    if (!dits.length) return liens.dire('Personne à toucher : seules les créatures de la rencontre ont des PV.');
    noter(() => avant.forEach(([id, g, x]) => Object.assign((g === 'p' ? D.etat.persos : D.etat.rencontre.lignes).find(y => y.id === id) || {}, x))); parts = {}; D.etat.tableau = D.etat.tableau.filter(x => x.id !== z.id); liens.dire(dits.join(', ')); change();
  }
  // Vitesse en mètres : la règle de déplacement change de couleur au-delà.
  function vitesseDe(p) { const f = p.perso && D.etat.persos.find(x => x.id === p.perso); if (f) return n(Regles.calculer(f).vitesse.total); const x = p.note && D.etat.notes.find(y => y.id === p.note), m = x && /Vitesse\b\D{0,6}(\d+(?:,\d+)?)/i.exec(Bestiaire.texte(x) || ''); return m ? n(m[1].replace(',', '.')) : 0; }

  /* ---------- Gestes ---------- */
  const loin = () => 12 / vue.k;
  const sous = (S, [x, y]) => montres(S).filter(p => Math.hypot(p.x - x, p.y - y) <= Math.max(V.pas(S) * Math.max(.5, n(p.t)) * .48, 10 / vue.k)).sort((a, b) => n(a.t) - n(b.t) || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  const ecartMur = ([a, b, c, d], [x, y]) => { const dx = c - a, dy = d - b, l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / l)) : 0; return Math.hypot(a + t * dx - x, b + t * dy - y); };
  const murSous = (S, p, f = () => true) => S.murs.filter(f).map(w => [ecartMur(w.a, p), w]).filter(([e]) => e <= loin()).sort((a, b) => a[0] - b[0])[0]?.[1];
  // Un mur s'accroche au bout d'un autre : pas de trou par où la lumière passe.
  function accroche(S, [x, y]) { if (!outil.startsWith('m-')) return [r1(x), r1(y)]; let m = loin(), r = [x, y]; [...S.murs.map(w => w.a), ...(chaine ? chaine.map(p => [...p, ...p]) : [])].forEach(a => [0, 2].forEach(i => { const e = Math.hypot(a[i] - x, a[i + 1] - y); if (e < m) { m = e; r = [a[i], a[i + 1]]; } })); if (r[0] === x && 'psf'.includes(outil[2])) S.murs.forEach(w => { const [a, b, c, d] = w.a, dx = c - a, dy = d - b, l = dx * dx + dy * dy; if (!l) return; const t = Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / l)), e = Math.hypot(a + t * dx - x, b + t * dy - y); if (e < m) { m = e; r = [a + t * dx, b + t * dy]; } }); return r.map(r1); }
  function poserMurs(S, l) {
    const k = outil[2], neufs = l.filter(a => Math.hypot(a[2] - a[0], a[3] - a[1]) > 1).map(a => ({ id: D.id(), k: k === 'a' ? 'm' : k, a: a.map(r1), ...('ps'.includes(k) ? { o: false } : {}) })); if (!neufs.length) return; garderScene(S, 'murs');
    // Une porte posée sur un mur y perce son passage.
    if ('ps'.includes(k)) neufs.forEach(w => { S.murs = S.murs.flatMap(m => { if (m.k !== 'm' || ecartMur(m.a, w.a.slice(0, 2)) > 2 || ecartMur(m.a, w.a.slice(2)) > 2) return [m]; const [a, b] = m.a, d = (x, y) => Math.hypot(x - a, y - b), [p, q] = [w.a.slice(0, 2), w.a.slice(2)].sort((x, y) => d(...x) - d(...y)); return [[a, b, ...p], [...q, m.a[2], m.a[3]]].filter(z => Math.hypot(z[2] - z[0], z[3] - z[1]) > 1).map(z => ({ ...m, id: D.id(), a: z })); }); });
    S.murs = [...S.murs, ...neufs]; change();
  }
  function peindreVoile(S, dessin) { // le tracé est converti en cases fines : 1 ouvert, 2 caché, 0 automatique
    garderScene(S, 'voile'); const hh = V.haut(S), c = document.createElement('canvas'); c.width = V.N; c.height = hh; const x = c.getContext('2d', { willReadFrequently: true }); x.scale(V.N / 1000, V.N / 1000); x.fillStyle = x.strokeStyle = '#000'; dessin(x); const d = x.getImageData(0, 0, V.N, hh).data, G = V.deranger(S.voile, S); for (let i = 0; i < G.length; i++) if (d[4 * i + 3] > 110) G[i] = sens; S.voile = V.ranger(G); change();
  }
  const polyVoile = (S, P) => P.length > 2 && peindreVoile(S, x => { x.beginPath(); P.forEach(p => x.lineTo(...p)); x.fill(); });
  function finir() { const S = scene(), P = chaine; chaine = null; if (P && outil === 'v-poly') polyVoile(S, P); peindre(); barre(); }
  const ecart2 = () => { const [a, b] = [...doigts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  function bas(e) {
    const S = scene(); if (!S?.h || !vue) return; toile.focus({ preventScroll: true }); toile.setPointerCapture(e.pointerId); doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size === 2) { g = null; pince = ecart2(); peindre(); return; } if (doigts.size > 2) return;
    const p = point(e); g = { ex: e.clientX, ey: e.clientY, vx: vue.x, vy: vue.y, a: p, bouge: false };
    if (e.button === 1 || e.button === 2 || e.ctrlKey) { g.pan = true; g.droit = e.button !== 1; return; }
    if (outil === 'main') { const q = sous(S, p); if (q) { g.clic = q; if (aMoi(q)) { const non = retenu(q); if (!mj() && S.gel) { if (!visee) liens.dire('Le meneur a bloqué les déplacements.'); } else if (non) g.non = !visee && non; else { g.p = q; g.reste = resteDe(q); g.P = [[q.x, q.y]]; } } } else { g.porte = murSous(S, p, w => 'ps'.includes(w.k)); if (g.porte && !mj() && !g.porte.id) g.porte = null; g.pan = true; } }
    else if (outil === 'regle') { const q = sous(S, p); g.a = q ? [q.x, q.y] : S.grille ? caler(S, ...p, 1) : p; g.b = g.a; g.regle = true; }
    else if (outil === 'zone') { const c = V.pas(S) / 2, soi = visee?.soi && pions(S).find(aMoi), q = soi || sous(S, p), o = q ? [q.x, q.y] : S.grille ? [Math.round((p[0] - n(S.dx) * 2 * c) / c) * c + n(S.dx) * 2 * c, Math.round((p[1] - n(S.dy) * 2 * c) / c) * c + n(S.dy) * 2 * c] : p; g.zoneN = { id: maZone(), t: 'zone', sc: S.id, f: forme, m: portee, x: r1(o[0]), y: r1(o[1]), a: 0, nom: mj() ? 'Meneur' : D.etat.persos[0]?.nom || '' }; }
    else if (outil === 'v-pinceau') g.brosse = [p]; else if (outil === 'v-rect' || outil === 'm-salle') g.zone = [accroche(S, p), p];
    else if (outil === 'm-gomme') { g.gomme = new Set(); gommer(S, p); }
    else if (outil === 'm-ajuste') { let m = loin(); S.murs.forEach(w => [0, 2].forEach(i => { const d = Math.hypot(w.a[i] - p[0], w.a[i + 1] - p[1]); if (d < m) { m = d; g.bout = [w.a[i], w.a[i + 1]]; } })); if (g.bout) { g.lies = S.murs.flatMap(w => [0, 2].filter(i => Math.hypot(w.a[i] - g.bout[0], w.a[i + 1] - g.bout[1]) < .6).map(i => [w.id, i])); garderScene(S, 'murs'); } else g.pan = true; }
    else if (outil === 'l-pose') { g.lum = S.lums.map(l => [Math.hypot(l.x - p[0], l.y - p[1]), l]).filter(([d]) => d < loin() * 1.3).sort((a, b) => a[0] - b[0])[0]?.[1]; if (g.lum) garderScene(S, 'lums'); }
    peindre();
  }
  function gommer(S, p) { const w = murSous(S, p); if (!w || g.gomme.has(w.id)) return; if (!g.gomme.size) garderScene(S, 'murs'); g.gomme.add(w.id); S.murs = S.murs.filter(x => x !== w); }
  function va(e) {
    const S = scene(); if (!S || !vue) return; survol = e.pointerType === 'mouse' || doigts.size ? point(e) : null; if (!doigts.has(e.pointerId)) { if (chaine || outil === 'v-pinceau') peindre(); return; }
    doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pince) { if (doigts.size < 2) return; const m = ecart2(), t = taille(); vue.x += m.x - pince.x; vue.y += m.y - pince.y; autour(m.d / pince.d, m.x - t.left, m.y - t.top); pince = m; return; }
    if (!g) return; const dx = e.clientX - g.ex, dy = e.clientY - g.ey, p = survol; if (Math.hypot(dx, dy) > 5) g.bouge = true; if (!g.bouge && !g.brosse) return;
    if (g.p) { // le pion avance case par case ; un joueur est arrêté par les murs
      const but = e.altKey ? p.map(r1) : caler(S, ...p, g.p.t), d = g.P[g.P.length - 1]; if (Math.hypot(but[0] - d[0], but[1] - d[1]) > .5) { if (passe(e) || !V.bloque(S, ...d, ...but)) { const k = g.P.findIndex(q => Math.hypot(q[0] - but[0], q[1] - but[1]) < .5); if (k >= 0) g.P.length = k + 1; else if (coutChemin(S, [...g.P, but]) <= g.reste + .01) g.P.push(but); } } g.pos = g.P[g.P.length - 1];
    } else if (g.zoneN) { if (forme === 'cercle') { g.zoneN.x = r1(p[0]); g.zoneN.y = r1(p[1]); } else g.zoneN.a = Math.round(Math.atan2(p[1] - g.zoneN.y, p[0] - g.zoneN.x) * 1000) / 1000; } else if (g.regle) { const q = sous(S, p); g.b = q ? [q.x, q.y] : S.grille ? caler(S, ...p, 1) : p; } else if (g.brosse) (e.getCoalescedEvents?.() || []).concat(e).forEach(c => g.brosse.push(point(c))); else if (g.zone) g.zone[1] = accroche(S, p); else if (g.gomme) gommer(S, p);
    else if (g.lies) { const [x, y] = [r1(p[0]), r1(p[1])]; g.lies.forEach(([id, i]) => { const w = S.murs.find(z => z.id === id); if (w) { w.a = w.a.slice(); w.a[i] = x; w.a[i + 1] = y; } }); }
    else if (g.lum) { g.lum.x = r1(p[0]); g.lum.y = r1(p[1]); }
    else if (outil.startsWith('m-') && !chaine) g.mur = [accroche(S, g.a), accroche(S, p)];
    else if (g.pan || !['l-pose'].includes(outil)) { vue.x = g.vx + dx; vue.y = g.vy + dy; return cadrer(); }
    peindre();
  }
  function haut(e) {
    if (!doigts.delete(e.pointerId)) return; if (pince) { if (!doigts.size) pince = null; return; } const k = g, S = scene(); g = null; if (!k || !S) return; if (e.type === 'pointercancel') return peindre(); const p = point(e);
    if (k.droit && !k.bouge) return liens.menu?.(e.clientX, e.clientY); if (k.non && k.bouge) return liens.dire(k.non);
    if (visee && !visee.zone && !k.bouge && outil === 'main') return choisir(S, k.clic);
    if (k.p && k.bouge) { const f = k.P[k.P.length - 1]; sel = { id: k.p.id, muet: true }; if (k.P.length > 1) return bouger(k.p, ...f, k.P); return rafraichir(); }
    if (k.regle) return peindre(); if (k.zoneN) { D.etat.tableau = [...D.etat.tableau.filter(x => x.id !== k.zoneN.id), k.zoneN]; parts = {}; sel = null; if (visee?.zone) { visee.pose = k.zoneN; liens.visee?.(); } else panneau = 'zone'; return change(); }
    if (k.brosse) return peindreVoile(S, x => { x.lineWidth = V.pas(S) * taillePinceau; x.lineCap = x.lineJoin = 'round'; x.beginPath(); k.brosse.forEach(q => x.lineTo(...q)); if (k.brosse.length === 1) x.lineTo(k.brosse[0][0] + .1, k.brosse[0][1]); x.stroke(); });
    if (k.zone) { const [a, b] = k.zone; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3) return peindre(); return outil === 'v-rect' ? peindreVoile(S, x => x.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))) : poserMurs(S, [[a[0], a[1], b[0], a[1]], [b[0], a[1], b[0], b[1]], [b[0], b[1], a[0], b[1]], [a[0], b[1], a[0], a[1]]]); }
    if (k.gomme) return k.gomme.size ? change() : peindre(); if (k.lies) return k.bouge ? change() : (pile.pop(), clicMur(S, p)); if (k.mur && k.bouge) return poserMurs(S, [[...k.mur[0], ...k.mur[1]]]);
    if (k.lum) { if (k.bouge) return change(); pile.pop(); sel = { lum: k.lum.id }; return rafraichir(); } if (k.bouge) return peindre();
    if (outil === 'main') { if (k.clic) { sel = { id: k.clic.id }; panneau = ''; return rafraichir(); } if (k.porte) return porte(k.porte); sel = null; return rafraichir(); }
    if (outil === 'signal') { const qui = mj() ? 'mj' : D.etat.persos[0]?.id || 'x', id = 'signal:' + qui; D.etat.tableau = [...D.etat.tableau.filter(x => x.id !== id), { id, t: 'signal', sc: S.id, x: r1(p[0]), y: r1(p[1]), n: Date.now() }]; return change(); }
    if (outil === 'm-ajuste') return clicMur(S, p);
    if (outil === 'v-poly' || /^m-[mpsfr]$/.test(outil)) {
      const q = accroche(S, p), d = chaine?.[chaine.length - 1]; if (!chaine) chaine = [q]; else if (Math.hypot(q[0] - d[0], q[1] - d[1]) < loin() * .7 || outil === 'v-poly' && chaine.length > 2 && Math.hypot(q[0] - chaine[0][0], q[1] - chaine[0][1]) < loin()) return finir();
      else if (outil === 'v-poly') chaine.push(q); else { const porteSeule = 'ps'.includes(outil[2]); chaine = porteSeule ? null : [q]; poserMurs(S, [[...d, ...q]]); } barre(); return peindre();
    }
    if (outil === 'l-pose') { garderScene(S, 'lums'); const l = { id: D.id(), x: r1(p[0]), y: r1(p[1]), v: 6, f: 12, on: true }; S.lums = [...S.lums, l]; sel = { lum: l.id }; return change(); }
    peindre();
  }
  function clicMur(S, p) { const w = murSous(S, p); sel = w ? { mur: w.id } : null; rafraichir(); }
  function touche(e) {
    const S = scene(); if (!S) return; if (e.key === 'Escape' && (chaine || sel)) { e.stopPropagation(); if (chaine) { chaine = null; barre(); peindre(); } else { sel = null; rafraichir(); } return; } if (e.key === 'Enter' && chaine) return finir();
    if ((e.metaKey || e.ctrlKey) && e.key === 'z' && mj()) { e.preventDefault(); return annuler(); }
    const f = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], p = f && pions(S).find(x => x.id === sel?.id); if (!p || !aMoi(p) || !mj() && S.gel) return; e.preventDefault();
    const c = V.pas(S), b = caler(S, p.x + f[0] * c, p.y + f[1] * c, p.t), non = retenu(p); if (non) return liens.dire(non); if (coutChemin(S, [[p.x, p.y], b]) > resteDe(p) + .01) return liens.dire('Il ne te reste pas assez de déplacement.'); if (passe(e) || !V.bloque(S, p.x, p.y, ...b)) bouger(p, ...b, [[p.x, p.y], b]);
  }
  function annuler() { const f = pile.pop(); if (!f) return; f(); change(); }

  /* ---------- Viser (joueur) ---------- */
  const lanceur = S => pions(S).find(p => p.perso && aMoi(p) && (!visee?.perso || p.perso === visee.perso));
  function possible(S, q) { const a = lanceur(S), i = visee?.i; if (!a || !i) return 'pas de pion'; if (i.cible === 'ennemi' && (q.perso || q.id === a.id)) return 'pas une cible pour cette action'; if (q.ko && i.cible !== 'ami') return 'à terre'; return horsAtteinte(S, a, q, i.portee[1]); }
  const cibles = () => { const S = scene(); return S && visee ? montres(S).filter(q => !possible(S, q)) : []; };
  // Désavantage : cible à longue portée, ou tir avec un ennemi debout au contact.
  function gene(q, i = visee?.i) { const S = scene(), a = lanceur(S); return !a || !i?.loin ? '' : ecartEntre(S, a, q) > i.portee[0] + .01 ? 'longue portée' : montres(S).some(e => !e.perso && !e.ko && !horsAtteinte(S, a, e, 1.5)) ? 'ennemi au contact' : ''; }
  function choisir(S, q) { if (!q) return; const non = possible(S, q); if (non) return liens.dire(`${q.nom || 'Cette créature'} : ${non}${non === 'hors de portée' ? ', à ' + metres(S, ecartEntre(S, lanceur(S), q) / (S.metres || 1.5)) : ''}.`); visee.fin(q); }
  function viser(v) { visee = v; if (v?.zone) { outil = 'zone'; forme = v.zone.f; portee = v.zone.m; } else outil = 'main'; if (panneau === 'zone') panneau = ''; sel = null; if (!v) liens.visee?.(); if (boite) rafraichir(); }
  const frappe = d => { const S = scene(), a = lanceur(S); if (!a) return false; D.etat.tableau = [...D.etat.tableau, { t: 'coup', sc: S.id, de: a.id, ...d, id: 'coup:' + D.id() }]; liens.change(); return true; };
  function dessineVisee(S, c, px) {
    const a = lanceur(S), i = visee?.i; if (!a || !i?.portee) return; const cadre = (m, coul, tirets) => { const k = Math.round(m / (S.metres || 1.5)) * c + large2(a) * c / 2; if (k > 1500) return; ctx.beginPath(); ctx.rect(a.x - k, a.y - k, 2 * k, 2 * k); ctx.fillStyle = 'rgba(255,224,138,.10)'; if (!tirets) ctx.fill(); ctx.strokeStyle = coul; ctx.lineWidth = 2.5 * px; ctx.setLineDash(tirets ? [9 * px, 7 * px] : []); ctx.stroke(); ctx.setLineDash([]); };
    cadre(i.portee[0], '#ffe08a'); if (i.portee[1] > i.portee[0]) cadre(i.portee[1], '#ff9d4a', true);
    if (!visee.zone) cibles().forEach(q => { ctx.beginPath(); ctx.arc(q.x, q.y, c * Math.max(.5, n(q.t) || 1) * .5 + 2 * px, 0, 7); ctx.strokeStyle = gene(q) ? '#ff9d4a' : '#ffe08a'; ctx.lineWidth = 5 * px; ctx.stroke(); });
  }

  /* ---------- Barres et panneaux ---------- */
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const bt = (cmd, t, c = '', x = '') => `<button class="btn ${c}" data-a="jeu" data-v="${h(cmd)}" ${x}>${t}</button>`;
  const opt = (l, v) => l.map(([k, t]) => `<option value="${h(k)}" ${String(k) === String(v) ? 'selected' : ''}>${h(t)}</option>`).join('');
  const ch = (t, k, v, plus = '') => `<label class="champ"><span>${t}</span><input data-j="${k}" value="${h(v)}" ${plus}></label>`, cs = (t, k, v, l) => `<label class="champ"><span>${t}</span><select data-j="${k}">${opt(l, v)}</select></label>`, cc = (t, k, v) => `<label class="j-coche"><input type="checkbox" data-j="${k}" ${v ? 'checked' : ''}><span>${t}</span></label>`;
  function barre() {
    if (!boite) return; const S = scene(), m = mj(), b = boite.querySelector('.j-outils'), modes = m && S ? `<div class="q-puces">${MODES.map(([k, t]) => `<button data-a="jeu" data-v="mode|${k}" class="${mode === k ? 'on' : ''}" aria-pressed="${mode === k}">${t}</button>`).join('')}</div>` : '';
    const plus = mode === 'voile' && m ? `<div class="q-puces">${[[1, 'Montrer'], [2, 'Cacher'], [0, 'Automatique']].map(([k, t]) => `<button data-a="jeu" data-v="sens|${k}" class="${sens === k ? 'on' : ''}" aria-pressed="${sens === k}">${t}</button>`).join('')}</div>${outil === 'v-pinceau' ? `<label class="j-taille">Taille <input type="range" min="0.5" max="8" step="0.5" value="${taillePinceau}" data-j="pinceau" aria-label="Taille du pinceau"></label>` : ''}<div class="rang">${bt('voile|1', 'Tout montrer')}${bt('voile|2', 'Tout cacher')}${bt('voile|0', 'Remettre à zéro')}</div>` : '';
    const pz = outil === 'zone' ? `<div class="rang"><div class="q-puces">${FORMES.map(([k, t]) => `<button data-a="jeu" data-v="forme|${k}" class="${forme === k ? 'on' : ''}" aria-pressed="${forme === k}">${t}</button>`).join('')}</div><label class="j-taille">${forme === 'cercle' ? 'Rayon' : forme === 'cube' ? 'Côté' : 'Longueur'} <input type="number" min="1.5" max="300" step="1.5" value="${portee}" data-j="portee"> m</label></div>` : '';
    if (b.contains(document.activeElement) && document.activeElement.matches('input')) return;
    b.innerHTML = S ? `${modes}<div class="puces">${OUTILS[m ? mode : 'jouer'].map(([k, t, d]) => `<button class="outil ${outil === k ? 'on' : ''}" data-a="jeu" data-v="outil|${k}" aria-pressed="${outil === k}">${ic(d)}<span>${t}</span></button>`).join('')}${m ? `<button class="outil" data-a="jeu" data-v="annuler" ${pile.length ? '' : 'disabled'}>${ic('M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2')}<span>Annuler</span></button>` : ''}${chaine ? `<button class="outil" data-a="jeu" data-v="fini">${ic('M5 13l4 4L19 7')}<span>Fini</span></button>` : ''}</div>${plus}${pz}` : ''; boite.dataset.outil = outil;
  }
  function tete() {
    const S = scene(), l = scenes(), P = S ? jeuDe(S).pions : []; const manque = S ? [...D.etat.persos.filter(p => !P.some(x => x.perso === p.id)).map(p => ['p-' + p.id, p.nom || 'Sans nom', 'Personnages']), ...(D.etat.rencontre?.lignes || []).filter(x => x.note && !P.some(y => y.ligne === x.id)).map(x => ['l-' + x.id, x.nom, 'Rencontre'])] : [], pnj = S ? D.etat.notes.filter(x => /^PNJ/.test(x.dossier || '')).sort((a, b) => a.titre.localeCompare(b.titre, 'fr')) : [], grp = t => { const m = manque.filter(x => x[2] === t); return m.length ? `<optgroup label="${t}">${m.map(([k, v]) => `<option value="${h(k)}">${h(v)}</option>`).join('')}</optgroup>` : ''; };
    const vus = S ? P.filter(p => p.perso) : [];
    return `<select data-j="scene" aria-label="Scène">${l.map(s => `<option value="${h(s.id)}" ${s === S ? 'selected' : ''}>${h(s.titre)}${s.active ? ' (ouverte)' : ''}</option>`).join('')}<option value="+">Nouvelle scène…</option></select>
      ${S ? `${bt('ouvrir', S.active ? 'Fermer aux joueurs' : 'Ouvrir aux joueurs', S.active ? '' : 'v')}<select data-j="ajouter" aria-label="Ajouter un pion"><option value="">Ajouter un pion…</option>${manque.length > 1 ? `<option value="tout">Tout le monde (${manque.length})</option>` : ''}${grp('Personnages')}${grp('Rencontre')}<optgroup label="PNJ">${pnj.map(x => `<option value="n-${h(x.id)}">${h(x.titre)}</option>`).join('')}</optgroup></select>
      <select data-j="parqui" aria-label="Voir comme"><option value="">Vue du meneur</option><option value="groupe" ${parQui === 'groupe' ? 'selected' : ''}>Vue du groupe</option>${vus.map(p => `<option value="${h(p.perso)}" ${parQui === p.perso ? 'selected' : ''}>Vue de ${h(p.nom)}</option>`).join('')}</select>${D.etat.rencontre?.lignes.length ? `<button class="btn" data-a="rentour" data-v="1">${D.etat.rencontre.tour ? 'Tour suivant' : 'Commencer le combat'}</button>${D.etat.rencontre.tour ? Rencontre.choixMult() : ''}` : ''}<button class="btn j-large" data-a="jeuplein">${D.etat.tablePleine ? 'Réduire' : 'Grande table'}</button>${bt('reglages', 'Réglages', panneau === 'reglages' ? 'v' : '')}` : ''}`;
  }
  function panneauHtml() {
    const S = scene(), m = mj(), haut2 = t => `<div class="rang"><h3 class="g">${t}</h3>${bt('fermer', '×', 'mini', 'aria-label="Fermer"')}</div>`; if (!S && panneau !== 'neuve') return '';
    if (m && panneau === 'neuve') { const c = D.etat.notes.filter(x => x.dossier === 'Cartes' && x.image).sort((a, b) => a.titre.localeCompare(b.titre, 'fr')); return `${haut2('Nouvelle scène')}<p class="doux">Choisis une de tes cartes, ou une image de cet appareil.</p>${c.map(x => `<div class="q-r"><button class="n" data-a="jeu" data-v="depuis|${h(x.id)}">${h(x.titre)}</button></div>`).join('')}<div class="rang">${bt('image', 'Une image de cet appareil')}</div>`; }
    if (m && panneau === 'reglages') return `${haut2('Réglages de la scène')}${ch('Nom', 'S.titre', S.titre)}
      ${cs('Brouillard', 'S.fog', S.fog, [['vision', 'Vision des personnages'], ['main', 'À la main'], ['aucun', 'Aucun']])}${S.fog === 'vision' ? cs('Lumière du lieu', 'S.ambiance', S.ambiance, [['jour', 'Plein jour'], ['penombre', 'Pénombre'], ['nuit', 'Nuit']]) + cc('Garder en mémoire ce qui est exploré', 'S.explorer', S.explorer) + cc('Tout le groupe partage sa vue', 'S.partage', S.partage) : ''}${cc('Bloquer les déplacements des joueurs', 'S.gel', S.gel)}${cc('Mes pions traversent les murs (sinon : touche Alt)', 'traverse', traverse)}
      <h3>Grille</h3>${cc('Afficher la grille et s’y aligner', 'S.grille', S.grille)}<div class="j-trois">${ch('Cases en largeur', 'S.cols', S.cols, 'type="number" min="4" max="200" step="0.1"')}${ch('Décalage →', 'S.dx', S.dx, 'type="number" min="-1" max="1" step="0.05"')}${ch('Décalage ↓', 'S.dy', S.dy, 'type="number" min="-1" max="1" step="0.05"')}</div>${ch('Mètres par case', 'S.metres', S.metres, 'type="number" min="0.5" max="1000" step="0.5"')}
      <div class="rang enroule">${S.fog === 'vision' && S.explorer ? bt('oublier', 'Oublier l’exploration') : ''}${bt('dupliquer', 'Dupliquer')}${bt('supprimer', 'Supprimer la scène')}</div>`;
    if (panneau === 'zone' && zones(S).length) return haut2('Zones') + zones(S).map(z => { const l = touches(S, z), aElle = z.id === maZone();
      return `<section class="j-zone"><p><b>${h(z.nom)}</b> · ${FORMES.find(f => f[0] === z.f)[1].toLowerCase()} de ${String(z.m).replace('.', ',')} m</p>${l.map(p => m ? `<div class="rang"><span class="g">${h(p.nom)}</span><select data-j="Z.${h(p.id)}" aria-label="Dégâts de ${h(p.nom)}">${opt([[1, 'Dégâts entiers'], [.5, 'Moitié'], [2, 'Double'], [0, 'Rien']], parts[p.id] ?? 1)}</select></div>` : `<div>${h(p.nom || 'Créature')}</div>`).join('') || '<p class="doux">Personne dans la zone.</p>'}
        ${m && l.length ? `<div class="rang"><input data-j="degats" value="${h(degats)}" inputmode="numeric" placeholder="Dégâts" aria-label="Dégâts">${bt('frapper|' + z.id, 'Appliquer', 'v')}</div>` : ''}${m || aElle ? bt('otezone|' + z.id, 'Effacer la zone') : ''}</section>`; }).join('');
    const p = sel?.id && !sel.muet && pions(S).find(x => x.id === sel.id); // un pion qu'on vient de glisser n'ouvre pas sa fenêtre
    if (p && aMoi(p)) {
      const f = p.perso && D.etat.persos.find(x => x.id === p.perso), l = ligneDe(p), lum = LUMS.findIndex(([, a, b]) => a === n(p.lum?.[0]) && b === n(p.lum?.[1])), eclaire = `<label class="champ"><span>Lumière portée</span><select data-j="P.lum">${lum < 0 ? '<option selected>Personnalisée</option>' : ''}${LUMS.map(([t, a, b], i) => `<option value="${i}" ${i === lum ? 'selected' : ''}>${t}${b ? ` (${String(a).replace('.', ',')} / ${String(b).replace('.', ',')} m)` : ''}</option>`).join('')}</select></label>`;
      if (!m) return `${haut2(h(p.nom))}${eclaire}<p class="petit doux">Glisse ton pion pour avancer, ou utilise les flèches du clavier. Touche une porte proche pour l’ouvrir.</p>`;
      const pv = f ? `<div class="q-pv"><button data-a="pvmj" data-v="${f.id}|-1" aria-label="Enlever 1 PV">−</button><button class="q-nb" data-a="pvde" data-v="${f.id}"><b>${n(f.pv)}</b> / ${Regles.calculer(f).pvMax.total}</button><button data-a="pvmj" data-v="${f.id}|1" aria-label="Ajouter 1 PV">+</button></div>` : l ? `<div class="q-pv"><button data-a="renpv" data-v="${l.id}|-1" aria-label="Enlever 1 PV">−</button><input inputmode="text" data-ren="${l.id}|pv" value="${l.pv ?? ''}" aria-label="PV : écrire le total, ou +5, -8" autocomplete="off"><span>/ ${l.pvMax ?? '?'}</span><button data-a="renpv" data-v="${l.id}|1" aria-label="Ajouter 1 PV">+</button></div>` : '';
      return `${haut2(h(p.nom))}${pv}${f ? '' : ch('Nom', 'P.nom', p.nom)}${cs('Taille', 'P.t', p.t, TAILLES)}${eclaire}${p.perso ? ch('Vision dans le noir (m)', 'P.nuit', n(p.nuit), 'type="number" min="0" max="60" step="1.5"') : cc('Montrer son nom aux joueurs', 'P.nomVu', p.nomVu)}${f ? '' : `<label class="champ"><span>États</span><select data-j="P.etat"><option value="">Ajouter ou retirer…</option>${ETATS.map(e => `<option value="${e.id}">${(p.etats || []).includes(e.id) ? '✓ ' : ''}${h(e.nom)}</option>`).join('')}</select></label>${(p.etats || []).length ? `<p class="petit">${(p.etats || []).map(i => h(ETATS.find(e => e.id === i)?.nom || i)).join(', ')}</p>` : ''}`}${cc('Caché : visible de toi seul', 'P.cache', p.couche === 'mj')}
        <div class="rang enroule">${f ? bt('fiche', 'Ouvrir la fiche') : p.note ? bt('fiche', 'Voir sa fiche') : ''}${bt('retirer', 'Retirer de la carte')}</div>`;
    }
    const L = m && sel?.lum && S.lums.find(x => x.id === sel.lum); if (L) return `${haut2('Lumière')}<div class="j-trois">${ch('Vive (m)', 'L.v', L.v, 'type="number" min="0" max="200" step="0.5"')}${ch('Jusqu’à (m)', 'L.f', L.f, 'type="number" min="0" max="200" step="0.5"')}</div>${cs('Couleur', 'L.c', L.c || '', COULEURS)}${cc('Allumée', 'L.on', L.on !== false)}<div class="rang">${bt('otelum', 'Supprimer')}</div>${S.ambiance === 'jour' ? '<p class="petit doux">Il fait plein jour dans cette scène : passe en pénombre ou en nuit dans « Réglages » pour que la lumière compte.</p>' : ''}`;
    const w = m && sel?.mur && S.murs.find(x => x.id === sel.mur); if (w) return `${haut2('ps'.includes(w.k) ? 'Porte' : 'Mur')}${cs('Genre', 'W.k', w.k, [['m', 'Mur'], ['f', 'Obstacle : on voit par-dessus'], ['r', 'Rideau, fumée : on passe sans voir'], ['p', 'Porte'], ['s', 'Porte secrète']])}${'ps'.includes(w.k) ? cc('Ouverte', 'W.o', w.o) + cc('Verrouillée pour les joueurs', 'W.v', w.v) : ''}<div class="rang">${bt('otemur', 'Supprimer')}</div>`;
    return '';
  }
  function rafraichir() {
    if (!boite?.isConnected) return; const S = scene(), m = mj(); if (sel?.id && !pions(S).some(p => p.id === sel.id)) sel = null; if (parQui && parQui !== 'groupe' && !pions(S).some(p => p.perso === parQui)) parQui = '';
    const a = document.activeElement, t = boite.querySelector('.j-tete'), P = boite.querySelector('.j-panneau');
    if (m && !t.contains(a)) t.innerHTML = tete(); if (!g) barre();
    const x = panneauHtml(); if (x !== dernierPan && !(P.contains(a) && a.matches('input:not([type=checkbox]),select') && a.value !== a.defaultValue && a.tagName === 'INPUT')) { const k = P.contains(a) && (a.dataset.j ? `[data-j="${a.dataset.j}"]` : a.dataset.v ? `[data-v="${CSS.escape(a.dataset.v)}"]` : ''); P.innerHTML = dernierPan = x; P.hidden = !x; if (k) P.querySelector(k)?.focus({ preventScroll: true }); }
    const v = boite.querySelector('.j-vide'), msg = !S ? (m ? 'Aucune scène pour l’instant. Choisis « Nouvelle scène… » en haut.' : 'Le meneur n’a pas encore ouvert de scène.') : !m && !pions(S).some(aMoi) ? 'Ton personnage n’est pas encore sur la carte.' : ''; v.textContent = msg; v.hidden = !msg; peindre();
  }
  function saisie(e) {
    const el = e.target, k = el.dataset.j; if (!k) return; e.stopPropagation(); const S = scene(), v = el.type === 'checkbox' ? el.checked : el.value; el.defaultValue = el.value;
    if (k === 'degats') { degats = v; return; } if (k === 'portee') { portee = Math.min(300, Math.max(1.5, n(v) || 6)); return barre(); } if (k.startsWith('Z.')) { parts[k.slice(2)] = n(v); return; }
    if (k === 'traverse') { traverse = v; return; }
    if (k === 'pinceau') { taillePinceau = n(v); return peindre(); }
    if (k === 'scene') { if (v === '+') { panneau = 'neuve'; el.blur(); return rafraichir(); } choix = v; vue = null; sel = chaine = null; pile = []; parQui = ''; el.blur(); return rafraichir(); }
    if (k === 'ajouter') { el.blur(); const l = v === 'tout' ? [...el.options].map(o => o.value).filter(o => /^[pl]-/.test(o)) : [v]; let p; l.forEach(x => { p = ajouter(x) || p; }); if (p && l.length === 1) sel = { id: p.id }; return change(); }
    if (k === 'parqui') { parQui = v; el.blur(); return rafraichir(); }
    const [o, c] = k.split('.');
    if (o === 'S') { const num = { cols: [4, 200], dx: [-1, 1], dy: [-1, 1], metres: [.5, 1000] }[c]; garderScene(S, c); S[c] = num ? Math.min(num[1], Math.max(num[0], n(v) || (c === 'cols' ? S.cols : c === 'metres' ? S.metres : 0))) : c === 'titre' ? v.trim() || S.titre : v; if (['fog', 'ambiance', 'explorer'].includes(c) && S.active) explorerTous(S); return change(); }
    if (o === 'P') { const p = pions(S).find(x => x.id === sel.id); if (c === 'lum') { const L = LUMS[n(v)], l = L?.[2] ? [L[1], L[2]] : null; if (!mj()) { demander(p, { lum: l }); return change(); } p.lum = l; explorerTous(S); } else if (c === 'etat') { if (v) p.etats = (p.etats || []).includes(v) ? p.etats.filter(e => e !== v) : [...(p.etats || []), v]; } else if (c === 'cache') p.couche = v ? 'mj' : 'table'; else if (c === 't') { p.t = n(v); [p.x, p.y] = caler(S, p.x, p.y, p.t); } else p[c] = c === 'nuit' ? Math.max(0, n(v)) : v; p.q = suivant(p); explorer(S, p); return change(); }
    if (o === 'L') { garderScene(S, 'lums'); const l = S.lums.find(x => x.id === sel.lum); l[c] = c === 'on' || c === 'c' ? v : Math.max(0, n(v)); if (S.active) explorerTous(S); return change(); }
    if (o === 'W') { garderScene(S, 'murs'); const w = S.murs.find(x => x.id === sel.mur); w[c] = v; w.q = n(w.q) + 1; if (S.active && c !== 'v') explorerTous(S); return change(); }
  }
  function commande(v) {
    const [c, x] = v.split('|'), S = scene();
    if (c === 'mode') { if (panneau === 'zone') panneau = ''; mode = x; outil = OUTILS[x][0][0]; chaine = null; sel = null; if (panneau === 'neuve') panneau = ''; if (parQui) parQui = ''; } else if (c === 'outil') { outil = x; if (x === 'zone' && zones(S).length) { panneau = 'zone'; sel = null; } else if (panneau === 'zone') panneau = ''; chaine = null; if (x.startsWith('m-') || x === 'l-pose') sel = null; } else if (c === 'sens') sens = n(x); else if (c === 'zoom') return zoom(x); else if (c === 'annuler') return annuler(); else if (c === 'fini') return finir();
    else if (c === 'forme') forme = x; else if (c === 'frapper') return frapper(zones(S).find(z => z.id === x)); else if (c === 'otezone') { D.etat.tableau = D.etat.tableau.filter(z => z.id !== x); if (!zones(S).length) panneau = ''; return change(); }
    else if (c === 'dupliquer') { const s = { ...D.copie(S), id: D.id(), titre: S.titre + ' (copie)', active: false }; if (S.image[0] === '@') { const f = D.id(); D.etat.fonds[f] = { id: f, src: adresse(S) }; s.image = '@' + f; } s.murs = s.murs.map(w => ({ ...w, id: D.id() })); D.etat.scenes[s.id] = s; choix = s.id; pile = []; liens.dire('Scène copiée, sans les pions'); return change(); }
    else if (c === 'fermer') { panneau = ''; sel = null; } else if (c === 'reglages') { panneau = panneau === 'reglages' ? '' : 'reglages'; sel = null; }
    else if (c === 'voile') { garderScene(S, 'voile'); S.voile = x === '0' ? '' : x + (V.N * V.haut(S)).toString(36) + '.'; return change(); }
    else if (c === 'depuis') { const y = D.etat.notes.find(z => z.id === x); creer(y.titre, y.image, y.id); panneau = 'reglages'; }
    else if (c === 'image') return liens.fichier((u, nom) => { const f = D.id(); D.etat.fonds[f] = { id: f, src: u }; const s = creer(nom || 'Nouvelle scène', '@' + f); if (!D.garder()) { delete D.etat.scenes[s.id]; delete D.etat.fonds[f]; choix = ''; return liens.dire('Mémoire de l’appareil pleine : image non ajoutée.'); } panneau = 'reglages'; change(); });
    else if (c === 'ouvrir') { if (!S.h) return liens.dire('La carte charge encore.'); const a = !S.active; scenes().forEach(s => { if (s.active) s.active = false; }); S.active = a; if (a) explorerTous(S); liens.dire(a ? 'Les joueurs voient la scène' : 'Scène fermée aux joueurs'); return change(); }
    else if (c === 'oublier') { const J = jeuDe(S); J.vu = {}; S.gen = n(S.gen) + 1; if (S.active) explorerTous(S); liens.dire('Exploration oubliée'); return change(); }
    else if (c === 'supprimer') return liens.confirmer('Supprimer cette scène ?', `${S.titre} disparaît avec ses murs, ses lumières et ses pions. Les fiches et la note de la carte restent.`, () => { if (S.image[0] === '@') delete D.etat.fonds[S.image.slice(1)]; delete D.etat.scenes[S.id]; delete D.etat.jeux[S.id]; choix = ''; vue = null; panneau = ''; sel = null; pile = []; change(); });
    else if (c === 'retirer') { retirer(sel.id); return change(); } else if (c === 'otelum') { garderScene(S, 'lums'); S.lums = S.lums.filter(l => l.id !== sel.lum); sel = null; return change(); } else if (c === 'otemur') { garderScene(S, 'murs'); S.murs = S.murs.filter(w => w.id !== sel.mur); sel = null; return change(); }
    else if (c === 'fiche') { const p = pions(S).find(y => y.id === sel.id); return liens.fiche(p); }
    rafraichir();
  }
  function monter(b, l) {
    liens = l; if (boite === b) return rafraichir(); boite = b; doigts.clear(); g = pince = chaine = null; vue = null; dernierPan = ''; cleOmbre = '';
    b.innerHTML = `${mj() ? '<div class="j-tete"></div>' : '<div class="j-tete" hidden></div>'}<div class="j-scene"><canvas class="j-toile" tabindex="0" role="application" aria-label="Carte de jeu. Touche un pion puis utilise les flèches pour le déplacer."></canvas><p class="j-vide" hidden></p><div class="zooms">${bt('zoom|+', '+', 'mini', 'aria-label="Agrandir"')}${bt('zoom|-', '−', 'mini', 'aria-label="Réduire"')}${bt('zoom|0', '⤢', 'mini', 'aria-label="Voir toute la carte"')}</div><aside class="j-panneau" hidden></aside></div><div class="j-outils"></div>`;
    toile = b.querySelector('.j-toile'); ctx = toile.getContext('2d'); if (!mj()) { mode = 'jouer'; if (!OUTILS.jouer.some(o => o[0] === outil)) outil = 'main'; }
    toile.addEventListener('pointerdown', bas); toile.addEventListener('pointermove', va); toile.addEventListener('pointerup', haut); toile.addEventListener('pointercancel', haut); toile.addEventListener('pointerleave', () => { survol = null; peindre(); }); toile.addEventListener('contextmenu', e => e.preventDefault()); toile.addEventListener('keydown', touche); toile.addEventListener('dblclick', () => { if (chaine) return finir(); const p = mj() && outil === 'main' && sel?.id && pions(scene()).find(x => x.id === sel.id); if (p && (p.perso || p.note)) liens.fiche(p); });
    toile.addEventListener('wheel', e => { e.preventDefault(); if (!vue) return; const t = taille(); autour(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0025)), e.clientX - t.left, e.clientY - t.top); }, { passive: false }); b.addEventListener('change', saisie); b.addEventListener('input', e => { if (e.target.dataset.j === 'pinceau') saisie(e); });
    new ResizeObserver((_, o) => { if (boite !== b || !b.isConnected) return o.disconnect(); const r = taille(), v = b.taille; b.taille = r; if (vue && v?.width && r.width) { vue.x += (r.width - v.width) / 2; vue.y += (r.height - v.height) / 2; cadrer(); } else peindre(); }).observe(toile); rafraichir();
  }
  return { demandes: ['pion', 'porte', 'signal', 'zone', 'coup', 'fin'], viser, frappe, cibles, gene, possible, lanceur, ecart: q => { const S = scene(), a = lanceur(S); return a ? ecartEntre(S, a, q) : 0; }, get visee() { return visee; }, set liens(v) { liens = v; }, ligneConnue: id => { const S = active(), p = S && jeuDe(S).pions.find(x => x.ligne === id && x.nomVu); return p ? p.nom : ''; },
    // Ce qui est sous la souris, pour le menu du clic droit ; et de quoi abandonner un geste quand un appui long ouvre ce menu.
    sousSouris: (x, y) => { const S = scene(); if (!S || !vue) return null; const q = point({ clientX: x, clientY: y }); return { pion: sous(S, q), porte: murSous(S, q, w => 'ps'.includes(w.k) && (mj() || w.id)) }; }, lacher() { g = pince = null; doigts.clear(); peindre(); }, porte, retirer(id) { retirer(id); change(); }, regler(id, f) { const S = scene(), p = jeuDe(S).pions.find(x => x.id === id); if (p) { f(p); p.q = suivant(p); change(); } }, voirMoi() { vue = null; peindre(); }, zoom, scenes, active, scene, pions, touches: z => touches(scene(), z), publique, relever, creer, ajouter, monter, rafraichir, commande, bouger, nuitDe, explorerTous, get occupe() { return !!g; }, get sel() { return sel; }, set choix(v) { choix = v; vue = null; sel = null; pile = []; }, set sel(v) { sel = v; } };
})();
