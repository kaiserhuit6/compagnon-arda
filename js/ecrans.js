/* Page d'arrivée, écran du meneur et tiroir « Ce que je connais ». Les gestes (data-a) sont dans app.js, qui prête ses outils. */
const Ecrans = o => {
  const { D, R, h, n, S, ui, btn, image, claire, texteNote, titreClasses, etatsDe, nivSort, combat, route, resume, dossiers } = o;
  const comparer = new Intl.Collator('fr', { numeric: true }).compare, large = () => innerWidth > 1080;
  const illus = (src, cls) => src ? `<img class="${cls}" data-scelle="${h(src)}" ${claire(src) ? `src="${h(claire(src))}"` : 'hidden'} alt="">` : '';

  /* ---------- Arrivée ---------- */
  function entree() {
    const moi = Ligne.mj ? 'mj' : Ligne.joueur ? 'joueur' : '', m = ui.entreeM, refuse = Ligne.etat === 'refuse', v = ui.entree || (refuse || moi === 'joueur' && D.etat.persos.length !== 1 ? moi : ''), relie = v === moi && !refuse;
    const code = v && !relie ? `<form class="q-code" id="entrer"><label for="code">${v === 'mj' ? 'Code du meneur' : 'Ton code'}</label><input id="code" value="${h(ui.code)}" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn v" ${m.attente ? 'disabled' : ''}>${m.attente ? 'Un instant…' : 'Entrer'}</button>${m.erreur || refuse ? `<p class="baisse" role="alert">${h(m.erreur || 'Ton accès ne marche plus. Demande un nouveau code au MJ.')}</p>` : ''}</form>` : '';
    const qui = v === 'joueur' && relie ? `<div class="q-code">${D.etat.persos.length ? `<p>Avec qui joues-tu ?</p><div class="q-persos">${D.etat.persos.map(p => `<button data-a="ouvrir" data-v="${p.id}">${image(p.portrait, p.nom)}${h(p.nom || 'Sans nom')}</button>`).join('')}</div>` : '<p>Aucun personnage ne t’est encore relié.</p>' + btn('nouveau', 'Créer mon personnage', 'v')}</div>` : '';
    return `<main class="q-accueil"><div class="q-feuille"><h1>Compagnon</h1><p class="q-sous">Légendes d’Arda · ${VERSION}</p><div class="q-choix">${[['joueur', 'Joueur', 'Ma fiche'], ['mj', 'Meneur', 'L’écran du MJ']].map(([k, t, s]) => `<button data-a="entree" data-v="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}">${t}<small>${s}</small></button>`).join('')}</div>${code}${qui}
      <div class="q-autres"><button data-a="reglages">${moi ? 'Réglages et sauvegarde' : 'Continuer sans code'}</button></div></div></main>`;
  }

  /* ---------- Meneur ---------- */
  const groupe = () => `<aside class="q-groupe ${ui.pan === 'groupe' ? 'vu' : ''}" data-defile="groupe"><h2>Le groupe</h2>${D.etat.persos.map(p => {
    const c = R.calculer(p), max = c.pvMax.total, nom = h(p.nom || 'Sans nom'), t = n(p.pvTemp), etats = [D.etat.repos[p.id] && 'Prêt à dormir', n(p.pv) < 1 && 'À terre', n(p.fatigue) && 'Fatigue ' + n(p.fatigue), ...etatsDe(p).map(e => e.nom)].filter(Boolean);
    return `<section class="q-perso">${image(p.portrait, p.nom)}<button class="nom" data-a="regarde" data-v="p-${p.id}">${nom}</button><div class="q-pv"><button data-a="pvmj" data-v="${p.id}|-1" aria-label="Enlever 1 PV : ${nom}">−</button><button class="q-nb" data-a="pvde" data-v="${p.id}" aria-label="PV de ${nom} : ${n(p.pv)} sur ${max}. Saisir un montant"><b>${n(p.pv)}</b> / ${max}${t ? ` +${t}` : ''}</button><button data-a="pvmj" data-v="${p.id}|1" aria-label="Ajouter 1 PV : ${nom}">+</button></div><div class="q-jauge"><i style="width:${max ? Math.min(100, n(p.pv) / max * 100) : 0}%"></i></div><div class="q-faits"><span>CA <b>${c.ca.total}</b></span><span>Perception <b>${c.passive.total}</b></span><span>Init. <b>${S(c.init.total)}</b></span></div>${etats.length ? `<div class="q-faits">${h(etats.join(', '))}</div>` : ''}</section>`;
  }).join('') || '<p class="vide">Aucun personnage pour l’instant.</p>'}${D.etat.persos.length ? `<p style="margin-top:14px">${btn('reposlong', 'Repos long')}</p>` : ''}</aside>`;

  function ficheDe(l) {
    if (!l) return '<p class="vide">La fiche de celui qui joue s’ouvre ici.</p>';
    const p = Rencontre.perso(l), dedans = Rencontre.la().lignes.includes(l);
    const pied = dedans ? `<label class="champ" style="margin-top:12px"><span>Mémo</span><input data-ren="${l.id}|memo" value="${h(l.memo)}" placeholder="états, concentration…" autocomplete="off"></label><div class="rang">${btn('renote', 'Retirer de la rencontre', '', l.id)}</div>` : '';
    if (p) {
      const c = R.calculer(p), mes = (v, t) => `<div><b>${v}</b>${t}</div>`;
      return `<div class="q-haut">${image(p.portrait, p.nom)}<div><h3 class="t">${h(p.nom || 'Sans nom')}</h3><span class="doux">${h(titreClasses(p))}</span></div></div><div class="q-mes">${mes(n(p.pv), 'PV sur ' + c.pvMax.total)}${mes(c.ca.total, 'CA')}${mes(c.passive.total, 'Perception')}${mes(String(c.vitesse.total).replace('.', ',') + ' m', 'Vitesse')}</div><h3>Sauvegardes</h3><div class="q-mes">${R.CARACS.map(([k, t]) => mes(S(c.sauv[k].total), h(t).slice(0, 3) + '.')).join('')}</div>${etatsDe(p).length ? `<p>${h(etatsDe(p).map(e => e.nom).join(', '))}</p>` : ''}<div class="rang enroule">${btn('ouvrir', 'Ouvrir la fiche entière', '', p.id)}${btn('etats', 'États', '', p.id)}</div>${pied}`;
    }
    const x = D.etat.notes.find(y => y.id === l.note);
    return `<div class="q-haut">${x ? illus(x.image, 'q-ill') : ''}<div><h3 class="t">${h(l.nom)}</h3><span class="doux">${h(x?.famille || '')}</span></div></div>${x ? Bestiaire.fiche(x) : '<p class="vide">Sa fiche a été supprimée.</p>'}${pied}`;
  }
  function rencontre() {
    const E = Rencontre.la(), l = Rencontre.ordre().filter(x => !x.perso || Rencontre.perso(x)), nomDe = x => Rencontre.perso(x)?.nom || x.nom, joue = l.find(x => x.id === E.tour);
    const seul = D.etat.persos.find(p => 'p-' + p.id === ui.regarde), vu = l.find(x => x.id === ui.regarde) || (seul && { id: ui.regarde, perso: seul.id }) || joue;
    const manque = D.etat.persos.some(p => !E.lignes.some(x => x.perso === p.id)), aLancer = l.some(x => x.note && x.init === null);
    const ligne = x => {
      const p = Rencontre.perso(x), c = p && R.calculer(p), pv = p ? n(p.pv) : x.pv, max = p ? c.pvMax.total : x.pvMax, ca = p ? c.ca.total : x.ca, nom = h(nomDe(x)), ko = max !== null && n(pv) < 1;
      return `<div class="q-l ${x === joue ? 'tour' : ''} ${ko ? 'ko' : ''} ${x === vu ? 'vue' : ''}" ${x === joue ? 'aria-current="true"' : ''}>${x.init === null ? btn('reninit', 'Init.', '', x.id, `aria-label="Lancer l’initiative : ${nom}"`) : `<input inputmode="text" data-ren="${x.id}|init" value="${x.init}" aria-label="Initiative : ${nom}" autocomplete="off">`}
        <button class="n" data-a="regarde" data-v="${x.id}">${nom}<small>${h([ca ? 'CA ' + ca : '', ko ? (p ? 'À terre' : 'Hors de combat') : '', p ? etatsDe(p).map(e => e.nom).join(', ') : '', x.memo].filter(Boolean).join(' · '))}</small></button>
        <div class="q-pv"><button data-a="renpv" data-v="${x.id}|-1" aria-label="Enlever 1 PV : ${nom}">−</button><input inputmode="text" data-ren="${x.id}|pv" value="${pv ?? ''}" placeholder="PV" aria-label="PV de ${nom} : écrire le total, ou +5, -8" autocomplete="off">${max === null ? '' : `<span>/ ${max}</span>`}<button data-a="renpv" data-v="${x.id}|1" aria-label="Ajouter 1 PV : ${nom}">+</button></div></div>`;
    };
    return `<div class="q-tour"><div class="g"><span class="doux">${l.length ? 'Round ' + E.round : 'Rencontre'}</span><strong>${joue ? h(nomDe(joue)) : l.length ? 'Prêt' : 'Personne pour l’instant'}</strong></div>${l.length ? (joue ? btn('rentour', 'Précédent', '', '-1') : '') + btn('rentour', joue ? 'Suivant' : 'Commencer', 'v', '1') + (joue ? Rencontre.choixMult() : '') + btn('renfin', 'Terminer') : ''}</div>
      ${manque || aLancer ? `<div class="rang enroule" style="margin-bottom:10px">${manque ? btn('renpersos', 'Ajouter les personnages') : ''}${aLancer ? btn('renbetes', 'Initiative des créatures') : ''}</div>` : ''}
      <div class="q-combat"><div>${l.map(ligne).join('') || '<p class="vide">Ajoute des créatures depuis « Sous la main ». Les joueurs arrivent tout seuls quand ils lancent leur initiative.</p>'}</div><div class="q-fiche">${ficheDe(vu)}</div></div>`;
  }
  const CENTRES = [['rencontre', 'Rencontre'], ['table', 'Table'], ['carte', 'Carte'], ['atlas', 'Atlas']];
  const cartes = () => D.etat.notes.filter(x => x.dossier === 'Cartes' && x.image).sort((a, b) => comparer(a.titre, b.titre));
  // Un plan est une carte ouverte depuis un lieu (rubrique « plan » de la note du lieu). Sans lieu placé, il reste dans la liste du haut.
  const portail = (L, c) => D.etat.notes.find(x => x.plan === c.id && x.repere && x.repere.carte !== c.id && L.some(k => k.id === x.repere.carte));
  // Les plans qu'on n'a pas encore placés passent après les vraies cartes.
  const estPlan = c => D.etat.notes.some(x => x.plan === c.id), premiere = L => L.find(x => !estPlan(x)) || L.find(x => !portail(L, x)) || L[0];
  const choixCarte = (L, c) => { const p = portail(L, c); return p ? `<div class="q-puces"><button data-a="voirrepere" data-v="${h(p.id)}">‹ ${h(L.find(k => k.id === p.repere.carte).titre)}</button><button class="on" aria-current="true">${h(c.titre)}</button></div>` : rangCartes(L.filter(x => !portail(L, x)).sort((a, b) => estPlan(a) - estPlan(b)), c); };
  const rangCartes = (L, c) => `<div class="q-puces">${L.map(x => `<button data-a="atlascarte" data-v="${h(x.id)}" class="${x === c ? 'on' : ''}" aria-pressed="${x === c}">${h(x.titre)}</button>`).join('')}</div>`;
  const zooms = () => `<div class="zooms">${btn('atlaszoom', '+', 'mini', '+', 'aria-label="Agrandir"')}${btn('atlaszoom', '−', 'mini', '-', 'aria-label="Réduire"')}${btn('atlaszoom', '⤢', 'mini', '0', 'aria-label="Toute la carte"')}</div>`;
  /* Les cartes du meneur, avec tous ses repères. Montrer une note montre aussi son repère, si la carte est montrée. */
  function atlas() {
    const L = cartes(), c = L.find(x => x.id === ui.atlas) || premiere(L); if (!c) return '<p class="vide">Pas encore de carte. Une carte est une note du dossier « Cartes », avec une image.</p>';
    ui.atlas = c.id; const pose = D.etat.notes.filter(x => x.repere?.carte === c.id), vus = pose.filter(x => x.visible).length, place = D.etat.notes.find(x => x.id === ui.aplacer), libres = D.etat.notes.filter(x => !x.repere && (x.dossier === 'Lieux' || x.dossier === 'Quêtes' || /^PNJ/.test(x.dossier || '')));
    return `<div class="q-atlas ${place ? 'a-place' : ''}"><div class="a-outils">${choixCarte(L, c)}<span class="g"></span>${place ? '' : `<span class="doux">${c.visible ? `${vus} lieu${vus > 1 ? 'x' : ''} sur ${pose.length} chez les joueurs` : 'Cachée aux joueurs'}</span>${btn('montrernote', c.visible ? 'Cacher la carte' : 'Montrer la carte', '', c.id)}`}${place ? `<span>Touche la carte pour placer <b>${h(place.titre)}</b></span>${btn('pasplacer', 'Annuler')}` : `<select id="aplacer" aria-label="Placer une note sur la carte"><option value="">Placer sur la carte…</option>${dossiers().map(d => { const l = libres.filter(x => x.dossier === d).sort((a, b) => comparer(a.titre, b.titre)); return l.length ? `<optgroup label="${h(d)}">${l.map(x => `<option value="${h(x.id)}">${h(x.titre)}</option>`).join('')}</optgroup>` : ''; }).join('')}</select>`}</div>
      ${Atlas.html(c, claire(c.image), pose, ui.mainid, true)}${zooms()}</div>`;
  }
  const centre = () => `<main class="q-centre ${ui.centre !== 'rencontre' ? 'q-carte' : ''} ${ui.pan === 'centre' ? 'vu' : ''}" data-defile="centre-${ui.centre}">${ui.centre === 'atlas' ? atlas() : ui.centre === 'table' ? '<div id="jeu"></div>' : ui.centre !== 'carte' ? rencontre() : Ligne.tableauPret ? '<div id="tableau"></div>' : '<p class="vide">La carte n’est pas encore prête dans la base en ligne.</p>'}</main>`;

  /* ---------- Une seule recherche, chez le meneur comme chez le joueur ---------- */
  const deEtats = () => ETATS.map(e => ({ id: 'e-' + e.id, g: 'etat', nom: e.nom, sous: 'État', x: e, texte: e.texte }));
  const toutMJ = () => [...D.etat.notes.map(x => { const b = x.dossier === 'Bestiaire'; return { id: x.id, g: b ? 'bete' : 'note', nom: x.titre, sous: (b ? x.famille || 'Créature' : x.dossier || 'Note') + (x.visible ? ' · montrée' : ''), x }; }),
    ...D.etat.biblio.filter(b => b.type === 'sort' || b.type === 'objet').map(b => ({ id: b.id, g: b.type, nom: b.nom, aussi: b.aussi, sous: resume(b), x: b })), ...deEtats()];
  const connu = p => [...D.etat.notes.filter(x => Ligne.joueur || x.visible).map(x => ({ id: x.id, g: 'note', nom: x.titre, sous: x.dossier || 'Note', x })), ...p.sorts.map(s => ({ id: 's-' + s.id, g: 'sort', nom: s.nom, sous: nivSort(s.niveau), x: s })),
    ...p.sac.map(x => ({ id: 'o-' + x.id, g: 'objet', nom: x.nom, sous: n(x.qte) > 1 ? 'Quantité ' + n(x.qte) : '', x })), ...deEtats()];
  const GENRES = [['bete', 'Créatures'], ['note', 'Notes'], ['sort', 'Sorts'], ['objet', 'Objets'], ['etat', 'États']];
  const montrer = x => btn('montrernote', x.visible ? 'Cacher' : 'Montrer', '', x.id, `aria-label="${x.visible ? 'Cacher aux joueurs' : 'Montrer aux joueurs'} : ${h(x.titre)}"`);
  const paras = t => String(t || '').split('\n').filter(l => l.trim()).map(l => `<p>${h(l)}</p>`).join('');
  const faits = s => paras([['Incantation', s.incantation], ['Portée', s.portee], ['Composantes', s.composantes], ['Durée', s.duree], ['Dés', [s.degats, s.typeDegats].filter(Boolean).join(' ')]].filter(([, v]) => v).map(([t, v]) => `${t} : ${v}`).join('\n'));
  const lePlan = x => { const c = x.plan && D.etat.notes.find(k => k.id === x.plan && k.image); return c ? btn('ouvreplan', 'Ouvrir le plan', 'v', x.id) : ''; };
  const surCarte = x => x.repere ? D.etat.notes.some(c => c.id === x.repere.carte) : x.dossier === 'Cartes' && !!x.image;
  function detail(r, mj, p) {
    const x = r.x, tete = `${btn('mainouvre', '‹ Retour')}<h3 class="q-titre">${h(r.nom)}</h3><p class="doux">${h(r.sous)}</p>`;
    if (r.g === 'bete' || r.g === 'note') {
      const b = mj && combat(x), lisible = b && Bestiaire.lire(x).lisible, part = (t, v) => v ? `<h3>${t}</h3><div class="textenote">${texteNote(v)}</div>` : '';
      return `${tete}${mj ? `<div class="rang enroule">${lePlan(x)}${b ? btn('betemet', 'Ajouter à la rencontre', 'v', x.id) : ''}${montrer(x)}${btn('editnote', 'Modifier', '', x.id)}${x.repere ? btn('voirrepere', 'Voir sur la carte', '', x.id) + btn('repereote', 'Retirer de la carte', '', x.id) : ''}</div>` : `<div class="rang enroule">${lePlan(x)}${surCarte(x) && ui.vue !== 'atlas' ? btn('voirrepere', x.repere ? 'Voir sur la carte' : 'Ouvrir la carte', '', x.id) : ''}</div>`}<div class="q-texte">${illus(x.image, '')}${x.texte ? `<div class="textenote">${texteNote(x.texte)}</div>` : ''}</div>${lisible ? Bestiaire.fiche(x) : mj ? part('Fiche', x.fiche) : ''}${mj && !(lisible && !x.fiche) ? part('Notes du MJ', x.secret) : ''}`;
    }
    const corps = r.g === 'objet' && !mj ? `<div class="resume">${Bulle.html(p, x, true)}</div>` : r.g === 'etat' ? paras(r.texte) : (r.g === 'sort' ? faits(x) : '') + paras(x.description);
    return `${tete}${mj && r.g !== 'etat' ? `<div class="rang enroule">${btn('donner', 'Donner', 'v', x.id)}${btn('edit', 'Modifier', '', x.id)}</div>` : ''}<div class="q-texte">${corps || '<p class="vide">Pas de description.</p>'}${mj && x.noteMJ ? `<h3>Note secrète</h3>${paras(x.noteMJ)}` : ''}</div>`;
  }
  function panneau(L, mj, titre, plie, cls, p) {
    if (plie) return `<aside class="q-main ferme ${cls}"><button class="q-lang" data-a="mainplie" aria-expanded="false">${titre}</button></aside>`;
    const q = Import.plat(ui.q).trim(), genres = GENRES.filter(([g]) => mj || g !== 'bete'), genre = genres.some(([g]) => g === ui.genre) ? ui.genre : 'tout', ouvert = ui.mainid && L.find(r => r.id === ui.mainid);
    const ligne = r => `<div class="q-r"><button class="n" data-a="mainouvre" data-v="${h(r.id)}">${h(r.nom)}<small>${h(r.g === 'bete' && Bestiaire.lire(r.x).fp ? `Puissance ${Bestiaire.lire(r.x).fp} · ${r.sous}` : r.sous)}</small></button>${!mj ? '' : r.g === 'bete' ? btn('betemet', 'Ajouter', '', r.id, `aria-label="Ajouter à la rencontre : ${h(r.nom)}"`) : r.g === 'note' ? montrer(r.x) : r.g === 'etat' ? '' : btn('donner', 'Donner', '', r.id, `aria-label="Donner : ${h(r.nom)}"`)}</div>`;
    const corps = () => genres.filter(([g]) => genre === 'tout' || g === genre).map(([g, t]) => {
      const l = L.filter(r => r.g === g && (!q || Import.plat(r.nom + ' ' + (r.aussi || '') + ' ' + r.sous).includes(q))).sort((a, b) => (q ? Import.plat(b.nom).includes(q) - Import.plat(a.nom).includes(q) : 0) || comparer(a.nom, b.nom)); if (!l.length) return '';
      if (g === 'note' && genre === 'note' && !q) return dossiers().map(d => { // les notes se rangent par dossier, repliés chez le meneur
        const m = l.filter(r => (r.x.dossier || 'Livres') === d), o = !mj || ui.ouverts.has('notes|' + d); return m.length ? `<button class="q-dos" data-a="dossier" data-v="${h(d)}" aria-expanded="${o}" ${mj ? '' : 'disabled'}>${h(d)} <span class="doux">${m.length}</span></button>${o ? m.map(ligne).join('') : ''}` : ''; }).join('');
      const max = genre === 'tout' ? 4 : 60;
      return (genre === 'tout' ? `<h3>${t} <span class="doux">${l.length}</span></h3>` : '') + l.slice(0, max).map(ligne).join('') + (l.length > max ? genre === 'tout' ? `<div class="q-r"><button class="n" data-a="maingenre" data-v="${g}"><small>Voir les ${l.length}</small></button></div>` : `<p class="petit doux">${l.length - max} de plus : précise ta recherche.</p>` : '');
    }).join('') || '<p class="vide">Rien trouvé.</p>';
    return `<aside class="q-main ${cls} ${ui.pan === 'main' ? 'vu' : ''}" data-defile="main-${ouvert ? ui.mainid : genre}" aria-label="${titre}"><div class="rang" style="margin:0"><h2 class="g">${titre}</h2><span class="plier">${btn('mainplie', mj || innerWidth >= 1340 ? 'Replier' : 'Fermer')}</span></div>${ouvert ? detail(ouvert, mj, p) : `<input type="search" id="chercheq" value="${h(ui.q)}" placeholder="Chercher partout" aria-label="Chercher partout" autocomplete="off"><div class="q-puces">${[['tout', 'Tout'], ...genres].map(([k, t]) => `<button data-a="maingenre" data-v="${k}" class="${genre === k ? 'on' : ''}" aria-pressed="${genre === k}">${t}</button>`).join('')}</div>${corps()}`}</aside>`;
  }

  /* Les jets du MJ sur cet appareil, et ce que les joueurs annoncent à la table. */
  function journal() {
    const l = [...D.etat.jets.filter(j => j.quand).map(j => ({ q: j.quand, t: `<span>${h(j.nom)} <b>${j.total}</b> <span class="doux">${h(j.detail)}</span></span>` })), ...D.etat.table.map(a => ({ q: Number(new Date(a.quand)) || 0, t: `<span>${h(a.perso)} : ${h(a.mot ? a.texte : a.titre)} <span class="doux">${h(a.sous || '')}</span></span>` }))].sort((a, b) => b.q - a.q).slice(0, 4);
    return l.map(x => x.t).join('') + (l.length && D.etat.table.length ? '<button class="q-vide" data-a="videtable">Vider le chat</button>' : '') || '<span class="doux">Les derniers jets de la table s’affichent ici.</span>';
  }
  const mj = () => `<div class="q-mj"><header class="q-barre"><h1>Compagnon <small class="q-version">${VERSION}</small></h1><span class="g"></span>${CENTRES.map(([k, t]) => `<button class="q-large ${ui.centre === k ? 'on' : ''}" data-a="centre" data-v="${k}" aria-pressed="${ui.centre === k}">${t}</button>`).join('')}<button data-a="biblio">Préparer</button><span class="g q-large"></span><button data-a="des">Dés</button>${Ligne.mj ? '<button data-a="joueurs">Joueurs</button>' : ''}<button data-a="sortir">Sortir</button></header>
    <div class="q-plan ${D.etat.mainFerme ? 'plie' : ''} ${ui.centre === 'table' && D.etat.tablePleine ? 'j-plein' : ''}">${groupe()}${centre()}${panneau(toutMJ(), true, 'Sous la main', D.etat.mainFerme && large(), '')}</div>
    <div class="q-journal" role="log" aria-label="Derniers jets">${journal()}</div>
    <nav class="q-bas">${[['groupe', 'Groupe'], ...CENTRES, ['main', 'Sous la main']].map(([k, t]) => `<button data-a="pan" data-v="${k}" class="${k === ui.pan || ui.pan === 'centre' && k === ui.centre ? 'on' : ''}">${t}</button>`).join('')}</nav></div>`;

  /* ---------- Joueur ---------- */
  const barreJoueur = p => `<header class="q-barre q-fixe"><h1>${h(p.nom || 'Sans nom')}</h1><span class="g"></span><button class="q-ouvre" data-a="mainplie">Connu</button>${Jeu.scene() ? '<button data-a="voirtable">Table</button>' : ''}<button data-a="tableau">Carte</button>${cartes().length ? '<button data-a="voiratlas">Atlas</button>' : ''}<button class="q-pasetroit" data-a="modifier">Modifier</button><button data-a="des">Dés</button><button data-a="sortir">Sortir</button></header>`;
  const tableJoueur = () => `<div class="vuejeu"><header class="q-barre"><button data-a="accueil">‹ Ma fiche</button><h1 class="g">Table</h1><button data-a="des">Dés</button></header><main id="jeu"></main></div>`;
  /* L'atlas du joueur : seulement les cartes et les lieux que le meneur a montrés. */
  function atlasJoueur() {
    const L = cartes(), c = L.find(x => x.id === ui.atlas) || premiere(L), tete = `<header class="q-barre"><button data-a="accueil">‹ Ma fiche</button><h1 class="g">Atlas</h1><button data-a="tableau">Carte</button></header>`;
    if (!c) return `<div class="q-atlasj">${tete}<p class="vide" style="padding:20px">Le meneur n’a pas encore montré de carte.</p></div>`;
    ui.atlas = c.id; const l = D.etat.notes.filter(x => x.repere?.carte === c.id).sort((a, b) => comparer(a.titre, b.titre)), x = D.etat.notes.find(y => y.id === ui.mainid && y.id !== c.id);
    return `<div class="q-atlasj">${tete}<div class="q-deux"><div class="q-atlas">${L.length > 1 ? `<div class="a-outils">${choixCarte(L, c)}</div>` : ''}${Atlas.html(c, claire(c.image), l, ui.mainid)}${zooms()}</div>
      <aside class="q-main" data-defile="atlas-${h(x?.id || '')}" aria-label="Lieux découverts">${x ? detail({ x, g: 'note', nom: x.titre, sous: x.dossier || 'Note' }, false) : `<h2>Lieux découverts</h2>${l.map(y => `<div class="q-r"><button class="n" data-a="voirrepere" data-v="${h(y.id)}">${h(y.titre)}</button></div>`).join('') || '<p class="vide">Aucun lieu découvert sur cette carte pour l’instant.</p>'}`}</aside></div></div>`;
  }
  function avecConnu(p, fiche) {
    const docke = innerWidth >= 1340, plie = docke && !!D.etat.connuFerme;
    return `<div class="q-avec ${plie ? 'plie' : ''}"><div>${fiche}</div>${docke || ui.connu ? panneau(connu(p), false, 'Ce que je connais', plie, 'q-tiroir', p) : ''}</div>`;
  }
  const panneauConnu = p => panneau(connu(p), false, 'Ce que je connais', false, '', p);
  return { entree, mj, journal, panneauConnu, barreJoueur, avecConnu, atlasJoueur, tableJoueur };
};
