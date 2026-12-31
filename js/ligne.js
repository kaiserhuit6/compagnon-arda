/* Table en ligne : relie les appareils par Supabase (la base est décrite dans base.sql).
   L'appareil garde toujours sa propre copie. Ce fichier envoie ce qui a changé et reçoit le reste. */
const Ligne = (() => {
  const D = Donnees, BASE = 'https://ihknwmcoptddqfitiwyu.supabase.co', CLE = 'sb_publishable_TTppzumKTc9_DXpf8SXlSQ_74vhV_AQ';
  const RANGE = D.cle + '.ligne', vierge = () => ({ code: '', essai: '', role: '', nom: '', moi: '', depuis: 0, fiches: {}, biblio: {}, table: {}, livres: null, notes: {}, montrees: {}, tableau: {}, rencontre: null, jeu: {}, scene: {} });
  /* Table de jeu. Secrets du MJ (genre « reglage ») : « scene:<id> », « jeu:<id> », « fond:<id> » (image ajoutée, jamais modifiée).
     Copies pour les joueurs (genre « biblio ») : « jeu:fond », « jeu:image », « jeu:pions », « jeu:vu », « jeu:tour » (qui joue), faites par Jeu.publique(). */
  const SECRETS = { scene: 'scenes', jeu: 'jeux', fond: 'fonds' }, secret = i => { const k = i.indexOf(':'), s = SECRETS[i.slice(0, k)]; return s && [s, i.slice(k + 1)]; };
  let miens = {}; // dernières copies publiques faites par cet appareil : deux appareils du MJ ne se corrigent pas sans fin
  let L = vierge(), etat = '', membres = [], occupe = false, encore = false, minuteur = 0, rappel = () => {}, pret = false, tableauPret = false, vif = false, ici = false;
  /* Présence du meneur (règle du MJ : pas de table sans lui). Son appareil date « jeu:la » chaque minute tant qu'une scène est ouverte ;
     15 minutes après la dernière date, un joueur n'a plus ni table ni tour de combat. */
  const ABSENT = 15 * 60000, meneurLa = () => { const t = D.etat.jeu?.la?.t; return !!t && Date.now() - t < ABSENT + 60000; };
  /* Une partie commence toujours table fermée (règle du MJ). Si aucun appareil du meneur n'a donné signe de vie depuis 15 minutes, la scène que la table croit encore ouverte
     est refermée avant tout envoi. Elle garde pions, brouillard et combat : le meneur la rouvre là où elle en était (etat.derniere). « vie » : dernier passage réussi de cet appareil. */
  function debutDePartie(info) {
    if (L.role !== 'mj') return; const a = Jeu.active(), vu = Math.max(L.vie || 0, L.vieAutre || 0);
    if (a && L.jeu['scene:' + a.id]?.d?.active && Date.now() - vu > ABSENT + 60000) { Object.values(D.etat.scenes).forEach(s => { if (s.active) s.active = false; }); info.change = info.refermee = true; }
    if (a) D.etat.derniere = a.id; L.vie = Date.now();
  }
  try { const s = JSON.parse(localStorage.getItem(RANGE) || '{}'); L = { ...vierge(), ...s }; if (s.code && !s.tableau) L.depuis = 0; /* lien d’avant les notes ou le tableau : tout relire une fois */ } catch (e) { /* lien à refaire */ }
  // Une version d'avant le partage des notes les rangeait dans la bibliothèque : on relit la table.
  if (D.etat.biblio.some(b => b.type === 'note')) { D.etat.biblio = D.etat.biblio.filter(b => b.type !== 'note'); Object.keys(L.biblio).forEach(i => { if (i.startsWith('note:')) delete L.biblio[i]; }); L.depuis = 0; }
  /* Deux onglets du même navigateur partagent la même mémoire. Au démarrage :
     1. des données laissées par un autre accès (joueur, puis meneur) sont mises de côté et la table est relue ;
     2. ce que la table connaît et qui manque ici est redemandé, jamais supprimé. */
  let arrete = false;
  if (L.code) {
    if (D.etat.acces && L.moi && D.etat.acces !== L.moi) { D.mettreDeCote(); L = { ...vierge(), code: L.code, essai: L.essai, role: L.role, nom: L.nom, moi: L.moi }; }
    const E = D.etat, la = l => new Set((l || []).map(x => x.id)); let trou = false;
    Object.keys(L.jeu).forEach(i => { const s = secret(i); if (!s || !E[s[0]][s[1]]) { delete L.jeu[i]; trou = true; } });
    if (L.role === 'joueur') Object.keys(L.scene).forEach(i => { if (!E.jeu[i]) { delete L.scene[i]; trou = true; } });
    [[L.fiches, la(E.persos)], [L.tableau, la(E.tableau)], ...(L.role === 'mj' ? [[L.biblio, la(E.biblio)], [L.notes, la(E.notes)]] : [])].forEach(([connus, ici]) => Object.keys(connus || {}).forEach(i => { if (!ici.has(i)) { delete connus[i]; trou = true; } }));
    if (trou) L.depuis = 0;
  }
  const garder = () => { if (arrete) return true; try { localStorage.setItem(RANGE, JSON.stringify(L)); return true; } catch (e) { return false; } };

  /* Comparer et fusionner. L'ordre des rubriques ne compte pas : la base ne le garde pas. */
  const canon = x => Array.isArray(x) ? '[' + x.map(y => canon(y === undefined ? null : y)).join() + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join() + '}' : JSON.stringify(x === undefined ? null : x);
  const egal = (a, b) => a === b || (a === undefined) === (b === undefined) && canon(a) === canon(b);
  const objet = x => x && typeof x === 'object' && !Array.isArray(x);
  const liste = x => Array.isArray(x) && x.every(y => objet(y) && y.id);
  // b : dernière version commune, l : cet appareil, r : la table. Ce que chacun a changé est gardé.
  function fusion(b, l, r, cle) {
    if (egal(l, r) || egal(r, b)) return l;
    if (egal(l, b)) return r;
    if (['pv', 'xp', 'qte'].includes(cle) && [b, l, r].every(Number.isFinite)) return Math.max(0, r + l - b); // -3 ici et +5 là : les deux comptent
    if (liste(l) && liste(r) && (!b || liste(b))) {
      const de = (t, id) => (t || []).find(x => x.id === id), ids = t => (t || []).map(x => x.id);
      const ordre = egal(ids(l), ids(b)) ? [...ids(r), ...ids(l)] : [...ids(l), ...ids(r)];
      return [...new Set(ordre)].filter(id => !de(b, id) || de(l, id) && de(r, id)).map(id => fusion(de(b, id), de(l, id), de(r, id)) ?? de(l, id) ?? de(r, id));
    }
    if (objet(l) && objet(r)) { const o = {}; new Set([...Object.keys(r), ...Object.keys(l)]).forEach(k => { const v = fusion(objet(b) ? b[k] : undefined, l[k], r[k], k); if (v !== undefined) o[k] = v; }); return o; }
    return l === undefined ? r : l;
  }
  const poser = (o, d) => { Object.keys(o).forEach(k => delete o[k]); return Object.assign(o, d); };
  const somme = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ b >>> 16) >>> 0).toString(36) + ((b ^ a >>> 13) >>> 0).toString(36); };
  let sommes = new WeakMap(); // la bibliothèque remplace ses éléments, elle ne les modifie pas sur place
  const marque = b => { let s = sommes.get(b); if (!s) sommes.set(b, s = somme(canon(b))); return s; };

  // Ce que les joueurs reçoivent d'une note montrée. Ni les notes du MJ, ni la fiche de combat. Toute rubrique ajoutée ici devient publique.
  const publique = x => ({ type: 'note', id: x.id, titre: x.titre || '', dossier: x.dossier || '', image: x.image || '', texte: x.texte || '', ...repereDe(x), ...planDe(x) });
  // Le repère d'un lieu ne part que si la note ET sa carte sont montrées. De même pour le lien vers son plan.
  const carteVue = i => !!i && D.etat.notes.some(c => c.id === i && c.visible), planDe = x => carteVue(x.plan) ? { plan: x.plan } : {};
  const repereDe = x => { const r = x.repere; return r && carteVue(r.carte) ? { repere: { carte: r.carte, x: r.x, y: r.y, genre: r.genre || 'lieu' } } : {}; };

  /* Échanges */
  async function demander(nom, corps) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
    try {
      const r = await fetch(`${BASE}/rest/v1/rpc/${nom}`, { method: 'POST', signal: stop.signal, headers: { apikey: CLE, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw Object.assign(new Error(d?.message || 'reseau'), { code: d?.code || r.status });
      return d;
    } finally { clearTimeout(t); }
  }
  // Applique une ligne reçue. Renvoie vrai si l'écran doit changer.
  function recevoir(x, neufs) {
    const E = D.etat, f = L.fiches;
    if (x.g === 'fiche') {
      const c = E.compagnons.length; E.compagnons = E.compagnons.filter(y => y.id !== x.i);
      const p = E.persos.find(y => y.id === x.i), b = f[x.i], change = c !== E.compagnons.length;
      if (b && x.v <= b.v) return change;
      if (x.s) { delete f[x.i]; E.persos = E.persos.filter(y => y.id !== x.i); return !!p; }
      const d = { ...D.nouveauPerso(), ...x.d };
      f[x.i] = { v: x.v, d: x.d };
      if (!p) { if (!b) E.persos.push(D.copie(d)); return !b; } // supprimée ici, pas encore envoyée : elle ne revient pas
      const avant = new Map(p.sac.map(o => [o.id, Number(o.qte) || 0])), t = D.copie(fusion(b?.d, D.copie(p), d));
      if (egal(t, p)) return change;
      if (b) t.sac.forEach(o => { if (o.nouveau && (Number(o.qte) || 0) > (avant.get(o.id) || 0)) neufs.push({ perso: t.nom, nom: o.nom }); });
      poser(p, t); return true;
    }
    if (x.g === 'compagnon') {
      if (f[x.i]) { delete f[x.i]; E.persos = E.persos.filter(y => y.id !== x.i); }
      const k = E.compagnons.findIndex(y => y.id === x.i);
      if (x.s) { if (k < 0) return false; E.compagnons.splice(k, 1); } else if (k < 0) E.compagnons.push(x.d); else E.compagnons[k] = x.d;
      return true;
    }
    if (x.g === 'biblio' && x.i.startsWith('note:')) { // copie publique d'une note montrée
      const id = x.i.slice(5), m = x.s ? undefined : somme(canon(x.d)), k = E.notes.findIndex(y => y.id === id);
      if (L.montrees[id] === m) return false;
      const neuve = !L.montrees[id]; if (x.s) delete L.montrees[id]; else L.montrees[id] = m;
      if (L.role === 'mj') return false; // le MJ a déjà l'original
      if (x.s) { if (k >= 0) E.notes.splice(k, 1); return k >= 0; }
      if (k < 0) E.notes.push(x.d); else E.notes[k] = x.d;
      if (neuve) neufs.push({ note: x.d.titre, lieu: !!x.d.repere || x.d.dossier === 'Cartes' }); return true;
    }
    if (x.g === 'biblio' && x.i.startsWith('jeu:')) { // la scène ouverte, telle que les joueurs la voient
      const k = x.i.slice(4), m = x.s ? undefined : somme(canon(x.d)); if (L.scene[k] === m) return false;
      if (k === 'fond' && !x.s && !L.scene[k] && L.role !== 'mj') neufs.push({ scene: true });
      if (k === 'la' && !x.s) L.vieAutre = Math.max(L.vieAutre || 0, Number(x.d.t) || 0);
      if (x.s) delete L.scene[k]; else L.scene[k] = m; if (L.role === 'mj') return false;
      if (x.s) delete E.jeu[k]; else E.jeu[k] = x.d; return k !== 'la';
    }
    if (x.g === 'biblio') {
      const k = E.biblio.findIndex(y => y.id === x.i);
      if (x.s) { delete L.biblio[x.i]; if (k >= 0) E.biblio.splice(k, 1); return k >= 0; }
      if (L.biblio[x.i] === marque(x.d)) return false;
      L.biblio[x.i] = marque(x.d); if (k < 0) E.biblio.push(x.d); else E.biblio[k] = x.d; return true;
    }
    if (x.g === 'table') {
      const la = E.table.some(y => y.id === x.i);
      if (x.s) { delete L.table[x.i]; E.table = E.table.filter(y => y.id !== x.i); return la; }
      if (L.table[x.i]) return false;
      L.table[x.i] = 1; if (la) return false;
      E.table.push(x.d); E.table.sort((a, b) => (Number(new Date(b.quand)) || 0) - (Number(new Date(a.quand)) || 0)); E.table.length = Math.min(50, E.table.length); return true;
    }
    if (x.g === 'tableau') { // tableau partagé : la dernière version envoyée gagne, élément par élément
      const k = E.tableau.findIndex(y => y.id === x.i), avant = L.tableau[x.i], m = x.s ? undefined : marque(x.d);
      if (avant === m) return false;
      const ici = k >= 0 ? marque(E.tableau[k]) : undefined, attend = ici !== avant; if (x.s) delete L.tableau[x.i]; else L.tableau[x.i] = m;
      if (attend || ici === m) return false; // changé ici, pas encore envoyé
      if (x.s) E.tableau.splice(k, 1); else if (k < 0) E.tableau.push(x.d); else E.tableau[k] = x.d;
      return true;
    }
    if (x.g === 'repos') {
      const a = !!E.repos[x.i], attend = a !== !!L.repos?.[x.i]; L.repos = { ...(L.repos || {}), [x.i]: !x.s };
      if (attend || a === !x.s) return false; // changé ici depuis, pas encore envoyé : on garde le choix d'ici
      if (x.s) delete E.repos[x.i]; else E.repos[x.i] = true; return true;
    }
    if (x.g === 'reglage' && x.i === 'livres') { L.livres = { v: x.v, d: x.d }; E.livres = [...new Set([...(E.livres || []), ...(x.d.l || [])])]; }
    if (x.g === 'reglage' && x.i === 'rencontre') { // compteur de rencontre : seulement entre les appareils du MJ
      if (L.rencontre && x.v <= L.rencontre.v) return false;
      const t = D.copie(fusion(L.rencontre?.d, E.rencontre || undefined, x.d)); L.rencontre = { v: x.v, d: x.d };
      if (egal(t, E.rencontre)) return false; E.rencontre = t; return true;
    }
    if (x.g === 'reglage' && secret(x.i)) {
      const [s, id] = secret(x.i), b = L.jeu[x.i], ici = E[s][id]; if (b && x.v <= b.v) return false;
      if (x.s) { delete L.jeu[x.i]; delete E[s][id]; return !!ici; }
      L.jeu[x.i] = s === 'fonds' ? { v: x.v } : { v: x.v, d: x.d };
      if (!ici) { if (!b) E[s][id] = D.copie(x.d); return !b; }
      if (s === 'fonds') return false; const t = D.copie(fusion(b?.d, ici, x.d)); if (egal(t, ici)) return false; E[s][id] = t; return true;
    }
    // Notes de campagne : genre « reglage », le seul que la base n'envoie jamais à un joueur.
    if (x.g === 'reglage' && x.i.startsWith('note:')) {
      const id = x.i.slice(5), k = E.notes.findIndex(y => y.id === id), b = L.notes[id];
      if (b && x.v <= b.v) return false;
      if (x.s) { delete L.notes[id]; if (k >= 0) E.notes.splice(k, 1); return k >= 0; }
      L.notes[id] = { v: x.v, d: x.d };
      if (k < 0) { if (!b) E.notes.push(D.copie(x.d)); return !b; }
      const t = D.copie(fusion(b?.d, E.notes[k], x.d)); if (egal(t, E.notes[k])) return false;
      E.notes[k] = t; return true;
    }
    return false;
  }
  function aEnvoyer() {
    const E = D.etat, l = [], f = L.fiches, ici = new Set(E.persos.map(p => p.id));
    E.persos.forEach(p => { if (!f[p.id] || !egal(p, { ...D.nouveauPerso(), ...f[p.id].d, })) l.push({ g: 'fiche', i: p.id, v: f[p.id]?.v || 0, d: p }); });
    Object.keys(f).filter(i => !ici.has(i)).forEach(i => l.push({ g: 'fiche', i, v: f[i].v, s: true }));
    const t = new Set(E.table.map(a => a.id)); E.table.filter(a => !L.table[a.id]).forEach(a => l.push({ g: 'table', i: a.id, d: a }));
    // Une annonce sortie de la liste des 50 n'est pas une annonce effacée.
    if (E.table.length < 50) Object.keys(L.table).filter(i => !t.has(i)).forEach(i => l.push({ g: 'table', i, s: true }));
    new Set([...Object.keys(E.repos), ...Object.keys(L.repos || {})]).forEach(i => { if (!!E.repos[i] !== !!L.repos?.[i]) l.push({ g: 'repos', i, ...(E.repos[i] ? { d: { pret: true } } : { s: true }) }); });
    if (tableauPret) {
      const la = new Set(); E.tableau.forEach(x => { la.add(x.id); if (L.tableau[x.id] !== marque(x)) l.push({ g: 'tableau', i: x.id, d: x }); });
      Object.keys(L.tableau).filter(i => !la.has(i)).forEach(i => l.push({ g: 'tableau', i, s: true }));
    }
    if (L.role === 'mj') {
      const b = new Set(); E.biblio.forEach(x => { b.add(x.id); if (L.biblio[x.id] !== marque(x)) l.push({ g: 'biblio', i: x.id, d: x }); });
      Object.keys(L.biblio).filter(i => !b.has(i)).forEach(i => l.push({ g: 'biblio', i, s: true }));
      const notes = new Set(); E.notes.forEach(x => { notes.add(x.id); if (!egal(x, L.notes[x.id]?.d)) l.push({ g: 'reglage', i: 'note:' + x.id, v: L.notes[x.id]?.v || 0, d: x }); });
      Object.keys(L.notes).filter(i => !notes.has(i)).forEach(i => l.push({ g: 'reglage', i: 'note:' + i, v: L.notes[i].v, s: true }));
      const vues = new Set(); E.notes.filter(x => x.visible).forEach(x => { const d = publique(x); vues.add(x.id); if (L.montrees[x.id] !== somme(canon(d))) l.push({ g: 'biblio', i: 'note:' + x.id, d }); });
      Object.keys(L.montrees).filter(i => !vues.has(i)).forEach(i => l.push({ g: 'biblio', i: 'note:' + i, s: true }));
      if (E.rencontre && !egal(E.rencontre, L.rencontre?.d)) l.push({ g: 'reglage', i: 'rencontre', v: L.rencontre?.v || 0, d: E.rencontre });
      Object.entries(SECRETS).forEach(([g, s]) => Object.entries(E[s]).forEach(([id, x]) => { const i = g + ':' + id, c = L.jeu[i]; if (s === 'fonds' ? !c : !egal(x, c?.d)) l.push({ g: 'reglage', i, v: c?.v || 0, d: x }); }));
      Object.keys(L.jeu).forEach(i => { const [s, id] = secret(i); if (!E[s][id]) l.push({ g: 'reglage', i, v: L.jeu[i].v, s: true }); });
      const P = Jeu.publique(), T = Tour.la(); P.tour = Tour.publique(T && !T.qui ? Jeu.ligneConnue(T.cle.split('|')[2]) : ''); P.la = Jeu.active() ? { type: 'jeu', t: Math.floor(Date.now() / 60000) * 60000 } : undefined; ['fond', 'image', 'pions', 'vu', 'tour', 'la'].forEach(k => { const m = P[k] ? somme(canon(P[k])) : undefined; if (m === L.scene[k] || m && m === miens[k]) return; l.push({ g: 'biblio', i: 'jeu:' + k, ...(m ? { d: P[k] } : { s: true }) }); });
      if (!egal([...(E.livres || [])].sort(), [...(L.livres?.d.l || [])].sort())) l.push({ g: 'reglage', i: 'livres', v: L.livres?.v || 0, d: { l: E.livres || [] } });
    }
    return l;
  }
  async function lire(info) {
    for (let suite = true; suite;) {
      const r = await demander('arda_lire', { code: L.code, depuis: L.depuis });
      L.role = r.role; L.nom = r.nom; L.moi = r.moi; if (D.etat.acces !== r.moi) { D.etat.acces = r.moi; D.garder(true); } if (tableauPret !== !!r.tableau) { tableauPret = !!r.tableau; info.change = true; }
      r.lignes.forEach(x => { if (recevoir(x, info.neufs)) info.change = true; });
      if (r.membres) membres = r.membres;
      L.depuis = r.fin; suite = r.suite;
      if (r.lignes.length) info.recu = true;
    }
  }
  async function envoyer(info) {
    for (let tour = 0; tour < 5; tour++) {
      const l = aEnvoyer(); if (!l.length) return;
      let conflit = false;
      for (let i = 0; i < l.length;) {
        const lot = []; for (let poids = 0; i < l.length && lot.length < 100 && (!lot.length || poids < 500000); i++) { l[i] = D.copie(l[i]); poids += JSON.stringify(l[i]).length; lot.push(l[i]); }
        const envois = new Map(lot.map(x => [x.g + x.i, x]));
        (await demander('arda_ecrire', { code: L.code, lignes: lot })).forEach(r => {
          const x = envois.get(r.g + r.i);
          if (r.refus) { if (r.g === 'tableau') { delete L.tableau[r.i]; D.etat.tableau = D.etat.tableau.filter(y => y.id !== r.i); } else if (r.g === 'table') L.table[r.i] = 1; else if (r.g === 'repos') L.repos = { ...(L.repos || {}), [r.i]: !!D.etat.repos[r.i] }; else if (r.g === 'fiche') { delete L.fiches[r.i]; D.etat.persos = D.etat.persos.filter(p => p.id !== r.i); L.depuis = 0; } info.change = true; return; }
          if (r.conflit) {
            conflit = true;
            if (x.s && !r.s) (r.g === 'reglage' ? (secret(r.i) ? L.jeu[r.i] : L.notes[r.i.slice(5)]) : L.fiches[r.i]).v = r.v; // supprimée ici : la suppression est renvoyée
            else if (r.g === 'reglage' && r.i === 'livres') { L.livres = { v: r.v, d: r.d }; D.etat.livres = [...new Set([...(D.etat.livres || []), ...(r.d.l || [])])]; }
            else if (recevoir(r, info.neufs)) info.change = true;
            return;
          }
          if (r.g === 'fiche') {
            if (r.s) { delete L.fiches[r.i]; return; }
            const p = D.etat.persos.find(y => y.id === r.i), d = r.d || x.d;
            L.fiches[r.i] = { v: r.v, d };
            if (r.d && p) { const t = D.copie(fusion(x.d, D.copie(p), { ...D.nouveauPerso(), ...r.d })); if (!egal(t, p)) { poser(p, t); info.change = info.corrige = true; } } // la table a refusé une partie
          } else if (r.g === 'biblio' && r.i.startsWith('note:')) { if (r.s) delete L.montrees[r.i.slice(5)]; else L.montrees[r.i.slice(5)] = somme(canon(x.d)); }
          else if (r.g === 'biblio' && r.i.startsWith('jeu:')) { const k = r.i.slice(4); if (r.s) { delete L.scene[k]; delete miens[k]; } else L.scene[k] = miens[k] = somme(canon(x.d)); }
          else if (r.g === 'biblio') { if (r.s) delete L.biblio[r.i]; else L.biblio[r.i] = somme(canon(r.d || x.d)); }
          else if (r.g === 'tableau') { if (r.s) delete L.tableau[r.i]; else L.tableau[r.i] = somme(canon(x.d)); }
          else if (r.g === 'table') { if (r.s) delete L.table[r.i]; else L.table[r.i] = 1; }
          else if (r.g === 'repos') L.repos = { ...(L.repos || {}), [r.i]: !r.s };
          else if (r.g === 'reglage' && r.i === 'livres') L.livres = { v: r.v, d: x.d };
          else if (r.g === 'reglage' && r.i === 'rencontre') L.rencontre = { v: r.v, d: x.d };
          else if (r.g === 'reglage' && secret(r.i)) { if (r.s) delete L.jeu[r.i]; else L.jeu[r.i] = r.i.startsWith('fond:') ? { v: r.v } : { v: r.v, d: r.d || x.d }; }
          else if (r.g === 'reglage') { if (r.s) delete L.notes[r.i.slice(5)]; else L.notes[r.i.slice(5)] = { v: r.v, d: r.d || x.d }; }
        });
      }
      if (!conflit) return;
    }
  }
  async function synchro() {
    if (!L.code || arrete) return;
    if (occupe) { encore = true; return; }
    occupe = true; clearTimeout(minuteur); const avant = etat, code = L.code, info = { neufs: [], change: false };
    try {
      await lire(info);
      if (L.code !== code) return;
      debutDePartie(info);
      if (!pret) { pret = true; info.premier = true; rappel(info); } // la bibliothèque livrée se complète après la première lecture
      await envoyer(info); etat = 'ok';
      if (info.change || info.recu) D.garder(true); garder();
    } catch (e) { etat = e.message === 'code_refuse' ? 'refuse' : 'attente'; if (info.change) D.garder(true); garder(); info.erreur = e; }
    finally {
      if (L.role === 'joueur' && ici !== meneurLa()) { ici = !ici; info.change = true; if (ici && D.etat.jeu.fond) info.neufs.push({ scene: true }); }
      occupe = false; info.etat = avant !== etat; info.premier = false; rappel(info);
      if (arrete) return; if (encore) { encore = false; synchro(); } else if (L.code && etat !== 'refuse') minuteur = setTimeout(synchro, document.hidden && !(vif && L.role === 'mj') ? 20000 : etat === 'ok' ? (vif ? 1000 : 2500) : 6000);
    }
  }
  let bientot = 0; const pousser = () => { if (L.code && pret) { clearTimeout(bientot); bientot = setTimeout(synchro, 250); } };
  // Attend qu'il ne reste rien à envoyer. Faux si la table ne répond pas.
  async function vider() { for (let k = 0; k < 40; k++) { if (!occupe && !aEnvoyer().length) return etat === 'ok'; if (!occupe) await synchro(); else await new Promise(r => setTimeout(r, 150)); if (etat !== 'ok') return false; } return false; }

  const hasard = () => [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
  // Côté MJ, sur le Mac : le script à coller dans Supabase. Il ne contient que l'empreinte du code.
  async function script() {
    if (!crypto.subtle) throw new Error('mac');
    if (!L.essai) { L.essai = hasard(); if (!garder()) throw new Error('memoire'); }
    const e = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(L.essai)))].map(x => x.toString(16).padStart(2, '0')).join('');
    const r = await fetch('base.sql', { cache: 'no-store' }); if (!r.ok) throw new Error('mac');
    return (await r.text()).replace('__EMPREINTE__', e);
  }
  // Vérifie un code avant de s'en servir. « garderIci » : les données de cet appareil partent vers une table encore vide.
  async function rejoindre(code, garderIci) {
    const r = await demander('arda_lire', { code, depuis: 0 }), vide = r.role === 'mj' && !r.lignes.length;
    if (!(vide && garderIci)) { if (!D.mettreDeCote()) throw new Error('memoire'); }
    L = { ...vierge(), code, role: r.role, nom: r.nom }; pret = false; etat = ''; miens = {}; sommes = new WeakMap(); garder(); D.garder(true); await synchro(); return r.role;
  }
  // Adresse à donner aux joueurs. « localhost » n'existe que sur ce Mac : le petit serveur donne l'adresse du Wi-Fi.
  const PUBLIQUE = 'https://kaiserhuit6.github.io/compagnon-arda/';
  async function adresse(code) {
    let a = PUBLIQUE || location.href.split('#')[0].split('?')[0];
    if (!PUBLIQUE && ['localhost', '127.0.0.1'].includes(location.hostname)) try { const r = await fetch('adresse', { cache: 'no-store' }); if (r.ok) a = (await r.text()).trim(); } catch (e) { /* adresse du Mac */ }
    return a + '#/rejoindre/' + code;
  }
  function quitter() { clearTimeout(minuteur); L = vierge(); etat = ''; membres = []; pret = false; garder(); }
  const appel = nom => async corps => { const r = await demander(nom, { code: L.code, ...corps }); await synchro(); return r; };
  const donner = async (de, vers, objet, nb) => { if (!await vider()) throw new Error('attente'); return appel('arda_donner')({ de, vers, objet, nb }); };
  function demarrer(f) {
    // Un seul onglet actif par navigateur : le dernier ouvert prend la main, l'autre s'arrête net.
    navigator.locks?.request(D.cle, { steal: true }, () => new Promise(() => {})).catch(() => { arrete = true; D.figer(); clearTimeout(minuteur); f({ arret: true, neufs: [] }); });
    rappel = f; D.apres = pousser; synchro();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) synchro(); }); addEventListener('online', synchro);
  }
  return { get meneurLa() { return meneurLa(); }, get tableauPret() { return !L.code || tableauPret; }, set vif(v) { vif = v; }, get relie() { return !!L.code; }, get joueur() { return !!L.code && L.role === 'joueur'; }, get mj() { return !!L.code && L.role === 'mj'; }, get etat() { return etat; }, get membres() { return membres; }, get essai() { return L.essai; },
    demarrer, synchro, vider, script, rejoindre, quitter, donner, inviter: appel('arda_inviter'), couper: appel('arda_couper'), coder: appel('arda_code'), lier: appel('arda_lier'), adresse, get publique() { return !!PUBLIQUE; }, fusion };
})();
