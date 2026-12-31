/* Écrans et gestes. Une action = data-a="nom", un champ relié = data-b="chemin". */
(() => {
  const R = Regles, D = Donnees, n = R.n, S = R.signe;
  const $ = s => document.querySelector(s);
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ui = { modale: null, mode: '', nb: 1, bonus: 0, filtre: 'objet', cherche: '', cat: '', rar: '', niv: '', classe: '', page: 1, tri: '', volet: 'persos', cherchenote: '', cherchebete: '', fp: '', deplies: new Set(), ouverts: new Set(), nivs: {}, lances: {}, jet: null, entree: '', entreeM: {}, code: '', centre: 'rencontre', pan: 'centre', regarde: '', q: '', genre: 'tout', mainid: '', connu: false, moi: '' };
  const TYPES = { objet: 'Objets', sort: 'Sorts', capacite: 'Capacités', race: 'Races', classe: 'Classes', historique: 'Historiques' };
  const UN = { objet: 'un objet', sort: 'un sort', race: 'une race', classe: 'une classe', historique: 'un historique', capacite: 'une capacité' };
  const CATS = [['arme', 'Armes'], ['armure', 'Armures'], ['bouclier', 'Boucliers'], ['bijou', 'Bijoux'], ['vetement', 'Vêtements'], ['consommable', 'Consommables'], ['nourriture', 'Nourriture'], ['objet', 'Objets']];
  const RARETES = [['commun', 'Commun'], ['peu-commun', 'Peu commun'], ['rare', 'Rare'], ['tres-rare', 'Très rare'], ['legendaire', 'Légendaire'], ['artefact', 'Artefact']];
  const PLACES = [['tete', 'Tête'], ['cou', 'Cou'], ['epaules', 'Épaules'], ['cape', 'Cape'], ['torse', 'Torse'], ['poignets', 'Poignets'], ['mains', 'Mains'], ['taille', 'Taille'], ['jambes', 'Jambes'], ['pieds', 'Pieds'], ['anneau', 'Anneau'], ['main1', 'Main principale'], ['main2', 'Main secondaire'], ['distance', 'Distance']];
  const COMP = Object.fromEntries(R.COMPETENCES.map(c => [c[0], c[1]]));
  const ETAPES = ['Identité', 'Classe', 'Caracs', 'Maîtrises', 'Personnalité'];
  const TRAITS = [['personnalite', 'Traits de personnalité'], ['ideaux', 'Idéaux'], ['liens', 'Liens'], ['defauts', 'Défauts']];

  /* Navigation : l'adresse dit quel écran afficher. */
  const route = () => { const [vue, id, sous] = location.hash.slice(2).split('/'); return { vue: vue || 'accueil', id, sous }; };
  const aller = a => { location.hash = '#/' + a; };
  const perso = () => D.etat.persos.find(p => p.id === (route().id || ui.modale?.fiche)); // depuis la synthèse du MJ, la fenêtre ouverte dit de qui on parle
  const tous = () => [...D.etat.persos, ...(Ligne.joueur ? D.etat.compagnons : [])]; // des autres, un joueur n'a que le nom, le portrait et la nourriture
  const biblio = t => D.etat.biblio.filter(b => b.type === t).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

  const lire = (o, c) => c.split('.').reduce((x, k) => x?.[k], o);
  const ecrire = (o, c, v) => { const l = c.split('.'), f = l.pop(); let x = o; l.forEach(k => { if (x[k] == null || typeof x[k] !== 'object') x[k] = {}; x = x[k]; }); x[f] = v; };
  const racine = r => r === 'd' ? ui.modale?.d : r === 'ui' ? ui : perso();

  /* Briques */
  const options = (l, v, vide) => (vide !== undefined ? `<option value="">${h(vide)}</option>` : '') + l.map(([k, t]) => `<option value="${h(k)}" ${String(v ?? '') === String(k) ? 'selected' : ''}>${h(t)}</option>`).join('');
  const champ = (r, b, nom, o = {}) => {
    const v = lire(racine(r), b), at = `data-r="${r}" data-b="${b}" ${o.num ? 'data-t="n"' : ''}`;
    const e = o.liste ? `<select ${at}>${options(o.liste, v, o.vide)}</select>` : o.long ? `<textarea ${at} placeholder="${h(o.ex || '')}">${h(v)}</textarea>`
      : `<input ${at} value="${h(v)}" placeholder="${h(o.ex || '')}" ${o.num ? 'inputmode="decimal"' : ''} autocomplete="off">`;
    return `<label class="champ"><span>${h(nom)}</span>${e}</label>`;
  };
  const coche = (r, b, nom) => `<label class="rang" style="min-height:44px"><input type="checkbox" data-r="${r}" data-b="${b}" ${lire(racine(r), b) ? 'checked' : ''}><span>${h(nom)}</span></label>`;
  const btn = (a, t, c = '', v = '', x = '') => `<button class="btn ${c}" data-a="${a}" data-v="${h(v)}" ${x}>${t}</button>`;
  const fermer = '<button class="btn mini" data-a="fermer" aria-label="Fermer">✕</button>';
  const cadre = (titre, corps, pied) => `<section class="cadre">${titre ? `<h2 style="margin-bottom:9px">${titre}</h2>` : ''}<div>${corps}</div>${pied ? `<div class="pied">${pied}</div>` : ''}</section>`;
  /* Images des notes du MJ : le site ne porte que des fichiers chiffrés, la clé est dans la note (après le #), que les joueurs ne reçoivent pas. */
  const claires = new Map();
  const claire = src => {
    if (!/\.bin#/.test(src || '')) return src || '';
    if (!claires.has(src)) {
      claires.set(src, '');
      (async () => {
        const [f, c] = src.split('#'), r = await fetch(f); if (!r.ok) throw new Error(f); const o = new Uint8Array(await r.arrayBuffer());
        const k = await crypto.subtle.importKey('raw', Uint8Array.from(c.match(/../g), x => parseInt(x, 16)), 'AES-CBC', false, ['decrypt']);
        const u = URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-CBC', iv: o.slice(0, 16) }, k, o.slice(16))], { type: 'image/jpeg' })); claires.set(src, u);
        document.querySelectorAll('[data-scelle]').forEach(e => { if (e.dataset.scelle !== src) return; if (e.tagName === 'IMG') { e.src = u; e.hidden = false; } else e.style.backgroundImage = `url('${u}')`; });
      })().catch(() => claires.delete(src)); // réessai au prochain affichage
    }
    return claires.get(src) || '';
  };
  const image = (src, nom) => { const u = claire(src); return `<div class="portrait" ${src && u !== src ? `data-scelle="${h(src)}"` : ''} ${u ? `style="background-image:url('${h(u)}')"` : ''}>${src ? '' : h((nom || '?')[0].toUpperCase())}</div>`; };
  const vignette = (o, genre) => `<img class="vignette" src="${h(Images.de(o, genre))}" alt="" loading="lazy" draggable="false">`;
  const GENRE = { sort: 'sort', capacite: 'capacite', sorts: 'sort', capacites: 'capacite' };
  const grande = o => `<img class="grande" src="${h(Images.de(o))}" alt="${h(o.nom)}">`;
  const kg = v => String(v).replace('.', ',') + ' kg';
  // « Avantage contre les sorts », ou « +2 : contre les orques ».
  const rappel = e => e.mode ? (e.mode === 'avantage' ? 'Avantage' : 'Désavantage') + (e.condition ? ' ' + e.condition : '') : S(n(e.val)) + ' : ' + e.condition;
  const effetTexte = e => e.mode ? (R.CIBLES.find(c => c[0] === e.cible) || [0, e.cible])[1] + ' : ' + rappel(e).toLowerCase() : `${(R.CIBLES.find(c => c[0] === e.cible) || [0, e.cible])[1]}${/^(casans|demi)/.test(e.cible) ? '' : /^(mini|vitmin|cabase)/.test(e.cible) ? ' ' + n(e.val) : ' ' + S(n(e.val))}${e.condition ? ' : ' + e.condition : ''}`;
  const titreClasses = p => (p.classes || []).filter(c => c.nom).map(c => `${c.nom}${c.sousClasse ? ' ' + c.sousClasse : ''} ${c.niveau}`).join(', ');

  /* ---------- Accueil ---------- */
  function vueAccueil() {
    const l = D.etat.persos.map(p => { const c = R.calculer(p); return `<button class="ligne" data-a="ouvrir" data-v="${p.id}">${image(p.portrait, p.nom)}<span class="g"><span class="nom" style="font:700 22px var(--serif)">${h(p.nom || 'Sans nom')}</span><br><span class="doux">${h([p.race?.nom, titreClasses(p)].filter(Boolean).join(', ') || 'Fiche à compléter')}</span><br><span class="petit">PV ${n(p.pv)}/${c.pvMax.total} · CA ${c.ca.total} · Niveau ${c.niveau}</span></span></button>`; }).join('');
    return `<header class="barre">${btn(Ligne.relie ? 'accueil' : 'sortir', '‹', 'mini', '', 'aria-label="Retour"')}<h1>Réglages</h1></header><main class="page">
      ${Ligne.joueur ? '' : `<div>${btn('ecranmj', 'Ouvrir l’écran du meneur', 'v')}</div>`}
      <div class="rang"><h2 class="g">Personnages</h2>${btn('nouveau', 'Nouveau personnage', 'v')}</div>
      <div class="liste">${l || '<div class="cadre"><p class="vide">Aucun personnage pour l’instant.</p></div>'}</div>
      ${cadre('Tableau d’aventure', `<p class="doux" style="margin-bottom:10px">La carte de la région, vos notes et vos quêtes. Tout le monde écrit et dessine dessus.</p>${btn('tableau', 'Ouvrir le tableau', 'v')}`)}
      ${notesJoueur()}${cadreTable()}${Ligne.joueur ? '' : cadre('Côté MJ', `<p class="doux" style="margin-bottom:10px">Notes de campagne, bibliothèque, dons aux personnages, objets repris ou échangés. ${D.etat.biblio.length} élément${D.etat.biblio.length > 1 ? 's' : ''}.</p>${btn('biblio', 'Préparer')}`)}
      ${cadre('Sauvegarde', `<p class="doux" style="margin-bottom:10px">${Ligne.relie ? 'Les fiches sont sur cet appareil et sur la table en ligne.' : 'Les fiches sont enregistrées sur cet appareil uniquement.'} Exporte un fichier pour les garder à l’abri.</p><div class="rang enroule">${btn('exporter', 'Exporter')}${Ligne.relie ? '' : btn('importer', 'Importer')}</div>`)}
    </main>`;
  }
  const vueTableau = () => `<div class="vuetableau"><header class="barre">${btn('accueil', '‹', 'mini', '', 'aria-label="Retour"')}<h1>Tableau d’aventure</h1>${Ligne.joueur ? '' : btn('tabvide', 'Tout effacer')}</header>${Ligne.tableauPret ? '<main id="tableau"></main>' : `<main class="page"><p class="vide">${Ligne.mj ? 'La base en ligne ne connaît pas encore le tableau : le script de mise à jour doit être lancé dans Supabase.' : Ligne.etat === 'ok' ? 'Le tableau n’est pas encore ouvert par le MJ.' : ETATS_LIGNE[Ligne.etat]}</p></main>`}</div>`;
  const ETATS_LIGNE = { ok: 'Relié, tout est à jour.', attente: 'Table injoignable pour le moment. Tes changements partiront tout seuls.', refuse: 'Ton accès ne marche plus. Demande un nouveau code au MJ.', '': 'Connexion en cours.' };
  function cadreTable() {
    const p = t => `<p class="doux" style="margin-bottom:10px">${t}</p>`;
    if (!Ligne.relie) return cadre('Table en ligne', p('Relie les appareils : le MJ voit toutes les fiches, et chaque joueur a la sienne sur son téléphone.') + `<div class="rang enroule">${btn('lien', 'J’ai un code ou un lien', 'v')}${btn('relier', 'Je suis le MJ')}</div>`);
    return cadre('Table en ligne', p(ETATS_LIGNE[Ligne.etat]) + `<div class="rang enroule">${Ligne.mj ? btn('joueurs', 'Joueurs et codes', 'v') : ''}${Ligne.joueur && Ligne.etat === 'refuse' ? btn('lien', 'J’ai un nouveau code', 'v') : ''}${btn('quitter', 'Quitter la table')}</div>`);
  }

  /* ---------- Fiche ---------- */
  /* Page « Principal » : même disposition que la fiche Roll20 du MJ (3 colonnes, légende sous chaque cadre). */
  // Cadre de la fiche : un titre souligné à la plume, sans cadre (demande du MJ).
  const orne = (titre, corps, cls = '') => `<section class="orne ${cls}">${titre ? `<h2>${titre}</h2>` : ''}${corps}</section>`;
  function tete(p, c) {
    const x = (v, nom) => `<div><b>${h(v) || '<span class="doux">À compléter</span>'}</b><small>${nom}</small></div>`;
    return `<div class="tete2"><h2 class="orne nomperso">${h(p.nom || 'Sans nom')}</h2><div class="orne ident">${x(titreClasses(p), 'Classe et niveau')}${x(p.historique?.nom, 'Historique')}${x(String(c.niveau), 'Niveau')}${x(p.race?.nom, 'Race')}${x(p.alignement, 'Alignement')}<div><b class="xpligne"><input class="xpsaisie" inputmode="text" data-pv="xp" value="${n(p.xp)}" style="width:${String(n(p.xp)).length + 1}ch" aria-label="Points d’expérience : écrire le total, ou +50" autocomplete="off">${c.niveau < 20 ? `<span class="doux">/ ${R.XP_NIVEAUX[c.niveau]}</span>` : ''}</b><small>Expérience</small></div></div></div>`;
  }
  const etatsDe = p => ETATS.filter(e => (p.etats || []).includes(e.id));
  /* Dessins fournis par le MJ, pour les états qui en ont un. */
  const DESSINS = new Set(['a-terre', 'assourdi', 'aveugle', 'charme', 'empoigne', 'empoisonne', 'entrave', 'epuisement', 'etourdi', 'inconscient', 'invisible', 'neutralise', 'paralyse', 'petrifie', 'terrorise']);
  const picto = id => DESSINS.has(id) ? `<img class="picto" src="images/etats/${id}.png" alt="">` : '';
  const texteEtat = e => e.texte.split('\n').map(l => `<p>${h(l)}</p>`).join('');
  // Les états posés par le MJ ou le joueur. Ils sont rappelés, rien n'est recalculé à leur place.
  function blocEtats(p) {
    const l = etatsDe(p);
    return `<div class="etatsfiche"><div class="rang"><span class="g leg">États</span>${btn('etats', '+ État', 'mini', p.id)}</div>${l.length ? `<div class="liste lesetats">${l.map(e => depli('x|' + p.id + '|' + e.id, { avant: picto(e.id), titre: e.nom, action: 'montreetat', v: e.id, dit: 'Montrer à la table : ' + e.nom, corps: () => texteEtat(e) + `<div>${btn('etat', 'Retirer', '', e.id)}</div>` })).join('')}</div>` : ''}</div>`;
  }
  // 0,25 devient ¼ : plus simple à lire à table.
  const rations = v => { const q = Math.round(n(v) * 100) / 100, e = Math.floor(q), f = { 0: '', .25: '¼', .5: '½', .75: '¾' }[Math.round((q - e) * 100) / 100]; return (f === undefined ? String(q).replace('.', ',') : (e || (f ? '' : '0')) + (e && f ? ' ' : '') + f) + (q >= 2 ? ' rations' : ' ration'); };
  const jours = v => String(Math.round(n(v) * 100) / 100).replace('.', ',') + (n(v) >= 2 ? ' jours' : ' jour');
  // Part de ration qui manque à chacun quand le groupe partage ce qui est choisi.
  const manqueRepas = (l, choix) => Math.max(0, 1 - R.rationsGroupe(l, choix) / (l.length * R.RATION));
  const choixMains = (p, o) => { const d = R.aDeuxMains(p, o); return `<div class="note mains" role="group" aria-label="Tenir ${h(o.nom)}">${[[1, '1 main', o.degats], [2, '2 mains', o.degats2]].map(([k, t, de]) => `<button class="${(k === 2) === d ? 'on' : ''}" aria-pressed="${(k === 2) === d}" data-a="mains" data-v="${o.id}|${k}">${t} <b>${h(de)}</b></button>`).join('')}</div>`; };
  function caseEquip(p, s) {
    const o = p.equip?.[s] && R.objet(p, p.equip[s]), prise = s === 'main2' && !o && R.mainPrise(p);
    if (prise) return `<button class="case prise" data-a="slot" data-v="main2" aria-label="Main secondaire, prise par ${h(prise.nom)}"><span>${h(prise.nom)}<br>à deux mains</span></button>`;
    return `<button class="case ${o ? 'plein r-' + (o.rarete || 'commun') : ''}" data-a="slot" data-v="${s}">${o ? vignette(o) : ''}<span>${h(o ? o.nom : R.NOM_EMPLACEMENT[s])}</span></button>`;
  }
  function blocEquip(p) {
    const g = ['tete', 'cou', 'epaules', 'cape', 'torse', 'poignets'], d = ['mains', 'taille', 'jambes', 'pieds', 'anneau1', 'anneau2'];
    return cadre('', `<div class="equip"><div class="col">${g.map(s => caseEquip(p, s)).join('')}</div>${Silhouette(p)}<div class="col">${d.map(s => caseEquip(p, s)).join('')}</div></div>
      <div class="armes">${['main1', 'main2', 'distance'].map(s => caseEquip(p, s)).join('')}</div>
      <div class="armes ceinture">${['ceinture1', 'ceinture2'].map(s => caseEquip(p, s)).join('')}</div>`, 'Équipement porté');
  }
  /* Les deux consommables de la ceinture ont leur compteur : la quantité du sac, « − » en utilise un. */
  const compteursCeinture = p => ['ceinture1', 'ceinture2'].map(s => p.equip?.[s] && R.objet(p, p.equip[s])).filter(Boolean).map(o => `<div class="compteur"><span class="petit doux">Ceinture</span><div class="rang">${btn('utiliser', '−', 'mini', o.id, `aria-label="Utiliser 1 : ${h(o.nom)}"`)}<b class="g">${n(o.qte)}</b>${Ligne.joueur ? '' : btn('qte', '+', 'mini', o.id + '|1', `aria-label="Ajouter 1 : ${h(o.nom)}"`)}</div><b class="petit">${h(o.nom)}</b></div>`).join('');
  function blocRepos(p) {
    const l = (p.compteurs || []).map((k, i) => `<div class="compteur"><span class="petit doux">${n(k.max) ? 'Maximum ' + n(k.max) : 'Total'}</span><div class="rang">${btn('compte', '−', 'mini', i + ',-1', `aria-label="Retirer 1 : ${h(k.nom)}"`)}<b class="g">${n(k.val)}</b>${btn('compte', '+', 'mini', i + ',1', `aria-label="Ajouter 1 : ${h(k.nom)}"`)}</div><b class="petit">${h(k.nom)}</b></div>`).join('') + compteursCeinture(p);
    const total = R.rationsGroupe(tous()), nb = tous().length;
    return `<div class="bandelette"><b class="long">${rations(total).replace(/ rations?$/, '')}</b><span class="g"><span class="leg">Rations du groupe</span><span class="petit doux milieu0">${rations(R.totalRations(p))} dans ce sac · ${nb} par repos long</span></span></div>
      <div class="rang">${btn('reposcourt', 'Repos court', 'v g')}${btn('reposlong', 'Repos long', 'v g')}</div>${l ? `<div class="compteurs">${l}</div>` : ''}<div>${btn('compteurs', 'Gérer les compteurs')}</div>`;
  }
  const DITS = ['aucune maîtrise', 'maîtrisé', 'expertise'];
  const blocMaitrises = p => { const vus = new Set(), l = R.maitrises(p).filter(m => { const k = m.type + m.nom; return m.nom && !vus.has(k) && vus.add(k); }); return l.length ? `<div class="tab t2"><span>Type</span><span>Maîtrise</span>${['Langue', 'Arme', 'Armure', 'Outil'].concat('Autre').flatMap(t => l.filter(m => (m.type || 'Autre') === t)).map(m => `<b>${h(m.type || 'Autre')}</b><button class="montre" data-a="montremaitrise" data-v="${h((m.type || 'Autre') + '|' + m.nom)}" aria-label="Montrer à la table : ${h(m.nom)}">${h(m.nom)}</button>`).join('')}</div>` : '<p class="vide">Aucune.</p>'; };
  const blocTraits = p => cadre('', `<h2 class="milieu">Caractéristiques</h2>${TRAITS.map(([k, nom]) => `<div class="trait"><p class="nb">${h(p.traits?.[k]) || '<span class="doux">À compléter</span>'}</p><span class="leg">${nom}</span></div>`).join('')}`);
  function ligneObjet(p, x) {
    const on = porte(p, x), cle = 'x|' + x.id, ouvert = ui.ouverts.has(cle), poids = n(x.poids) ? String(Math.round(n(x.poids) * n(x.qte) * 100) / 100).replace('.', ',') : '';
    const place = R.EMPLACEMENTS.some(([s]) => R.peutAller(x, s));
    return `<div class="lobj ${ouvert ? 'ouvert' : ''}" data-id="${x.id}"><div class="obj r-${x.rarete || 'commun'}" data-a="depli" data-v="${cle}">${place ? `<button class="porter" role="checkbox" aria-checked="${on}" data-a="porter" data-v="${x.id}" aria-label="Porter ${h(x.nom)}"><i class="${on ? 'on' : ''}"></i></button>` : '<i></i>'}<b>${n(x.qte)}</b>${vignette(x)}<button class="nomobj" data-a="montreobjet" data-v="${x.id}" aria-label="Montrer à la table : ${h(x.nom)}">${h(x.nom)}${neuf(x)}${x.categorie === 'nourriture' && n(x.rations) ? `<small>${rations(x.rations)}${n(x.qte) > 1 ? ' chacun' : ''}</small>` : ''}</button><b>${poids}</b>${ui.range === 'sac' ? tire(x.nom) : `<button class="fleche" aria-expanded="${ouvert}" aria-label="Description : ${h(x.nom)}"></button>`}</div>${ouvert ? `<div class="deplie">${corpsObjet(p, x)}</div>` : ''}</div>`;
  }
  function blocSac(p, c) {
    const rang = x => CATS.findIndex(([k]) => k === (x.categorie || 'objet')), tri = l => { const r = dansOrdre(l.sort((a, b) => rang(a) - rang(b)), p.ordreSac, x => x.id).map(x => ligneObjet(p, x)).join(''); return r && `<div class="rangees" data-range="sac">${r}</div>`; };
    const mis = tri(p.sac.filter(x => porte(p, x))), reste = tri(p.sac.filter(x => !porte(p, x))), v = R.totalRations(p);
    return cadre('', `<div class="monnaie">${R.PIECES.map(([k, nom]) => `<label><span>${nom}</span><input inputmode="numeric" data-r="p" data-b="monnaie.${k}" data-t="n" value="${n(p.monnaie?.[k])}"></label>`).join('')}</div>
      ${p.sac.length ? `<div class="rang"><p class="petit doux g">${ui.range === 'sac' ? 'Glisse les points pour ranger. Ce qui est porté reste en haut.' : 'La case équipe l’objet. Le nom le montre à la table. La flèche ouvre le détail.'}</p>${btn('ranger', ui.range === 'sac' ? 'Terminé' : 'Ranger', ui.range === 'sac' ? 'v' : '', 'sac')}</div>${mis ? `<h3 class="soustitre">Porté</h3>${mis}` : ''}${reste ? `<h3 class="soustitre">Dans le sac</h3>${reste}` : ''}` : '<p class="vide">Le sac est vide. Le MJ donne les objets depuis sa bibliothèque.</p>'}
      <div class="rang" style="margin-top:10px"><span class="g">Nourriture</span><b>${rations(v)}</b></div>
      <div class="rang"><span class="g">Poids total</span><b class="${c.poids.trop ? 'baisse' : ''}">${kg(c.poids.total)} / ${kg(c.poids.max)}</b></div>${c.poids.trop ? '<p class="baisse">Charge maximale dépassée.</p>' : ''}`, 'Équipement');
  }
  const porte = (p, o) => Object.values(p.equip || {}).includes(o.id);
  const RUBRIQUE = { principal: ['capacites'], inventaire: ['sac'], sorts: ['sorts'] };
  const neuf = x => x.nouveau ? ' <span class="neuf">Nouveau</span>' : '';
  /* Une ligne qui se déplie sur place. Le titre fait l'action, le reste de la ligne ouvre la description. */
  function depli(cle, o) {
    const on = ui.ouverts.has(cle);
    return `<div class="ligne depli ${on ? 'ouvert' : ''}"><div class="rang" data-a="depli" data-v="${h(cle)}">${o.avant || ''}<div class="g">${o.action ? `<button class="titre" data-a="${o.action}" data-v="${h(o.v)}" aria-label="${h(o.dit)}">${h(o.titre)}</button>` : `<b>${h(o.titre)}</b>`}${o.marque || ''}${o.sous ? `<div class="petit doux">${o.sous}</div>` : ''}</div>${o.droite || ''}<button class="fleche" id="f-${cle.replace(/[^a-z0-9]/gi, '-')}" aria-expanded="${on}" aria-label="Description : ${h(o.titre)}"></button></div>${on ? `<div class="deplie">${o.corps()}</div>` : ''}</div>`;
  }
  const boutonDes = (de, a, v, ajoute, i) => de ? btn(a, `Lancer ${de.nb}d${de.faces}${de.bonus ? ' ' + S(de.bonus) : ''}${ajoute && i.carac ? ' ' + S(i.mod) : ''}`, 'v', v) : '';
  // Le plus petit emplacement disponible ; celui du sort en cours s'il vient d'être lancé.
  const premierEmplacement = (p, s) => [1, 2, 3, 4, 5, 6, 7, 8, 9].find(k => k >= n(s.niveau) && n(p.emplSorts?.[k]?.max) && R.restants(p, k));
  const niveauProchain = (p, s) => { if (!n(s.niveau)) return undefined; const l = ui.lances[p.id + '|' + s.id]; return (l && !l.faits.des && l.niv) || premierEmplacement(p, s) || n(s.niveau); };
  function corpsSort(p, s) {
    const i = R.incantation(p), niv = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(k => n(s.niveau) && k >= n(s.niveau) && n(p.emplSorts?.[k]?.max)), de = R.desSort(p, s, niveauProchain(p, s)), l = ui.lances[p.id + '|' + s.id], reste = l && ((s.attaque && !l.faits.attaque) || (s.degats && !l.faits.des));
    return `${detailSort(s)}
      ${n(s.niveau) && !niv.length ? '<p class="petit doux">Aucun emplacement réglé pour ce niveau. Bouton « Réglages » en haut de la page.</p>' : ''}
      <div class="rang enroule">${niv.length > 1 ? niv.map(k => btn('lancer', `Lancer au niveau ${k} (${R.restants(p, k)})`, 'v', s.id + '|' + k, R.restants(p, k) ? '' : 'disabled')).join('') : ''}${s.rituel && n(s.niveau) ? btn('lancer', 'En rituel, sans emplacement', '', s.id + '|rituel') : ''}${s.attaque && i.carac ? btn('attsort', `Attaque ${S(i.attaque)}`, 'v', s.id) : ''}${boutonDes(de, 'desort', s.id, s.ajouteMod, i)}</div>
      ${n(s.niveau) && niv.length && (de || s.attaque) ? `<p class="petit doux">${reste ? 'Sort déjà lancé : son jet ne dépense rien de plus.' : 'Lancer les dés lance le sort et dépense un emplacement.'}</p>` : ''}
      ${s.sauvegarde && i.carac ? `<p>La cible fait une sauvegarde de ${R.NOM_CARAC[s.sauvegarde]}, DD ${i.dd}.</p>` : ''}${!i.carac ? '<p class="petit doux">Choisis la caractéristique d’incantation dans « Réglages » pour calculer l’attaque et le DD.</p>' : ''}
      <div class="rang enroule">${btn('editsort', 'Modifier (MJ)', '', s.id)}${btn('oublier', 'Retirer ce sort', 'r', s.id)}</div>`;
  }
  function corpsSortObjet(p, k, j) {
    const x = k.sorts[j], s = sortNomme(x.nom); if (!s) return '<p class="vide">Ce sort n’est pas dans la bibliothèque.</p>';
    const cle = k.id + '|' + j, i = R.incantation(p), dd = n(x.dd) || i.dd, base = n(x.niv) || n(s.niveau), niv = ui.nivs[cle] || base, de = R.desSort(p, s, niv), max = s.parNiveau && n(s.niveau) ? n(x.max) : 0;
    return `<p style="color:var(--lilas)">Aucun emplacement de sort n’est dépensé.</p>${k.effets.map(e => `<p style="color:var(--lilas)">${h(effetTexte(e))}</p>`).join('')}${detailSort(s)}
      ${max > base ? `<h3>Niveau de lancement</h3><div class="puces">${Array.from({ length: max - base + 1 }, (_, q) => base + q).map(q => `<button class="puce ${q === niv ? 'on' : ''}" data-a="nivobjet" data-v="${h(cle)}|${q}" aria-pressed="${q === niv}">${q}</button>`).join('')}</div>` : ''}
      <div class="rang enroule">${s.attaque && i.carac ? btn('jet', `Attaque ${S(i.attaque)}`, 'v', s.nom + ' : attaque', `data-n="${i.attaque}"`) : ''}${boutonDes(de, 'desobjet', cle, s.ajouteMod, i)}</div>
      ${s.sauvegarde && dd ? `<p>La cible fait une sauvegarde de ${R.NOM_CARAC[s.sauvegarde]}, DD ${dd}${n(x.dd) ? ' (fixé par l’objet)' : ''}.</p>` : ''}
      ${k.texte ? `<h3>Ce que dit l’objet</h3><p class="nb">${h(k.texte)}</p>` : ''}`;
  }
  function blocSorts(p, c) {
    const i = R.incantation(p, c), max = R.limitePrep(p, c), nb = R.prepares(p), f = ui.filtreSorts || 'tous';
    const med = (v, nom, a) => `<${a ? `button data-a="${a}"` : 'div'} class="sceaumagie"><b class="medaille">${v}</b><span>${nom}</span></${a ? 'button' : 'div'}>`;
    // « Préparés » n'existe que pour les classes qui préparent : ni compteur, ni sceau, ni filtre pour les autres.
    const vu = s => f !== 'prets' || !max || !n(s.niveau) || s.prepare || s.toujours;
    const blocs = Array.from({ length: 10 }, (_, k) => k).map(k => {
      const l = p.sorts.filter(s => n(s.niveau) === k && vu(s)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), m = k ? n(p.emplSorts?.[k]?.max) : 0, r = m ? R.restants(p, k) : 0; if (!l.length && !m) return '';
      const empl = m ? `<span class="slots" role="group" aria-label="${r} emplacements sur ${m}"><small>${r} / ${m}</small>${Array.from({ length: m }, (_, q) => `<button data-a="empl" data-v="${k},${q < r ? 1 : -1}" aria-label="${q < r ? 'Dépenser' : 'Récupérer'} un emplacement de niveau ${k}"><i class="${q < r ? 'on' : ''}"></i></button>`).join('')}</span>` : '';
      return orne('', `<h2 class="niv"><span>${k ? 'Niveau ' + k : 'Tours de magie'}</span>${empl}</h2><div class="liste lsorts">${l.map(s => {
        const pret = s.prepare || s.toujours, vide = k && ![1, 2, 3, 4, 5, 6, 7, 8, 9].some(q => q >= k && R.restants(p, q));
        return depli('s|' + s.id, { titre: s.nom, marque: neuf(s), sous: h([s.incantation?.split(/[,(]/)[0].trim().replace(/^1 réaction.*/, '1 réaction'), s.portee, s.concentration && 'concentration', s.rituel && 'rituel'].filter(Boolean).join(' · ')),
          avant: k && max ? `<button class="sceau ${pret ? 'pret' : ''}" data-a="prepare" data-v="${s.id}" aria-pressed="${!!pret}" ${s.toujours ? 'disabled title="Toujours préparé"' : ''} aria-label="${h(s.nom)} : ${pret ? 'préparé' : 'non préparé'}">${pret ? '✓' : ''}</button>` : '',
          droite: btn('lancer', 'Lancer', 'v lance', s.id, `aria-label="Lancer ${h(s.nom)}" ${vide ? 'disabled' : ''}`), corps: () => corpsSort(p, s) });
      }).join('') || '<p class="vide">Aucun sort de ce niveau.</p>'}</div>`);
    }).join('');
    return `<div class="magie2">${i.carac ? med(S(i.mod), R.NOM_CARAC[i.carac]) + med(i.dd, 'DD des sorts') + med(S(i.attaque), 'Attaque') : '<p class="doux">Choisis la caractéristique d’incantation dans « Réglages ».</p>'}${max ? med(`<span class="${nb > max ? 'baisse' : ''}">${nb}/${max}</span>`, 'Préparés', 'emplacements') : ''}</div>
      ${i.rappels?.length ? `<p class="milieu petit">${i.rappels.map(e => `${h(effetTexte(e))} (${h(e.source)})`).join('<br>')}</p>` : ''}
      <div class="rang outilsorts">${max ? `<div class="puces">${[['tous', 'Tous'], ['prets', 'Préparés seulement']].map(([k, t]) => `<button class="puce ${f === k ? 'on' : ''}" data-a="filtresorts" data-v="${k}" aria-pressed="${f === k}">${t}</button>`).join('')}</div>` : ''}<span class="g"></span>${btn('emplacements', 'Réglages')}</div>
      ${blocs ? `<div class="niveaux">${blocs}</div>` : orne('Sorts connus', '<p class="vide">Aucun sort. Le MJ les donne depuis sa bibliothèque.</p>')}${blocSortsObjets(p)}`;
  }
  function detailSort(s) {
    const l = [['Incantation', s.incantation], ['Portée', s.portee], ['Composantes', s.composantes], ['Durée', (s.concentration ? 'Concentration, ' : '') + (s.duree || '')], ['Sauvegarde', R.NOM_CARAC[s.sauvegarde]], ['Dés', s.degats && `${s.degats}${s.ajouteMod ? ' + mod.' : ''} ${s.typeDegats || ''}`], [n(s.niveau) ? 'Par emplacement plus haut' : 'Aux niveaux 5, 11 et 17', s.parNiveau && '+' + s.parNiveau], ['Classes', s.classes]].filter(x => x[1]);
    return `<p class="doux">${h(nivSort(s.niveau))}${s.ecole ? ' · ' + h(s.ecole) : ''}${s.rituel ? ' · rituel' : ''}</p>${l.map(([a, b]) => `<div class="rang" style="gap:12px"><span class="doux" style="flex:none">${a}</span><b style="flex:1;min-width:0;text-align:right">${h(b)}</b></div>`).join('')}${s.description ? `<p class="nb">${h(s.description)}</p>` : ''}`;
  }
  /* Effets donnés par les objets portés. */
  function blocEffets(p) {
    const l = R.pouvoirs(p);
    const chiffres = k => k.effets.length ? `<span class="chiffre-effet">${k.effets.map(e => h(effetTexte(e))).join('<br>')}</span>` : '';
    return cadre('', l.length ? `<div class="liste">${l.map(k => estSort(k) ? ligneSortObjet(p, k, 0) : depli('e|' + k.id, { titre: k.nom, action: 'montreeffet', v: k.id, dit: 'Montrer à la table : ' + k.nom, sous: h(k.objet) + chiffres(k), corps: () => `${k.texte ? `<p class="nb">${h(k.texte)}</p>` : ''}${k.sorts.length ? `<h3>${k.sorts.length > 1 ? 'Sorts donnés' : 'Sort donné'}</h3><div class="liste">${boutonsSorts(p, k)}</div>` : ''}` })).join('')}</div>` : '<p class="vide">Aucun effet. Équipe un objet magique pour recevoir les siens.</p>', 'Effets des objets');
  }
  const estSort = k => k.sorts.length === 1 && Import.plat(k.nom) === Import.plat(k.sorts[0].nom); // l'effet est le sort lui-même
  const pouvoirDe = (p, id) => R.pouvoirs(p).find(k => k.id === id);
  // Fiche complète d'un sort donné par un objet : bibliothèque du MJ, sinon listes livrées avec l'app.
  const sortNomme = nom => { const x = Import.plat(nom), ok = b => b.type === 'sort' && Import.plat(b.nom) === x; return D.etat.biblio.find(ok) || LIVRE.flatMap(l => l.elements || []).find(ok); };
  const ligneSortObjet = (p, k, i) => depli('o|' + k.id + '|' + i, { titre: k.sorts[i].nom, action: 'lancerobjet', v: k.id + '|' + i, dit: 'Lancer ' + k.sorts[i].nom, sous: h(['Sort', k.sorts[i].usage, k.objet].filter(Boolean).join(' · ')), corps: () => corpsSortObjet(p, k, i) });
  const boutonsSorts = (p, k) => k.sorts.map((s, i) => ligneSortObjet(p, k, i)).join('');
  function blocSortsObjets(p) {
    const l = R.pouvoirs(p).map(k => boutonsSorts(p, k)).join('');
    return l ? cadre('', `<div class="liste">${l}</div>`, 'Sorts donnés par les objets') : '';
  }
  const idCapa = k => String(k.id || k.origine + '-' + k.nom);
  /* Ordre choisi par le joueur : les éléments connus d'abord, les nouveaux à la fin. */
  const dansOrdre = (l, ordre, id) => { if (!ordre?.length) return l; const o = new Map(ordre.map((x, i) => [x, i])); return l.map((x, i) => [x, o.has(id(x)) ? o.get(id(x)) : ordre.length + i]).sort((a, b) => a[1] - b[1]).map(x => x[0]); };
  const tire = nom => `<button class="tire" aria-label="Déplacer ${h(nom)} : glisser, ou flèches haut et bas"></button>`;
  function blocCapa(p) {
    const chiffres = k => (k.effets || []).filter(e => e.cible).map(e => h(effetTexte(e))).join('<br>');
    const toutes = dansOrdre(R.capacites(p), p.ordreCapa, idCapa), cache = new Set(p.capasMasquees || []), nbc = toutes.filter(k => cache.has(idCapa(k))).length;
    // Mode d'organisation : glisser pour ranger, masquer ce qui ne sert pas. Une capacité masquée garde ses effets.
    if (ui.range === 'capa') return `<p class="petit doux">Glisse les points pour ranger. « Masquer » cache la capacité de la fiche, ses effets restent comptés.</p><div class="rangees" data-range="capa">${toutes.map(k => { const id = idCapa(k), non = cache.has(id); return `<div class="rangee ${non ? 'masquee' : ''}" data-id="${h(id)}">${tire(k.nom)}<span class="g">${h(k.nom)}<small>${h(k.origine || '')}</small></span>${k.auto ? '' : btn('editcapa', 'Modifier', 'mini', k.id)}${btn('masquecapa', non ? 'Afficher' : 'Masquer', 'mini', id, `aria-label="${non ? 'Afficher' : 'Masquer'} ${h(k.nom)}"`)}</div>`; }).join('')}</div><div class="rang enroule outilsliste">${btn('ranger', 'Terminé', 'v', 'capa')}${btn('editcapa', 'Ajouter une capacité')}</div>`;
    const l = toutes.filter(k => !cache.has(idCapa(k))).map(k => depli('c|' + idCapa(k), { titre: k.nom, action: 'montrecapa', v: idCapa(k), dit: 'Montrer à la table : ' + k.nom, marque: neuf(k), sous: h(k.origine || ''),
      corps: () => `${k.texte ? `<p class="nb">${h(k.texte)}</p>` : '<p class="doux">Pas de description.</p>'}${chiffres(k) ? `<p class="petit" style="color:var(--lilas)">${chiffres(k)}</p>` : ''}${k.auto ? '' : `<div>${btn('editcapa', 'Modifier', '', k.id)}</div>`}` })).join('');
    return `${l ? `<div class="liste">${l}</div>` : '<p class="vide">Aucune capacité.</p>'}<div class="rang enroule outilsliste">${btn('ranger', 'Organiser', '', 'capa')}${btn('editcapa', 'Ajouter')}${nbc ? `<span class="petit doux">${nbc} masquée${nbc > 1 ? 's' : ''}</span>` : ''}</div>`;
  }
  const heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const lignesTable = nb => D.etat.table.slice(0, nb).map(a => depli('t|' + a.id, { titre: `${a.perso} : ${a.mot ? a.texte.slice(0, 80) : a.titre}`, sous: h([heure(a.quand), a.sous].filter(Boolean).join(' · ')), corps: () => `<p class="nb">${h(a.texte) || 'Pas de description.'}</p>` })).join('');
  function blocBio(p) {
    return [cadre('', `<div class="grandportrait">${image(p.portrait, p.nom)}${btn('portrait', p.portrait ? 'Changer le portrait' : 'Ajouter un portrait', 'v')}${Ligne.joueur ? `<span class="q-etroit">${btn('modifier', 'Modifier ma fiche')}</span>` : ''}</div>`, 'Apparence'), cadre('', champ('p', 'notes', 'Histoire et notes personnelles', { long: 1 }), 'Biographie') + blocTraits(p)];
  }
  const PAGES = [['principal', 'Personnage'], ['inventaire', 'Inventaire'], ['sorts', 'Sorts'], ['bio', 'Bio']];
  // Grandes illustrations fournies par le MJ ; un portrait changé à la main reste prioritaire.
  const GRAND = { 'images/portraits/al-arbi.jpg': 'images/grand/al-arbi.jpg', 'images/portraits/narv.jpg': 'images/grand/narv.jpg' };
  /* Page Personnage : reproduit la maquette validée par le MJ. Les positions sont dans parchemin.css (.planche). */
  const cran = v => v.maitrise > 1 ? 2 : v.maitrise ? 1 : 0;
  const pastille = (action, v, nom, m) => `<button class="past m${m}" data-a="${action}" data-v="${h(v)}" aria-label="${h(nom)} : ${DITS[m]}. Toucher pour changer"><i></i></button>`;
  const CERCLE = `<svg class="cercle" viewBox="0 0 480 480" fill="none" stroke="#8a6d3f" aria-hidden="true">${[238, 222, 170].map(r => `<circle cx="240" cy="240" r="${r}"/>`).join('')}<path d="M240 18 432 351H48ZM240 462 48 129H432Z"/>${Array.from({ length: 72 }, (_, i) => `<line x1="240" y1="3" x2="240" y2="${i % 6 ? 10 : 18}" transform="rotate(${i * 5} 240 240)"/>`).join('')}</svg>`;
  function planche(p, c) {
    const chiffre = (cle, cls, v, nom) => `<button class="${cls} ${c[cle].forcee ? 'force' : ''}" data-a="detail" data-v="${cle}" aria-label="${nom} : ${v}. Voir le détail"><b>${v}</b><small>${nom}</small></button>`;
    const dits = [...new Set(R.CARACS.flatMap(([k]) => (c.sauv[k].rappels || []).map(rappel)))].filter(t => R.CARACS.every(([k]) => (c.sauv[k].rappels || []).some(e => rappel(e) === t)));
    const propres = R.CARACS.flatMap(([k, nom]) => (c.sauv[k].rappels || []).map(rappel).filter(t => !dits.includes(t)).map(t => nom + ' : ' + t));
    const comp = (nom, v, action, cle) => `<div class="comp">${pastille(action, cle, nom, cran(v))}<button data-a="jet" data-v="${h(nom)}" data-n="${v.total}"><span>${h(nom)}${v.rappels?.length ? `<em>${v.rappels.map(e => h(rappel(e))).join('<br>')}</em>` : ''}</span><b>${S(v.total)}</b></button></div>`;
    const des = {}; (p.classes || []).forEach(k => { const d = n(k.de) || 8; des[d] = (des[d] || 0) + n(k.niveau); });
    const pts = (k, nom) => `<div class="mortl"><span>${nom}</span>${[1, 2, 3].map(i => `<button data-a="mort" data-v="${k}${i}" aria-label="${nom} ${i}"><i class="${n(p.mort?.[k]) >= i ? 'on' : ''}"></i></button>`).join('')}</div>`;
    const att = c.attaques.map((a, i) => `<div class="att"><button class="attnom" data-a="jet" data-v="${h(a.nom)} : attaque" data-n="${a.bonus}" aria-label="Attaquer avec ${h(a.nom)}">${h(a.nom)}</button><div class="attl"><button data-a="jet" data-v="${h(a.nom)} : attaque" data-n="${a.bonus}">Attaque <b>${S(a.bonus)}</b></button>${a.de ? `<button data-a="degats" data-v="${i}" aria-label="Dégâts de ${h(a.nom)}">Dégâts <b>${h(a.degats)}</b></button>` : ''}</div>
      <p>${h([a.type, a.note, a.portee, a.enSecond && 'main secondaire', !a.maitrise && 'non maîtrisée'].filter(Boolean).join(' · '))}${a.rappels.map(e => `<br>${e.cible === 'degats' ? 'dégâts' : 'attaque'} ${h(e.mode ? rappel(e).toLowerCase() : S(e.val) + ' ' + e.condition)}`).join('')}</p>${p.equip.main1 === a.id && R.polyvalente(R.objet(p, a.id)) ? choixMains(p, R.objet(p, a.id)) : ''}</div>`).join('');
    // Sorts qui font des dégâts (demande du MJ) : ceux qu'on peut lancer maintenant, donc préparés si la classe prépare. Soins et bonus aux jets exclus.
    const blesse = x => x?.degats && !/PV|jet|test/.test(x.typeDegats || ''), inc = R.incantation(p, c), prepare = R.limitePrep(p, c);
    const ligneSort = (x, sous, q) => `<div class="att"><button class="attnom" data-a="${q.a || q.d}" data-v="${h(q.v)}" ${q.n ?? ''} aria-label="${q.a ? 'Attaquer avec' : 'Dégâts de'} ${h(x.nom)}">${h(x.nom)}</button><div class="attl">${q.a ? `<button data-a="${q.a}" data-v="${h(q.va || q.v)}" ${q.n ?? ''}>Attaque <b>${S(inc.attaque)}</b></button>` : ''}<button data-a="${q.d}" data-v="${h(q.v)}" aria-label="Dégâts de ${h(x.nom)}">Dégâts <b>${q.de.nb}d${q.de.faces}${(b => b ? (b < 0 ? ' − ' : ' + ') + Math.abs(b) : '')(n(q.de.bonus) + (x.ajouteMod ? inc.mod : 0))}</b></button></div><p>${h([x.typeDegats, sous, x.sauvegarde && inc.carac && `sauvegarde ${R.NOM_CARAC[x.sauvegarde]} DD ${q.dd || inc.dd}`, x.portee].filter(Boolean).join(' · '))}</p></div>`;
    const attSorts = p.sorts.filter(x => blesse(x) && (!n(x.niveau) || !prepare || x.prepare || x.toujours)).sort((a, b) => n(a.niveau) - n(b.niveau)).map(x => { const de = R.desSort(p, x, niveauProchain(p, x)); return de ? ligneSort(x, n(x.niveau) ? 'sort de niveau ' + n(x.niveau) : 'tour de magie', { a: x.attaque && inc.carac ? 'attsort' : '', d: 'desort', v: x.id, de }) : ''; }).join('')
      + R.pouvoirs(p).flatMap(k => k.sorts.map((o, j) => { const x = sortNomme(o.nom), cle = k.id + '|' + j; if (!blesse(x)) return ''; const de = R.desSort(p, x, ui.nivs[cle] || n(o.niv) || n(x.niveau)); return de ? ligneSort(x, 'par ' + k.objet, { d: 'desobjet', v: cle, de, dd: n(o.dd) }) : ''; })).join('');
    const pv = `<div class="pvrang">${btn('pvun', '−', 'mini', '-1', `aria-label="Enlever 1 PV" ${n(p.pv) + n(p.pvTemp) > 0 ? '' : 'disabled'}`)}<div class="medaille sang"><input class="pvsaisie" inputmode="text" data-pv="actuels" value="${n(p.pv)}" aria-label="Points de vie actuels : écrire le nouveau total, ou +5, -8" autocomplete="off"><button data-a="detail" data-v="pvmax">sur ${c.pvMax.total}</button></div>${btn('pvun', '+', 'mini', '1', `aria-label="Ajouter 1 PV" ${n(p.pv) < c.pvMax.total ? '' : 'disabled'}`)}</div>
      <label class="pvl">Temporaires <input class="pvsaisie" inputmode="numeric" data-pv="temp" value="${n(p.pvTemp) || ''}" placeholder="0" aria-label="Points de vie temporaires"></label>
      <p class="pvl">Dés de vie : ${c.niveau - n(p.dvUtilises)} sur ${Object.entries(des).map(([d, k]) => k + 'd' + d).join(' + ') || 0}</p>
      <h3>Contre la mort</h3>${pts('s', 'Succès')}${pts('e', 'Échecs')}${blocEtats(p)}`;
    // Fatigue sous les états (demande du MJ).
    const fatigue = `<div class="rang">${n(p.fatigue) ? picto('epuisement') : ''}${btn('fatigue', '−', 'mini', '-1', 'aria-label="Moins de fatigue"')}<b class="gros">${n(p.fatigue)}</b>${btn('fatigue', '+', 'mini', '1', 'aria-label="Plus de fatigue"')}<span class="g petit doux">${R.FATIGUE.slice(n(p.fatigue) ? 1 : 0, n(p.fatigue) + 1).join('. ')}</span></div>${n(p.faim) ? `<p class="petit baisse" style="margin-top:6px">${jours(p.faim)} sans manger. Fatigue au-delà de ${jours(R.limiteFaim(p))}.</p>` : ''}`;
    return `<div class="planche">${tete(p, c)}
      <div class="scene">${CERCLE}
        <div class="arche">${p.portrait ? `<img src="${h(GRAND[p.portrait] || p.portrait)}" alt="Portrait de ${h(p.nom)}">` : btn('portrait', 'Ajouter un portrait', 'v')}</div>
        <label class="ligneruban inspi"><span class="ruban">Inspiration</span><span class="medaille"><input type="checkbox" data-r="p" data-b="inspiration" ${p.inspiration ? 'checked' : ''}><i>✦</i></span></label>
        <div class="ligneruban maitr"><span class="ruban">Maîtrise</span><b class="medaille">${S(c.pb)}</b></div>
        <div class="sauvs"><div class="ecus">${R.CARACS.map(([k, nom]) => `<div class="ecu e-${k}"><button data-a="jet" data-v="Sauvegarde : ${nom}" data-n="${c.sauv[k].total}" aria-label="Sauvegarde de ${nom} ${S(c.sauv[k].total)}"><b>${S(c.sauv[k].total)}</b><small>${k.toUpperCase()}</small></button>${pastille('sauv', k, 'Sauvegarde ' + nom, cran(c.sauv[k]))}</div>`).join('')}</div><h3>Sauvegardes</h3>${dits.concat(propres).length ? `<p>${dits.concat(propres).map(h).join('<br>')}</p>` : ''}</div>
        <div class="caracs6">${R.CARACS.map(([k, nom]) => `<button class="medaille carac p-${k}" data-a="jet" data-v="${nom}" data-n="${c.mods[k]}" aria-label="${nom}, modificateur ${S(c.mods[k])}"><b>${S(c.mods[k])}</b><i>${c.scores[k]}</i><span>${nom}</span></button>`).join('')}</div>
        ${orne('Compétences', R.COMPETENCES.map(([k, nom]) => comp(nom, c.comp[k], 'comp', k)).join('') + c.compMaison.map((m, i) => comp(m.nom, m, 'compmaison', i)).join(''), 'livre')}
        <div class="chiffres4">${chiffre('ca', 'bouclier', c.ca.total, 'CA')}${chiffre('passive', 'medaille passi', c.passive.total, 'Perception passive')}</div>
        <div class="droite2">${orne('Points de vie', pv + `<div class="fatigue"><span class="leg">Fatigue</span>${fatigue}</div>`, 'pvs')}<div class="vif2">${chiffre('init', 'medaille initi', S(c.init.total), 'Initiative')}${chiffre('vitesse', 'orne vites', String(c.vitesse.total).replace('.', ',') + ' m', 'Vitesse')}</div></div>
        <div class="sousportrait">${R.peutMonter(p) ? `<div class="monter">${btn('montee', 'Montée de niveau', 'v')}</div>` : ''}${orne('Attaques', att + attSorts || '<p class="vide">Aucune arme en main.</p>', 'attaques')}</div>
      </div>
      <div class="bas deuxcol">${orne('Capacités', blocCapa(p), 'capas')}<div class="pile">${orne('Maîtrises et langues', blocMaitrises(p))}${orne('Repos et compteurs', blocRepos(p), 'repos')}</div></div>
    </div>`;
  }
  /* Inventaire : le mannequin entouré de ses cases. [emplacement, distance au milieu, point visé sur le mannequin]. */
  const GAUCHE = [['tete', 62, [410, 52]], ['epaules', 108, [347, 139]], ['cape', 128, [338, 345]], ['torse', 118, [396, 190]], ['poignets', 126, [342, 265]], ['main1', 132, [334, 318]], ['ceinture1', 116, [386, 287]], ['jambes', 90, [386, 424]]];
  const DROITE = [['cou', 62, [412, 108]], ['distance', 108, [470, 140]], ['main2', 122, [486, 318]], ['anneau1', 132, [492, 330]], ['anneau2', 130, [486, 336]], ['mains', 126, [478, 312]], ['taille', 114, [446, 287]], ['ceinture2', 104, [432, 287]], ['pieds', 90, [434, 553]]];
  const nomPlace = s => s.startsWith('ceinture') ? 'Ceinture' : R.NOM_EMPLACEMENT[s];
  function blocMannequin(p) {
    let traits = '';
    const cote = (l, pas, droite) => l.map(([id, d, [zx, zy]], i) => {
      const o = p.equip?.[id] && R.objet(p, p.equip[id]), prise = id === 'main2' && !o && R.mainPrise(p);
      const y = 4 + i * pas, x = droite ? 410 + d : 220 - d, bord = droite ? x : x + 190;
      traits += `<path data-z="${id}" class="${o ? 'on' : ''}" d="M${bord} ${y + 27}Q${(zx + bord) / 2} ${y + 27} ${zx} ${zy}"/><circle data-z="${id}" class="${o ? 'on' : ''}" cx="${zx}" cy="${zy}" r="3"/>`;
      const dg = o ? Bulle.degats(p, o) : '';
      return `<button class="case ${o ? 'on r-' + (o.rarete || 'commun') : ''} ${prise ? 'prise' : ''}" data-a="slot" data-v="${id}" data-z="${id}" style="--x:${x}px;--y:${y}px">${o ? vignette(o) : ''}<span><small>${nomPlace(id)}</small>${o ? `<b>${h(o.nom)}${o.categorie === 'consommable' ? ' × ' + n(o.qte) : ''}</b>` : prise ? `<b>${h(prise.nom)} (deux mains)</b>` : ''}${dg ? `<em>${h(dg)}</em>` : ''}</span></button>`;
    }).join('');
    const g = cote(GAUCHE, 76, false), d = cote(DROITE, 68, true);
    return `<section class="mannequin"><div class="cases gauche">${g}</div>${Silhouette(p)}<div class="cases droite">${d}</div><svg class="traits" viewBox="0 0 820 620" aria-hidden="true">${traits}</svg></section>`;
  }
  function vueFiche() {
    const p = perso(); if (!p) return introuvable();
    const c = R.calculer(p), o = PAGES.some(x => x[0] === route().sous) ? route().sous : 'principal', large = innerWidth >= 1100, effets = R.pouvoirs(p).length ? blocEffets(p) : '';
    if (Ligne.joueur) ui.moi = p.id;
    const barre = Ligne.joueur ? E.barreJoueur(p) : `<header class="barre">${btn('accueil', '‹', 'mini', '', 'aria-label="Retour"')}<h1>${h(p.nom || 'Sans nom')}</h1>${btn('modifier', 'Modifier')}${btn('des', 'Dés', 'v')}</header>`;
    const onglets = `<nav class="onglets">${PAGES.map(([k, t]) => `<button class="${k === o ? 'on' : ''}" data-a="onglet" data-v="${k}" ${k === o ? 'aria-current="page"' : ''}>${t}${(RUBRIQUE[k] || []).some(r => p[r].some(x => x.nouveau)) ? '<i class="point" role="img" aria-label="nouveau"></i>' : ''}</button>`).join('')}</nav>`;
    const col = l => l.map(x => `<div class="colonne">${x}</div>`).join('');
    const corps = {
      principal: () => planche(p, c),
      inventaire: () => tete(p, c) + blocMannequin(p) + col([blocSac(p, c), effets + (compteursCeinture(p) ? cadre('', `<div class="compteurs">${compteursCeinture(p)}</div>`, 'À la ceinture') : '')]),
      bio: () => col(blocBio(p)), sorts: () => tete(p, c) + col([blocSorts(p, c)]),
    };
    const fiche = `${large ? `<div class="haut">${barre}${onglets}</div>` : barre}<main class="page fiche p-${o} ${large ? 'large' : ''}">${corps[o]()}</main>${large ? '' : onglets}`;
    return Ligne.joueur ? E.avecConnu(p, fiche) : fiche;
  }
  const introuvable = () => `<header class="barre">${btn('accueil', '‹', 'mini')}<h1>Fiche introuvable</h1></header>`;

  /* ---------- Création et modification ---------- */
  // Niveau auquel la classe fait choisir sa sous-classe : celui de la première capacité réservée à une sous-classe.
  const niveauVoie = d => { const l = (d.capacites || []).filter(c => c.sousClasse).map(c => n(c.niveau) || 1); return l.length ? Math.min(...l) : 1; };
  const contexte = () => ({ biblio: D.etat.biblio, classesSort, niveauVoie, copieClasse: b => ({ nom: b.nom, libId: b.id, data: donneesPubliques(b), niveau: 0, de: n(b.de) || 8, sousClasse: '' }) });
  const champVoie = data => champ('ui', 'voie', 'Sous-classe à choisir maintenant', { liste: data.sousClasses.map(x => [x.nom, x.nom]), vide: 'À choisir' });
  const listeCapacites = l => `<div class="liste">${l.map(c => depli('n|' + c.nom, { titre: c.nom, sous: h(c.origine || ''), corps: () => `<p class="nb">${h(c.texte) || 'Pas de description.'}</p>` })).join('')}</div>`;
  /* Fenêtre en plusieurs pages, avec la synthèse en dernière. */
  function diapos(m, pages, sortie, valide, titreValide, pret) {
    const i = Math.min(pages.length - 1, m.page || 0), x = pages[i];
    return `<nav class="etapes" aria-label="Étapes">${pages.map((y, j) => `<button class="${j === i ? 'on' : ''}" data-a="diapo" data-v="${j}" ${j === i ? 'aria-current="step"' : ''} ${pages.slice(0, j).every(z => z.ok) ? '' : 'disabled'}>${y.nom}</button>`).join('')}</nav>
      <div class="diapo">${x.corps()}</div>
      <div class="rang enroule">${i ? btn('diapo', 'Précédent', '', i - 1) : sortie ? btn(sortie, 'Retour') : ''}<span class="g"></span>${i < pages.length - 1 ? btn('diapo', 'Suivant', 'v', i + 1, x.ok ? '' : 'disabled') : btn(valide, titreValide, 'v', '', pret ? '' : 'disabled')}</div>`;
  }
  function section(s) {
    let groupe = null;
    const lignes = s.liste.map(o => {
      const on = s.pris.includes(o.id), titre = o.groupe && o.groupe !== groupe ? `<h4>${h(groupe = o.groupe)}</h4>` : '';
      const corps = o.texte ? () => `<p class="nb">${h(o.texte)}</p>` : null;
      return titre + (corps ? depli(`n|${s.cle}|${o.id}`, { titre: o.nom, action: 'nivchoix', v: s.cle + '~' + o.id, dit: (on ? 'Retirer ' : 'Choisir ') + o.nom, sous: h(o.sous || ''), marque: on ? ' <span class="choisi">✓</span>' : '', corps }).replace('class="ligne depli ', on ? 'class="ligne depli choisi ' : 'class="ligne depli ')
        : `<button class="ligne ${on ? 'choisie' : ''}" data-a="nivchoix" data-v="${h(s.cle + '~' + o.id)}" aria-pressed="${on}"><b>${h(o.nom)}</b>${on ? ' <span class="choisi">✓</span>' : ''}</button>`);
    }).join('');
    return `<h3>${h(s.titre)} <span class="${s.bon ? 'doux' : 'alerte'}">${s.pris.length}/${s.max}</span></h3>${s.aide ? `<p class="petit doux">${h(s.aide)}</p>` : ''}${s.liste.length ? `<div class="liste choixniv" data-s="${h(s.cle)}">${lignes}</div>` : '<p class="petit doux">Rien de disponible dans la bibliothèque.</p>'}`;
  }
  function pagesChoix(g) {
    const choix = g.sections.filter(s => !s.sorts), sorts = g.sections.filter(s => s.sorts), l = [];
    if (choix.length) l.push({ nom: 'Choix', ok: choix.every(s => s.bon), corps: () => choix.map(section).join('') });
    if (sorts.length || g.recus.length) l.push({ nom: 'Sorts', ok: sorts.every(s => s.bon), corps: () => sorts.map(section).join('') + (g.recus.length ? `<h3>Sorts reçus, toujours prêts</h3><p>${h(g.recus.join(', '))}</p>` : '') + (g.introuvables.length ? `<p class="petit doux">Absents de la bibliothèque : ${h(g.introuvables.join(', '))}.</p>` : '') });
    return l;
  }
  /* Synthèse : la fiche avant et après (ou seulement après, à la création). */
  function synthese(a, b) {
    const va = a && R.calculer(a), vb = R.calculer(b);
    const lignes = (p, c) => {
      const i = R.incantation(p, c), s = p.sorts || [], places = Object.entries(p.emplSorts || {}).filter(([, e]) => n(e.max)).map(([k, e]) => `${e.max} de niv. ${k}`).join(', ');
      return [['Classes', (p.classes || []).map(k => `${k.nom} ${k.niveau}${k.sousClasse ? ` (${k.sousClasse})` : ''}`).join(', ')], ['Niveau total', c.niveau], ['Points de vie', c.pvMax.total], ['Classe d’armure', c.ca.total], ['Initiative', S(c.init.total)], ['Bonus de maîtrise', S(c.pb)], ['Perception passive', c.passive.total],
        ...R.CARACS.map(([k, nom]) => [nom, `${c.scores[k]} (${S(c.mods[k])})`]), ['Sauvegardes maîtrisées', R.CARACS.filter(([k]) => c.sauv[k].maitrise).map(([, nom]) => nom).join(', ')],
        ['Compétences maîtrisées', R.COMPETENCES.filter(([k]) => c.comp[k].maitrise).map(([k, nom]) => nom + (c.comp[k].maitrise > 1 ? ' x2' : '')).join(', ')],
        ['Emplacements de sorts', places], ['DD des sorts', i.dd || ''], ['Tours de magie', s.filter(x => !n(x.niveau)).length || ''], ['Sorts', s.filter(x => n(x.niveau)).length || ''], ['Sorts préparés', R.prepares(p) || ''], ...(p.compteurs || []).map(k => [k.nom, n(k.max) || n(k.val)])];
    };
    const apres = lignes(b, vb), avant = a ? new Map(lignes(a, va)) : null;
    const corps = apres.filter(([nom, v]) => v !== '' || avant?.get(nom)).map(([nom, v]) => {
      if (!avant) return `<tr><th>${h(nom)}</th><td>${h(v)}</td></tr>`;
      const x = avant.get(nom) ?? '', change = String(x) !== String(v);
      return `<tr class="${change ? 'change' : ''}"><th>${h(nom)}</th><td>${h(x === '' ? '—' : x)}</td><td>${h(v)}</td></tr>`;
    }).join('');
    const cles = new Set(a ? R.capacites(a).map(c => c.nom) : []), sorts = new Set(a ? (a.sorts || []).map(x => x.nom) : []), perdus = a ? (a.sorts || []).filter(x => !(b.sorts || []).some(y => y.nom === x.nom)).map(x => x.nom) : [];
    const caps = R.capacites(b).map(c => c.nom).filter(x => !cles.has(x)), neufs = (b.sorts || []).map(x => x.nom).filter(x => !sorts.has(x));
    return `<h3>${a ? 'Avant et après' : h(b.nom || 'Sans nom')}</h3>${a ? '' : `<p class="doux">${h([b.race?.nom, b.historique?.nom, b.alignement].filter(Boolean).join(' · '))}</p>`}<table class="synthese">${a ? '<thead><tr><th></th><td>Avant</td><td>Après</td></tr></thead>' : ''}<tbody>${corps}</tbody></table>
      ${caps.length ? `<h3>${a ? 'Capacités gagnées' : 'Capacités'}</h3><p>${h(caps.join(', '))}</p>` : ''}${neufs.length ? `<h3>${a ? 'Sorts gagnés' : 'Sorts'}</h3><p>${h(neufs.join(', '))}</p>` : ''}${perdus.length ? `<h3>Sorts remplacés</h3><p>${h(perdus.join(', '))}</p>` : ''}`;
  }
  /* La fiche que donneront les choix de création. */
  function construire(m) {
    const d = D.copie(m.d), lib = id => D.etat.biblio.find(x => x.id === id);
    const origine = (id, nom) => { const b = id && lib(id); return b ? { nom: b.nom, libId: b.id, data: donneesPubliques(b) } : { nom: nom || '' }; };
    d.race = origine(d.raceId, d.raceNom); d.historique = origine(d.histoId, d.histoNom);
    const { raceId, raceNom, histoId, histoNom, classeNom, de, ...p } = d;
    p.pvMax = 0; p.pv = 0;
    let q = p, g = null;
    if (m.classe) { g = Montee.calculer(p, { idx: 'nouvelle', classe: m.classe, sel: m.sel, asi: '', voie: ui.voie }, contexte()); q = g.q; }
    else { p.classes = [{ nom: classeNom, niveau: 1, de: n(de) || 8, sousClasse: '' }]; p.pvMax = Math.max(1, (n(de) || 8) + R.calculer(p).mods.con); }
    q.pv = R.calculer(q).pvMax.total;
    return { q, g };
  }
  const choixMontee = m => Object.assign(m, { voie: ui.voie, car1: ui.car1, car2: ui.car2, don: ui.don });
  function choixOrigine(p, type, chemin, nom) {
    const v = lire(p, chemin) || {}, l = biblio(type);
    return `<div class="bloc"><label class="champ"><span>${nom}</span><select data-a2="origine" data-type="${type}" data-chemin="${chemin}">${options(l.map(b => [b.id, b.nom]), v.libId, l.length ? 'Texte libre' : 'Texte libre (bibliothèque vide)')}</select></label>
      ${v.libId ? '' : champ('p', chemin + '.nom', 'Nom', { ex: type === 'race' ? 'Orientais' : type === 'classe' ? 'Protecteur' : 'Héritier déchu' })}
      ${v.data?.description ? `<p class="petit doux nb">${h(v.data.description)}</p>` : ''}`;
  }
  function vueCreation() {
    const p = perso(); if (!p) return introuvable();
    const e = Math.min(5, Math.max(1, n(route().sous) || 1)), c = R.calculer(p); let s = '';
    if (e === 1) s = `<div class="tete">${image(p.portrait, p.nom)}<div class="g rang enroule">${btn('portrait', p.portrait ? 'Changer le portrait' : 'Ajouter un portrait', 'v')}${p.portrait ? btn('sansportrait', 'Retirer') : ''}</div></div>
      ${champ('p', 'nom', 'Nom du personnage')}${choixOrigine(p, 'race', 'race', 'Race')}</div>${choixOrigine(p, 'historique', 'historique', 'Historique')}</div>
      <div class="grille">${champ('p', 'alignement', 'Alignement', { ex: 'Loyal bon' })}${champ('p', 'xp', 'Points d’expérience', { num: 1 })}${champ('p', 'vitesse', 'Vitesse en mètres', { num: 1, ex: String(p.race?.data?.vitesse || 9) })}</div>`;
    if (e === 2) s = p.classes.map((k, i) => `${choixOrigine(p, 'classe', 'classes.' + i, i ? 'Classe secondaire' : 'Classe principale')}
        <div class="grille">${k.data?.sousClasses?.length && n(k.niveau) < niveauVoie(k.data) && !k.sousClasse ? `<div class="champ"><span>Sous-classe</span><p class="petit doux" style="min-height:44px;padding-top:12px">Au niveau ${niveauVoie(k.data)}</p></div>` : k.data?.sousClasses?.length ? champ('p', `classes.${i}.sousClasse`, 'Sous-classe', { liste: k.data.sousClasses.map(x => [x.nom, x.nom]), vide: 'À choisir' }) : champ('p', `classes.${i}.sousClasse`, 'Sous-classe', { ex: 'Conseiller' })}${champ('p', `classes.${i}.niveau`, 'Niveau', { num: 1 })}${champ('p', `classes.${i}.de`, 'Dé de vie', { num: 1, liste: [6, 8, 10, 12].map(x => [x, 'd' + x]) })}</div>
        ${i ? `<div>${btn('retireclasse', 'Retirer cette classe', '', i)}</div>` : ''}</div>`).join('') + `<div>${btn('ajouteclasse', 'Ajouter une classe')}</div>
      <div class="bloc"><div class="rang"><div class="g">${champ('p', 'pvMax', 'PV maximum', { num: 1 })}</div>${btn('pvauto', `Mettre ${R.pvConseilles(p)}`, 'v', '', 'style="align-self:end"')}</div><p class="petit doux">Valeur conseillée : dé de vie maximum au niveau 1, moyenne ensuite, plus la Constitution.</p>${c.pvMax.details.length > 1 ? `<p class="petit doux">Avec les bonus : ${c.pvMax.total} PV.</p>` : ''}</div>`;
    if (e === 3) s = `<p class="doux">Entre les scores sans les bonus de race : ils sont ajoutés tout seuls.</p>` + R.CARACS.map(([k, nom]) => { const b = c.scores[k] - n(p.caracs[k]); return `<div class="rang ligne score"><span class="g"><b>${nom}</b>${b ? `<br><span class="petit doux">${S(b)} de bonus, total ${c.scores[k]}</span>` : ''}</span>${btn('carac', '−', 'mini', k + ',-1', `aria-label="${nom} moins 1"`)}<input style="width:50px;padding:4px;text-align:center" inputmode="numeric" aria-label="${nom}" data-r="p" data-b="caracs.${k}" data-t="n" value="${n(p.caracs[k])}">${btn('carac', '+', 'mini', k + ',1', `aria-label="${nom} plus 1"`)}<b class="val" style="min-width:38px">${S(c.mods[k])}</b></div>`; }).join('');
    if (e === 4) {
      const k0 = p.classes[0]?.data, li = k0?.listeComp || [], pris = li.filter(k => n(p.competences[k])).length;
      s = `<h3>Jets de sauvegarde</h3><div class="puces">${R.CARACS.map(([k, nom]) => { const a = c.sauv[k].donnee; return `<button class="puce ${c.sauv[k].maitrise ? 'on' : ''}" data-a="sauv" data-v="${k}" aria-pressed="${c.sauv[k].maitrise}" ${a ? `disabled title="${h(a)}"` : ''}>${nom}</button>`; }).join('')}</div>
        <h3>Compétences</h3><p class="petit doux">Une touche : maîtrisée. Deux : maîtrise doublée. Trois : aucune. En pointillés : donné par la race, la classe ou l’historique.</p>
        ${k0?.choixComp ? `<p>${h(p.classes[0].nom)} : choisis ${n(k0.choixComp)} compétences parmi ${li.map(k => COMP[k]).join(', ')}. <b>${pris} choisie${pris > 1 ? 's' : ''}.</b></p>` : ''}
        <div class="puces">${R.COMPETENCES.map(([k, nom]) => { const m = c.comp[k].maitrise; return `<button class="puce ${m ? 'on' : ''} ${m > 1 ? 'x2' : ''} ${c.comp[k].donnee ? 'donnee' : ''}" ${c.comp[k].donnee ? 'style="border-style:dashed"' : ''} data-a="comp" data-v="${k}" aria-pressed="${!!m}">${nom}${m > 1 ? ' x2' : ''}</button>`; }).join('')}</div>
        <h3>Compétences maison</h3>${p.compsMaison.map((m, i) => `<div class="bloc"><div class="grille">${champ('p', `compsMaison.${i}.nom`, 'Nom', { ex: 'Flûte traversière' })}${champ('p', `compsMaison.${i}.carac`, 'Caractéristique', { liste: R.CARACS })}${champ('p', `compsMaison.${i}.maitrise`, 'Maîtrise', { num: 1, liste: [[0, 'Aucune'], [1, 'Maîtrisée'], [2, 'Doublée']] })}</div><div>${btn('ote', 'Retirer', '', 'p|compsMaison|' + i)}</div></div>`).join('')}<div>${btn('met', 'Ajouter une compétence', '', 'p|compsMaison|comp')}</div>
        <h3>Langues, armes, armures, outils</h3>${R.maitrises(p).filter(m => m.donnee).length ? `<p class="petit doux">Déjà donné : ${R.maitrises(p).filter(m => m.donnee).map(m => h(m.nom)).join(', ')}</p>` : ''}${lignesMaitrises('p', 'maitrises')}`;
    }
    if (e === 5) s = TRAITS.map(([k, nom]) => champ('p', 'traits.' + k, nom, { long: 1 })).join('') + `<div class="rang enroule" style="margin-top:20px">${btn('supprimerperso', 'Supprimer ce personnage', 'r')}</div>`;
    return `<header class="barre">${btn('fiche', '‹', 'mini', '', 'aria-label="Voir la fiche"')}<h1>${h(p.nom || 'Nouveau personnage')}</h1>${btn('fiche', 'Voir la fiche')}</header><main class="page">
      <nav class="etapes" aria-label="Étapes">${ETAPES.map((t, i) => `<button class="${i + 1 === e ? 'on' : ''}" data-a="etape" data-v="${i + 1}" ${i + 1 === e ? 'aria-current="step"' : ''}>${t}</button>`).join('')}</nav>
      <section class="cadre"><div style="display:grid;gap:14px"><h2>${['Identité', 'Classe et points de vie', 'Caractéristiques', 'Maîtrises', 'Personnalité'][e - 1]}</h2>${s}</div></section>
      <div class="rang">${e > 1 ? btn('etape', 'Précédent', '', e - 1) : ''}<span class="g"></span>${e < 5 ? btn('etape', 'Suivant', 'v', e + 1) : btn('fiche', 'Terminer', 'v')}</div></main>`;
  }
  const lignesMaitrises = (r, b) => `${(lire(racine(r), b) || []).map((m, i) => `<div class="rang"><div style="width:122px">${champ(r, `${b}.${i}.type`, 'Type', { liste: ['Langue', 'Arme', 'Armure', 'Outil', 'Autre'].map(x => [x, x]) })}</div><div class="g">${champ(r, `${b}.${i}.nom`, 'Nom')}</div>${btn('ote', '✕', 'mini', `${r}|${b}|${i}`, 'aria-label="Retirer" style="align-self:end"')}</div>`).join('')}<div>${btn('met', 'Ajouter une maîtrise', '', `${r}|${b}|maitrise`)}</div>`;
  const lignesEffets = (r, b) => `<h3>Effets chiffrés</h3><p class="petit doux">Avec une condition, le bonus est rappelé sur la fiche mais jamais ajouté.</p>${(lire(racine(r), b) || []).map((m, i) => `<div class="bloc"><div class="grille">${champ(r, `${b}.${i}.cible`, 'Sur', { liste: R.CIBLES, vide: 'À choisir' })}${m.mode ? '' : champ(r, `${b}.${i}.val`, 'Bonus', { num: 1 })}${champ(r, `${b}.${i}.mode`, 'Donne', { liste: [['avantage', 'Avantage au jet'], ['desavantage', 'Désavantage au jet']], vide: 'Un bonus chiffré' })}</div>${champ(r, `${b}.${i}.condition`, 'Condition (facultatif)', { ex: 'contre les orques' })}<div>${btn('ote', 'Retirer', '', `${r}|${b}|${i}`)}</div></div>`).join('')}<div>${btn('met', 'Ajouter un effet', '', `${r}|${b}|effet`)}</div>`;
  const pucesListe = (b, liste) => `<div class="puces">${liste.map(([k, t]) => { const on = (lire(ui.modale.d, b) || []).includes(k); return `<button class="puce ${on ? 'on' : ''}" data-a="bascule" data-v="${b}|${k}" aria-pressed="${on}">${h(t)}</button>`; }).join('')}</div>`;

  /* ---------- Côté MJ : bibliothèque et personnages ---------- */
  const nbCapa = b => { const k = (b.capacites || []).length; return k + (k > 1 ? ' capacités' : ' capacité'); };
  // La source réunit certaines classes (« Ensorceleur/Sorcelame ») : on les sépare pour le filtre.
  const SORTS_ARTIFICIER = new Set(['aspersion acide', "aspersion d'acide", 'assistance', 'bouffée de poison', 'coup de tonnerre', 'embrasement', 'fouet épineux', 'gelure', 'lumière', 'lumières dansantes', 'main de mage', 'message', 'pierre magique', 'poigne électrique', 'prestidigitation', 'rayon de givre', 'réparation', 'résistance', 'stabilisation', 'trait de feu',
    'absorption des éléments', 'alarme', 'catapulte', 'collet', 'déguisement', 'détection de la magie', 'feuille morte', 'graisse', 'grande foulée', 'identification', 'lueurs féeriques', 'purification de nourriture et d’eau', 'repli expéditif', 'sanctuaire', 'saut', 'simulacre de vie', 'soins',
    'agrandissement/rapetissement', 'aide', 'amélioration de caractéristique', 'arme magique', 'bouche magique', 'corde enchantée', 'écrire dans le ciel', 'flamme éternelle', 'flou', 'invisibilité', 'lévitation', 'métal brûlant', "modification d'apparence", "pattes d'araignée", 'protection contre le poison', 'pyrotechnie', 'restauration partielle', "toile d'araignée", 'verrou magique', 'vision dans le noir', "voir l'invisible",
    'arme élémentaire', 'clignotement', "création de nourriture et d'eau", 'dissipation de la magie', 'flèches enflammées', 'glyphe de protection', 'hâte', "marche sur l'eau", 'protection contre une énergie', 'respiration aquatique', 'retour à la vie', 'serviteur miniature', 'sieste', 'vol'].map(R.normal));
  const CLASSES_SORTS = ['Artificier', 'Barde', 'Clerc', 'Druide', 'Ensorceleur', 'Magicien', 'Paladin', 'Rôdeur', 'Sorcier', 'Ombrelame (roublard)', 'Sorcelame (guerrier)'];
  const classesSort = b => String(b.classes || '').split(/[,/]/).map(x => x.trim()).filter(Boolean).map(x => x === 'Ombrelame' ? 'Ombrelame (roublard)' : x === 'Sorcelame' ? 'Sorcelame (guerrier)' : x).concat(SORTS_ARTIFICIER.has(R.normal(b.nom)) ? ['Artificier'] : []);
  const nivSort = v => n(v) ? 'Niveau ' + n(v) : 'Tour de magie';
  const resume = b => b.type === 'sort' ? [nivSort(b.niveau), b.ecole, b.rituel && 'rituel', b.concentration && 'concentration', classesSort(b).join(', ')].filter(Boolean).join(' · ')
    : b.type === 'capacite' ? b.origine || '' : b.type === 'classe' ? 'd' + (b.de || 8) + ' · ' + nbCapa(b) : b.type === 'race' || b.type === 'historique' ? ((b.capacites || []).length ? nbCapa(b) : '')
    : [(CATS.find(c => c[0] === (b.categorie || 'objet')) || [])[1], n(b.rations) ? rations(b.rations) : '', b.degats, n(b.caBase) && b.categorie !== 'arme' ? 'CA ' + b.caBase : '', n(b.poids) ? kg(b.poids) : ''].filter(Boolean).join(' · ');
  const poignee = '<span class="poignee" aria-hidden="true"></span>';
  const manque = () => ESSAI.filter(e => !D.etat.biblio.some(b => b.type === e.type && b.nom === e.nom));
  const PAR_PAGE = 20;
  function voletBiblio() {
    const q = R.normal(ui.cherche), t = ui.filtre;
    const l = biblio(t).filter(b => (!q || R.normal(b.nom).includes(q) || R.normal(b.aussi).includes(q)) && (t !== 'objet' || ((!ui.cat || (b.categorie || 'objet') === ui.cat) && (!ui.rar || (b.rarete || 'commun') === ui.rar))) && (t !== 'sort' || ((ui.niv === '' || n(b.niveau) === n(ui.niv)) && (!ui.classe || classesSort(b).includes(ui.classe)))));
    if (t === 'sort') l.sort((a, b) => n(a.niveau) - n(b.niveau));
    const filtres = t === 'objet' ? `<div class="rang"><div class="g">${champ('ui', 'cat', 'Catégorie', { liste: CATS, vide: 'Toutes' })}</div><div class="g">${champ('ui', 'rar', 'Rareté', { liste: RARETES, vide: 'Toutes' })}</div></div>`
      : t === 'sort' ? `<div class="rang"><div class="g">${champ('ui', 'classe', 'Classe', { liste: CLASSES_SORTS.map(c => [c, c]), vide: 'Toutes' })}</div><div class="g">${champ('ui', 'niv', 'Niveau', { liste: Array.from({ length: 10 }, (_, i) => [i, nivSort(i)]), vide: 'Tous' })}</div></div>` : '';
    const don = !!Mouvements.LISTE[t];
    // Vingt lignes par page. Une recherche ou un filtre ramène à la première.
    const cle = [t, q, ui.cat, ui.rar, ui.niv, ui.classe].join('|'), pages = Math.max(1, Math.ceil(l.length / PAR_PAGE));
    if (ui.tri !== cle) { ui.tri = cle; ui.page = 1; }
    ui.page = Math.min(pages, Math.max(1, n(ui.page)));
    const debut = (ui.page - 1) * PAR_PAGE, vues = l.slice(debut, debut + PAR_PAGE);
    const fleche = (d, nom, x) => btn('page', nom, '', ui.page + d, `aria-label="${x}" ${ui.page + d < 1 || ui.page + d > pages ? 'disabled' : ''}`);
    const barrePages = milieu => pages > 1 ? `<nav class="rang pages" aria-label="Pages de la bibliothèque">${fleche(-1, '‹ Précédent', 'Page précédente')}<div class="g">${milieu}</div>${fleche(1, 'Suivant ›', 'Page suivante')}</nav>` : '';
    const bornes = i => { const x = l.slice(i * PAR_PAGE, (i + 1) * PAR_PAGE), a = x[0], z = x[x.length - 1]; return `Page ${i + 1} : ${t === 'sort' ? nivSort(a.niveau) + ', ' : ''}${a.nom} à ${t === 'sort' && n(a.niveau) !== n(z.niveau) ? nivSort(z.niveau) + ', ' : ''}${z.nom}`; };
    const haut = pages > 1 ? barrePages(champ('ui', 'page', `${debut + 1} à ${debut + vues.length} sur ${l.length}`, { num: 1, liste: Array.from({ length: pages }, (_, i) => [i + 1, bornes(i)]) })) : '';
    const bas = barrePages(`<p class="doux" style="text-align:center">Page ${ui.page} sur ${pages}</p>`);
    return `<div class="colonne tiroir" id="tiroir">${innerWidth >= 900 ? `<div class="rang tete-tiroir"><h2 class="g">Bibliothèque</h2>${btn('tiroir', 'Replier ›', '', '', 'aria-expanded="true" aria-controls="tiroir"')}</div>` : ''}<div class="puces">${Object.entries(TYPES).map(([k, nom]) => `<button class="puce ${t === k ? 'on' : ''}" data-a="filtre" data-v="${k}" aria-pressed="${t === k}">${nom} (${biblio(k).length})</button>`).join('')}</div>
      <input type="search" placeholder="Rechercher" aria-label="Rechercher" id="cherche" value="${h(ui.cherche)}">${filtres}
      ${don ? `<p class="petit doux">Glisse une ligne sur un personnage. Au doigt, garde appuyé ou attrape les points à gauche.</p>` : '<p class="petit doux">Se choisit dans la fiche, avec le bouton Modifier.</p>'}
      ${haut}<div class="liste">${vues.map(b => `<div class="ligne r-${b.rarete || 'commun'}" ${don ? `data-glisse="b|${b.id}"` : ''}>${don ? poignee : ''}${don ? vignette(b, GENRE[t]) : ''}<button class="g" style="text-align:left;min-height:44px" data-a="edit" data-v="${b.id}"><b>${h(b.nom)}</b>${b.essai ? ' <span class="petit doux">essai</span>' : ''}<br><span class="petit doux">${h(resume(b))}${b.aussi ? `<br>Aussi appelé : ${h(b.aussi)}` : ''}</span></button>${don ? btn('donner', 'Donner', 'v', b.id, `aria-label="Donner : ${h(b.nom)}"`) : ''}</div>`).join('') || `<div class="cadre"><p class="vide">${biblio(t).length ? 'Aucun résultat.' : 'Rien ici pour l’instant.'}</p></div>`}</div>${bas}
      ${cadre('Remplir la bibliothèque', `<p class="petit doux" style="margin-bottom:10px">Importe un tableau (Numbers ou Excel, enregistré en CSV) ou un fichier préparé pour l’app. Le modèle montre les colonnes attendues.</p><div class="rang enroule">${btn('importbiblio', 'Importer une liste')}${btn('modele', 'Télécharger le modèle')}${manque().length ? btn('metessais', 'Charger des éléments d’essai') : ''}${D.etat.biblio.some(b => b.essai) ? btn('oteessais', 'Supprimer les éléments d’essai', 'r') : ''}</div>`)}</div>`;
  }
  const LISTES = [['sac', 'Sac'], ['sorts', 'Sorts'], ['capacites', 'Capacités']];
  // Une carte par personnage, toutes bâties pareil pour comparer d'un coup d'œil. Elle reçoit aussi ce qu'on glisse dessus.
  function carte(p) {
    const c = R.calculer(p), nb = p.sac.length + p.sorts.length + p.capacites.length, o = ui.deplies.has(p.id), nom = h(p.nom || 'Sans nom'), max = c.pvMax.total, temp = n(p.pvTemp);
    const x = (t, v) => `<div><b>${v}</b><span>${t}</span></div>`;
    const niv = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(k => n(p.emplSorts?.[k]?.max));
    const armes = [...new Set(Object.values(p.equip || {}))].map(id => id && R.objet(p, id)).filter(x => x?.categorie === 'arme').map(x => x.nom);
    const etats = [n(p.pv) < 1 && `À terre : ${n(p.mort?.s)} succès, ${n(p.mort?.e)} échec${n(p.mort?.e) > 1 ? 's' : ''}`, n(p.fatigue) && `${picto('epuisement')}Fatigue ${n(p.fatigue)}`, n(p.faim) && `Sans manger : ${jours(p.faim)}`, p.inspiration && 'Inspiration', ...etatsDe(p).map(e => picto(e.id) + h(e.nom))].filter(Boolean);
    return `<section class="carte" data-depot="${p.id}"><button class="rang" style="text-align:left" data-a="ouvrir" data-v="${p.id}" aria-label="Ouvrir la fiche de ${nom}">${image(p.portrait, p.nom)}<span class="g"><b class="nomcarte">${nom}</b><br><span class="petit doux">${h(titreClasses(p) || 'Classe à compléter')}</span></span></button>
      <div class="pvmj"><div class="rang">${btn('pvmj', '−', 'mini', p.id + '|-1', `aria-label="Enlever 1 PV à ${nom}" ${n(p.pv) + temp > 0 ? '' : 'disabled'}`)}<button class="g" data-a="pvde" data-v="${p.id}" aria-label="PV de ${nom} : ${n(p.pv)} sur ${max}. Saisir un montant"><strong>${n(p.pv)}</strong> / ${max}${temp ? ` <span class="temp">+${temp}</span>` : ''}</button>${btn('pvmj', '+', 'mini', p.id + '|1', `aria-label="Ajouter 1 PV à ${nom}" ${n(p.pv) < max ? '' : 'disabled'}`)}</div><i><i style="width:${max ? Math.min(100, n(p.pv) / max * 100) : 0}%"></i></i></div>
      <div class="mesures m4">${x('CA', c.ca.total)}${x('Initiative', S(c.init.total))}${x('Perception', c.passive.total)}${x('Vitesse', String(c.vitesse.total).replace('.', ',') + ' m')}</div>
      <div class="mesures m6">${R.CARACS.map(([k]) => x(k, S(c.mods[k]))).join('')}</div>
      ${etats.length || armes.length ? `<div class="etats">${armes.length ? `<span class="arme">Armé : ${h(armes.join(', '))}</span>` : ''}${etats.map(t => `<span>${t}</span>`).join('')}</div>` : ''}
      <div class="rang"><span class="g petit doux">${niv.length ? `Emplacements de sorts : ${niv.map(k => `niv. ${k} ${R.restants(p, k)}/${n(p.emplSorts[k].max)}`).join(', ')}<br>` : ''}${rations(R.totalRations(p))} dans le sac</span>${btn('etats', 'États', '', p.id, `aria-label="États de ${nom}"`)}${btn('deplie', `${o ? 'Fermer' : 'Contenu'} (${nb})`, '', p.id, `aria-expanded="${o}"`)}</div>
      ${o ? LISTES.filter(([k]) => p[k].length).map(([k, t]) => `<h3>${t}</h3><div class="liste">${p[k].map(x => `<div class="ligne r-${x.rarete || 'commun'}" data-glisse="p|${x.id}|${k}|${p.id}">${poignee}${vignette(x, GENRE[k])}<button class="g" style="text-align:left;min-height:44px" data-a="element" data-v="${x.id}|${k}|${p.id}"><b>${h(x.nom)}</b>${n(x.qte) > 1 ? ' x' + n(x.qte) : ''}${k === 'sac' && porte(p, x) ? ' <span class="petit" style="color:var(--lilas)">porté</span>' : ''}</button></div>`).join('')}</div>`).join('') || '<p class="petit doux">Rien pour l’instant.</p>' : ''}</section>`;
  }
  const nbPrets = () => Ligne.mj ? D.etat.persos.filter(p => D.etat.repos[p.id]).length : 0;
  const voletPersos = () => `<div class="colonne synthese"><div class="rang"><h2 class="g">Personnages</h2>${D.etat.persos.length ? `<span class="doux">${rations(R.rationsGroupe(D.etat.persos))}</span>${btn('reposlong', 'Repos long' + (nbPrets() ? ` (${nbPrets()} prêt${nbPrets() > 1 ? 's' : ''})` : ''))}` : ''}</div>${D.etat.persos.length ? `<div class="cartes">${D.etat.persos.map(carte).join('')}</div>` : `<div class="cadre"><p class="vide">Aucun personnage pour l’instant.</p></div>`}${D.etat.table.length ? `<div class="rang"><h2 class="g">À la table</h2>${btn('videtable', 'Vider')}</div><div class="liste">${lignesTable(20)}</div>` : ''}</div>`;
  /* ---------- Notes de campagne (MJ seulement) ---------- */
  const DOSSIERS = ['Note du groupe', 'Campagne', 'Journal de campagne', 'Quêtes', 'Lieux', 'Factions', 'Objets et indices', 'Règles', 'Livres', 'Cartes', 'PNJ : Uldûn', 'PNJ : Ragnarost', 'PNJ', 'Bestiaire'];
  const dossiers = () => [...new Set([...DOSSIERS, ...D.etat.notes.map(x => x.dossier || 'Livres')])];
  // Titres (#), listes (-) et tableaux (|) ; le reste est du texte.
  function texteNote(t) {
    let s = '', bloc = '', l = [];
    const vider = () => { if (l.length) s += bloc === 'ul' ? `<ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>` : `<div class="deborde"><table>${l.map((r, i) => `<tr>${r.map(c => i ? `<td>${c}</td>` : `<th>${c}</th>`).join('')}</tr>`).join('')}</table></div>`; l = []; bloc = ''; };
    const dans = (b, x) => { if (bloc !== b) vider(); bloc = b; l.push(x); };
    String(t || '').split('\n').forEach(x => {
      if (/^\|.*\|$/.test(x)) return dans('table', x.slice(1, -1).split('|').map(c => h(c.trim())));
      if (/^- /.test(x)) return dans('ul', h(x.slice(2)));
      const ill = x.match(/^!\[(.*)\]\((images\/[\w/.#-]+)\)$/); // illustration : ![légende](adresse)
      if (ill) { vider(); const u = claire(ill[2]); s += `<figure class="figure"><img data-scelle="${h(ill[2])}" ${u ? `src="${h(u)}"` : 'hidden'} alt="${h(ill[1])}"><figcaption>${h(ill[1])}</figcaption></figure>`; return; }
      vider(); if (/^#+ /.test(x)) s += `<h3>${h(x.replace(/^#+ /, ''))}</h3>`; else if (x.trim()) s += `<p>${h(x)}</p>`;
    });
    vider(); return s;
  }
  /* ---------- Bestiaire et compteur de rencontre (MJ seulement) ---------- */
  const combat = x => Bestiaire.dedans([x]).length > 0;
  const mesuresBete = x => { const f = Bestiaire.lire(x); return [f.fp && `Puissance ${f.fp}`, f.ca && `CA ${f.ca}`, f.pv && `${f.pv} PV`].filter(Boolean).join(' · '); };
  function voletBestiaire() {
    const q = Import.plat(ui.cherchebete).trim(), N = Bestiaire.dedans(D.etat.notes).sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
    const ligne = x => `<div class="ligne">${image(x.image, x.titre)}<button class="g" style="text-align:left;min-height:44px" data-a="note" data-v="${h(x.id)}"><b>${h(x.titre)}</b><br><span class="petit doux">${h([q || ui.fp ? Bestiaire.famille(x) : '', mesuresBete(x) || 'Pas de fiche', x.visible && 'Visible par les joueurs'].filter(Boolean).join(' · '))}</span></button>${btn('betemet', 'Ajouter', '', x.id, `aria-label="Ajouter à la rencontre : ${h(x.titre)}"`)}</div>`;
    const fps = [...new Set(N.map(x => Bestiaire.lire(x).fp).filter(Boolean))].sort((a, b) => Bestiaire.valeurFP(a) - Bestiaire.valeurFP(b));
    const vus = N.filter(x => (!ui.fp || Bestiaire.lire(x).fp === ui.fp) && Import.plat(x.titre + ' ' + Bestiaire.famille(x)).includes(q));
    const familles = [...new Set([...Bestiaire.FAMILLES, ...N.map(Bestiaire.famille)])];
    return `<div class="colonne notes"><div class="rang"><h2 class="g">Bestiaire et PNJ</h2>${btn('nouvellebete', 'Nouvelle fiche', 'v')}</div>
      <div class="rang"><input id="cherchebete" class="g" type="search" value="${h(ui.cherchebete)}" placeholder="Chercher une créature ou un PNJ" aria-label="Chercher une créature ou un PNJ" autocomplete="off">${champ('ui', 'fp', 'Puissance', { liste: fps.map(k => [k, k]), vide: 'Toutes' })}</div>
      ${q || ui.fp ? `<p class="petit doux">${vus.length} fiche${vus.length > 1 ? 's' : ''}</p><div class="liste">${vus.map(ligne).join('')}</div>` : familles.map(d => { const l = N.filter(x => Bestiaire.famille(x) === d), o = ui.ouverts.has('bete|' + d); return l.length ? `<section><button class="rang dossier" data-a="famille" data-v="${h(d)}" aria-expanded="${o}"><h3 class="g">${h(d)}</h3><span class="doux">${l.length} ${o ? '▴' : '▾'}</span></button>${o ? `<div class="liste">${l.map(ligne).join('')}</div>` : ''}</section>` : ''; }).join('') || '<p class="vide">Aucune fiche pour l’instant.</p>'}</div>`;
  }
  function voletRencontre() {
    const E = Rencontre.la(), l = Rencontre.ordre(), manque = D.etat.persos.some(p => !E.lignes.some(x => x.perso === p.id)), aLancer = l.some(x => x.note && x.init === null);
    const ligne = x => {
      const p = Rencontre.perso(x); if (x.perso && !p) return '';
      const c = p && R.calculer(p), pv = p ? n(p.pv) : x.pv, max = p ? c.pvMax.total : x.pvMax, ca = p ? c.ca.total : x.ca, nom = h(p ? p.nom || 'Sans nom' : x.nom), ko = max !== null && n(pv) <= 0;
      const etats = p ? etatsDe(p).map(e => h(e.nom)).join(', ') : '';
      return `<div class="ligne ren ${x.id === E.tour ? 'tour' : ''} ${ko ? 'ko' : ''}" ${x.id === E.tour ? 'aria-current="true"' : ''}>
        ${x.init === null ? btn('reninit', 'Init.', '', x.id, `aria-label="Lancer l’initiative : ${nom}"`) : `<input class="reni" inputmode="text" data-ren="${x.id}|init" value="${x.init}" aria-label="Initiative : ${nom}" autocomplete="off">`}
        <div class="g"><button class="renn" data-a="renfiche" data-v="${x.id}"><b>${nom}</b></button><span class="petit doux">${[ca ? 'CA ' + ca : '', ko ? (p ? 'À terre' : 'Hors de combat') : '', etats].filter(Boolean).join(' · ')}</span><input class="renm" data-ren="${x.id}|memo" value="${h(x.memo)}" placeholder="états, concentration…" aria-label="Mémo : ${nom}" autocomplete="off"></div>
        <div class="renpv">${btn('renpv', '−', 'mini', x.id + '|-1', `aria-label="Enlever 1 PV : ${nom}"`)}<label><input inputmode="text" data-ren="${x.id}|pv" value="${pv ?? ''}" placeholder="PV" aria-label="PV de ${nom} : écrire le total, ou +5, -8" autocomplete="off"><span class="petit doux">${max === null ? 'PV' : 'sur ' + max}${p && n(p.pvTemp) ? ` +${n(p.pvTemp)}` : ''}</span></label>${btn('renpv', '+', 'mini', x.id + '|1', `aria-label="Ajouter 1 PV : ${nom}"`)}</div>
        ${btn('renote', '✕', 'mini', x.id, `aria-label="Retirer de la rencontre : ${nom}"`)}</div>`;
    };
    return `<div class="colonne notes rencontre"><div class="rang enroule"><h2 class="g">Rencontre${l.length ? ` <span class="doux">Round ${E.round}</span>` : ''}</h2>${l.length ? btn('rentour', 'Précédent', '', '-1') + btn('rentour', E.tour ? 'Suivant' : 'Commencer', 'v', '1') : ''}</div>
      <div class="rang enroule">${manque ? btn('renpersos', 'Ajouter les personnages') : ''}${btn('volet', 'Ajouter des créatures', '', 'bestiaire')}${aLancer ? btn('renbetes', 'Initiative des créatures') : ''}${l.length ? btn('renfin', 'Terminer', 'r') : ''}</div>
      ${l.length ? `<div class="liste">${l.map(ligne).join('')}</div>` : '<p class="vide">Quand un joueur lance son initiative sur sa fiche, il apparaît ici, à sa place.</p>'}</div>`;
  }
  // Volets du côté MJ. Pour en ajouter un : une ligne ici.
  const VOLETS = [['persos', 'Personnages', voletPersos], ['rencontre', 'Rencontre', voletRencontre], ['bestiaire', 'Bestiaire', voletBestiaire], ['notes', 'Notes', () => voletNotes()]];
  const choixVolet = l => { const la = l.some(([k]) => k === ui.volet) ? ui.volet : 'persos'; return `<div class="puces choixvolet">${l.map(([k, t]) => `<button class="puce g ${la === k ? 'on' : ''}" data-a="volet" data-v="${k}" aria-pressed="${la === k}">${t}</button>`).join('')}</div>`; };
  const boutonVoir = x => btn('montrernote', x.visible ? 'Cacher' : 'Montrer', x.visible ? 'v' : '', x.id, `aria-label="${x.visible ? 'Cacher aux joueurs' : 'Montrer aux joueurs'} : ${h(x.titre)}"`);
  // Accueil d'un joueur : les notes que le MJ a montrées.
  const notesJoueur = () => Ligne.joueur && D.etat.notes.length ? cadre('Notes de campagne', `<div class="liste">${[...D.etat.notes].sort((a, b) => a.titre.localeCompare(b.titre, 'fr')).map(x => `<button class="ligne" data-a="note" data-v="${h(x.id)}">${image(x.image, x.titre)}<b class="g">${h(x.titre)}</b></button>`).join('')}</div>`) : '';
  function voletNotes() {
    const N = D.etat.notes.filter(x => x.dossier !== 'Bestiaire'), q = Import.plat(ui.cherchenote).trim(), ligne = x => `<div class="ligne">${image(x.image, x.titre)}<button class="g" style="text-align:left;min-height:44px" data-a="note" data-v="${h(x.id)}"><b>${h(x.titre)}</b>${q || x.visible ? `<br><span class="petit doux">${[q && h(x.dossier), x.visible && 'Visible par les joueurs'].filter(Boolean).join('. ')}</span>` : ''}</button>${boutonVoir(x)}</div>`;
    const vus = N.filter(x => Import.plat([x.titre, x.dossier, x.texte, x.secret, x.fiche].join(' ')).includes(q));
    return `<div class="colonne notes"><div class="rang"><h2 class="g">Notes de campagne</h2>${btn('editnote', 'Nouvelle note', 'v')}</div>
      <input id="cherchenote" type="search" value="${h(ui.cherchenote)}" placeholder="Chercher dans les notes" aria-label="Chercher dans les notes" autocomplete="off">
      ${q ? `<p class="petit doux">${vus.length} note${vus.length > 1 ? 's' : ''}</p><div class="liste">${vus.map(ligne).join('')}</div>` : dossiers().map(d => { const l = N.filter(x => (x.dossier || 'Livres') === d), o = ui.ouverts.has('notes|' + d); return l.length ? `<section><button class="rang dossier" data-a="dossier" data-v="${h(d)}" aria-expanded="${o}"><h3 class="g">${h(d)}</h3><span class="doux">${l.length} ${o ? '▴' : '▾'}</span></button>${o ? `<div class="liste">${l.map(ligne).join('')}</div>` : ''}</section>` : ''; }).join('') || '<p class="vide">Aucune note pour l’instant.</p>'}</div>`;
  }
  function vueBiblio() {
    const large = innerWidth >= 900, d = Mouvements.dernier, ferme = D.etat.tiroirFerme;
    return `<header class="barre">${btn('accueil', '‹', 'mini', '', 'aria-label="Retour"')}<h1>Préparer</h1>${btn('annuler', 'Annuler', '', '', d ? `title="${h(d)}"` : 'disabled')}${btn('edit', 'Créer', 'v')}</header>
      ${large ? `<main class="page mj ${ferme ? 'ferme' : ''}"><div class="centre">${choixVolet(VOLETS)}${(VOLETS.find(v => v[0] === ui.volet) || VOLETS[0])[2]()}</div>${ferme ? '<button class="languette" data-a="tiroir" aria-expanded="false"><span>‹ Bibliothèque</span></button>' : voletBiblio()}</main>` : `<main class="page">${choixVolet([...VOLETS, ['biblio', 'Bibliothèque']])}${ui.volet === 'biblio' ? voletBiblio() : (VOLETS.find(v => v[0] === ui.volet) || VOLETS[0])[2]()}</main>`}`;
  }
  function lignesPouvoirs(d) {
    const sorts = D.etat.biblio.filter(b => b.type === 'sort').map(b => [b.nom, b.nom]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
    return `<h3>Effets quand il est porté</h3><p class="petit doux">Ils apparaissent sur la fiche dès que l’objet est équipé. Un effet peut donner un sort.</p>${(d.pouvoirs || []).map((k, i) => { if (!k.sorts?.length) k.sorts = [{ nom: '' }]; return `<div class="bloc">${champ('d', `pouvoirs.${i}.nom`, 'Nom', { ex: 'Résistance au feu' })}${champ('d', `pouvoirs.${i}.texte`, 'Texte', { long: 1 })}${k.sorts.map((s, j) => `<div class="grille">${champ('d', `pouvoirs.${i}.sorts.${j}.nom`, 'Sort donné', { liste: sorts, vide: 'Aucun' })}${s.nom ? champ('d', `pouvoirs.${i}.sorts.${j}.usage`, 'Fréquence', { ex: 'à volonté' }) + champ('d', `pouvoirs.${i}.sorts.${j}.dd`, 'DD de l’objet', { num: 1, ex: 'Celui du personnage' }) : ''}</div>`).join('')}<div>${btn('ote', 'Retirer cet effet', '', 'd|pouvoirs|' + i)}</div></div>`; }).join('')}<div>${btn('met', 'Ajouter un effet', '', 'd|pouvoirs|pouvoir')}</div>`;
  }
  function formulaire(d) {
    const caps = () => `<h3>Capacités</h3>${(d.capacites || []).map((k, i) => `<div class="bloc"><div class="grille">${champ('d', `capacites.${i}.nom`, 'Nom')}${d.type === 'classe' ? champ('d', `capacites.${i}.niveau`, 'Au niveau', { num: 1 }) + ((d.sousClasses || []).length ? champ('d', `capacites.${i}.sousClasse`, 'Réservée à', { liste: d.sousClasses.map(x => [x.nom, x.nom]), vide: 'Toute la classe' }) : '') : ''}</div>${champ('d', `capacites.${i}.texte`, 'Texte', { long: 1 })}<details><summary style="min-height:44px;padding-top:10px">Effets chiffrés (${(k.effets || []).length})</summary><div style="display:grid;gap:10px">${lignesEffets('d', `capacites.${i}.effets`)}</div></details><div>${btn('ote', 'Retirer cette capacité', '', 'd|capacites|' + i)}</div></div>`).join('')}<div>${btn('met', 'Ajouter une capacité', '', 'd|capacites|capacite')}</div>`;
    let s = champ('d', 'nom', 'Nom');
    if (d.type === 'objet') s = `${grande(d)}<div class="rang enroule">${btn('imageobjet', Images.sienne(d) ? 'Changer l’image' : 'Choisir une image')}${Images.sienne(d) ? btn('sansimage', 'Image basique') : ''}</div>` + s;
    if (d.type === 'objet') {
      const arme = d.categorie === 'arme', prot = d.categorie === 'armure' || d.categorie === 'bouclier';
      s += `<div class="grille">${champ('d', 'categorie', 'Catégorie', { liste: CATS })}${champ('d', 'rarete', 'Rareté', { liste: RARETES })}${champ('d', 'poids', 'Poids (kg)', { num: 1 })}${champ('d', 'prix', 'Prix', { ex: '15 po' })}</div>
        <h3>Se porte sur</h3>${pucesListe('emplacements', PLACES)}`;
      if (arme) s += `<h3>Arme</h3><div class="grille">${champ('d', 'degats', 'Dégâts', { ex: '1d8' })}${champ('d', 'degats2', 'Dégâts à deux mains', { ex: '1d10' })}${champ('d', 'typeDegats', 'Type', { ex: 'tranchants' })}${champ('d', 'magie', 'Bonus magique', { num: 1, ex: '0' })}${champ('d', 'portee', 'Portée', { ex: '6/18 m' })}${champ('d', 'classeArme', 'Groupe', { liste: [['Armes courantes', 'Courante'], ['Armes de guerre', 'De guerre']], vide: 'Aucun' })}${champ('d', 'famille', 'Maîtrise demandée', { ex: 'Épées longues' })}${champ('d', 'maitrise', 'Maîtrisée', { liste: [['oui', 'Toujours'], ['non', 'Jamais']], vide: 'Selon le personnage' })}</div><div class="grille">${coche('d', 'finesse', 'Finesse')}${coche('d', 'deuxMains', 'À deux mains')}${coche('d', 'distance', 'À distance')}${coche('d', 'lancer', 'Lancer')}</div>`;
      if (prot) s += `<div class="grille">${champ('d', 'caBase', d.categorie === 'bouclier' ? 'Bonus de CA' : 'CA de base (torse)', { num: 1 })}${d.categorie === 'armure' ? champ('d', 'typeArmure', 'Type', { liste: [['legere', 'Légère'], ['intermediaire', 'Intermédiaire'], ['lourde', 'Lourde']], vide: 'Pièce simple' }) : ''}</div>`;
      if (d.categorie === 'consommable') s += champ('d', 'soin', 'PV rendus', { ex: '2d4+2' });
      if (d.categorie === 'nourriture') s += champ('d', 'rations', 'Rations (1 = un repos long pour un personnage)', { num: 1, ex: '0,25' }) + champ('d', 'soin', 'PV rendus', { ex: '1d4' });
      s += champ('d', 'description', 'Description', { long: 1 }) + champ('d', 'lien', 'Lien magique (vide : aucun)', { ex: 'nécessite un lien' }) + lignesPouvoirs(d) + lignesEffets('d', 'effets') + coche('d', 'passif', 'Agit dès qu’il est dans le sac') + (ui.modale.sac ? '' : champ('d', 'noteMJ', 'Note secrète du MJ', { long: 1 }));
    } else if (d.type === 'capacite') s += champ('d', 'origine', 'Origine', { ex: 'Don, Classe, Race...' }) + champ('d', 'texte', 'Texte', { long: 1 }) + lignesEffets('d', 'effets') + (ui.modale.sac ? '' : champ('d', 'noteMJ', 'Note secrète du MJ', { long: 1 }));
    else if (d.type === 'sort') s += `<div class="grille">${champ('d', 'niveau', 'Niveau', { num: 1, liste: Array.from({ length: 10 }, (_, i) => [i, nivSort(i)]) })}${champ('d', 'ecole', 'École', { ex: 'Évocation' })}${champ('d', 'incantation', 'Temps d’incantation', { ex: '1 action' })}${champ('d', 'portee', 'Portée', { ex: '36 m' })}${champ('d', 'composantes', 'Composantes', { ex: 'V, S, M' })}${champ('d', 'duree', 'Durée', { ex: 'Instantanée' })}${champ('d', 'sauvegarde', 'Sauvegarde demandée', { liste: R.CARACS, vide: 'Aucune' })}${champ('d', 'degats', 'Dés', { ex: '8d6' })}${champ('d', 'typeDegats', 'Dégâts ou soins', { ex: 'feu' })}${champ('d', 'parNiveau', 'Dés en plus par niveau', { ex: '1d6' })}${champ('d', 'classes', 'Classes', { ex: 'Barde, Druide' })}</div>
      <div class="grille">${coche('d', 'rituel', 'Rituel')}${coche('d', 'concentration', 'Concentration')}${coche('d', 'attaque', 'Jet d’attaque')}${coche('d', 'ajouteMod', 'Ajoute le modificateur aux dés')}</div>${champ('d', 'description', 'Description', { long: 1 })}${ui.modale.sac ? '' : champ('d', 'noteMJ', 'Note secrète du MJ', { long: 1 })}`;
    else {
      s += champ('d', 'description', 'Description', { long: 1 });
      if (d.type === 'race') s += champ('d', 'vitesse', 'Vitesse (m)', { num: 1, ex: '9' });
      if (d.type === 'classe') s += champ('d', 'de', 'Dé de vie', { num: 1, liste: [6, 8, 10, 12].map(x => [x, 'd' + x]) }) + champ('d', 'incantation', 'Caractéristique d’incantation', { liste: R.CARACS, vide: 'Pas de sorts' }) + `<h3>Sauvegardes maîtrisées</h3>${pucesListe('sauvegardes', R.CARACS)}<h3>Compétences au choix</h3>${champ('d', 'choixComp', 'Nombre à choisir', { num: 1 })}${pucesListe('listeComp', R.COMPETENCES)}
        <h3>Sous-classes</h3>${(d.sousClasses || []).map((x, i) => `<div class="rang"><div class="g">${champ('d', `sousClasses.${i}.nom`, 'Nom')}</div>${btn('ote', '✕', 'mini', 'd|sousClasses|' + i, 'aria-label="Retirer" style="align-self:end"')}</div>`).join('')}<div>${btn('met', 'Ajouter une sous-classe', '', 'd|sousClasses|sousClasse')}</div>`;
      s += `<h3>Compétences données d’office</h3>${pucesListe('competences', R.COMPETENCES)}<h3>Langues, armes, armures, outils</h3>${lignesMaitrises('d', 'maitrises')}${caps()}` + (d.type === 'classe' ? '' : lignesEffets('d', 'effets'));
    }
    return s;
  }

  /* ---------- Fenêtres ---------- */
  const infosObjet = o => [o.genre || (CATS.find(c => c[0] === o.categorie) || [])[1], (RARETES.find(r => r[0] === o.rarete) || [])[1], n(o.rations) ? rations(o.rations) : '', n(o.poids) ? kg(o.poids) : '', o.prix].filter(Boolean).join(' · ');
  const degatsObjet = o => o.degats ? `${o.degats}${o.degats2 ? ' (' + o.degats2 + ' à deux mains)' : ''} ${o.typeDegats || ''}`.trim() : '';
  function corpsObjet(p, o) {
    const prise = R.mainPrise(p), pris = prise && prise.id !== o.id;
    const lieux = R.EMPLACEMENTS.filter(([s]) => R.peutAller(o, s) && !(s === 'main2' && (pris || o.deuxMains))), bloque = pris && R.peutAller(o, 'main2') && !porte(p, o);
    return `${grande(o)}<p class="doux">${h(infosObjet(o))}</p>
      <div class="resume">${Bulle.html(p, o, true)}</div>
      ${o.lien ? `<p class="doux">Cet objet ${h(o.lien)}.</p>` : ''}${o.passif ? '<p class="doux">Agit dès qu’il est dans le sac.</p>' : ''}
      ${o.categorie === 'arme' && o.deuxMains ? '<p class="doux">Se tient à deux mains : pas de bouclier avec.</p>' : ''}${bloque ? `<p class="doux">Main secondaire prise : ${h(prise.nom)} se tient à deux mains.</p>` : ''}
      <div class="rang"><span class="g">Quantité</span>${btn('qte', '−', 'mini', o.id + '|-1', `aria-label="Moins" ${n(o.qte) <= 1 ? 'disabled' : ''}`)}<b>${n(o.qte)}</b>${Ligne.joueur ? '' : btn('qte', '+', 'mini', o.id + '|1', 'aria-label="Plus"')}</div>
      <div class="rang enroule">${['consommable', 'nourriture'].includes(o.categorie) ? btn('utiliser', o.categorie === 'nourriture' ? 'Manger' : 'Utiliser', 'v', o.id) : ''}${porte(p, o) ? btn('retirer', 'Retirer', 'v', o.id) : lieux.map(([s, t]) => btn('equiper', 'Équiper : ' + t + (s === 'anneau1' ? ' 1' : s === 'anneau2' ? ' 2' : ''), 'v', o.id + '|' + s)).join('')}</div>
      <div class="rang enroule">${tous().length > 1 ? btn('offre', 'Donner à…', '', o.id) : ''}${Ligne.joueur ? '' : btn('editobjet', 'Modifier (MJ)', '', o.id)}${btn('jeter', 'Jeter', 'r', o.id)}</div>`;
  }
  const F = {
    tabtexte(m) {
      const r = m.genre === 'repere';
      return [m.neuf ? (r ? 'Nouveau repère' : 'Nouveau texte') : (r ? 'Repère' : 'Texte'), `${champ('d', 'texte', r ? 'Nom du lieu' : 'Texte', r ? {} : { long: 1 })}${r ? '' : champ('d', 's', 'Taille', { liste: [['14', 'Petit'], ['19', 'Moyen'], ['28', 'Grand']] })}
        <div class="puces">${Tableau.COULEURS.map(([k, nom, c]) => `<button class="pastille ${m.d.c === k ? 'on' : ''}" style="--c:${c}" data-a="tabtextecouleur" data-v="${k}" aria-label="${nom}" aria-pressed="${m.d.c === k}"></button>`).join('')}</div>
        <div class="rang enroule">${m.neuf ? '' : btn('tabote', 'Effacer', 'r')}<span class="g"></span>${btn('fermer', 'Annuler')}${btn('tabgarde', 'Enregistrer', 'v')}</div>`];
    },
    note(m) {
      const x = D.etat.notes.find(y => y.id === m.id); if (!x) return ['Note', '<p class="vide">Cette note n’est plus là.</p>'];
      const part = (titre, v) => v ? `${titre ? `<h3 class="partnote">${titre}</h3>` : ''}<div class="textenote">${texteNote(v)}</div>` : '';
      const bete = !Ligne.joueur && combat(x), fiche = bete && Bestiaire.lire(x).lisible;
      return [h(x.titre), `${x.image ? `<img class="imagenote ${bete ? 'bete' : ''}" data-scelle="${h(x.image)}" ${claire(x.image) ? `src="${h(claire(x.image))}"` : 'hidden'} alt="">` : ''}<p class="petit doux">${h(x.dossier)}</p>${Ligne.joueur ? '' : `<div class="rang"><span class="g">${x.visible ? 'Visible par les joueurs' : 'Cachée aux joueurs'}<br><span class="petit doux">${x.texte ? 'Ils voient le titre, l’image et le texte.' : x.image ? 'Ils ne voient que le titre et l’image : le champ Texte est vide.' : 'Ils ne voient que le titre : il n’y a ni texte, ni image.'} Jamais les notes du MJ ni la fiche.</span></span>${boutonVoir(x)}</div>`}
        ${bete ? `<div class="rang enroule">${btn('beteinit', 'Initiative', 'v', x.id)}${btn('betemet', 'Ajouter à la rencontre', '', x.id)}</div>` : ''}
        ${(fiche ? Bestiaire.fiche(x) : '') + part(Ligne.joueur ? '' : 'Texte', x.texte) + part('Notes du MJ', fiche && !x.fiche ? '' : x.secret) + (fiche ? '' : part('Fiche', x.fiche)) || (Ligne.joueur ? '' : '<p class="vide">Pas de texte dans cette note.</p>')}${Ligne.joueur ? '' : `<div class="rang enroule">${btn('editnote', 'Modifier', '', x.id)}${btn('supprimernote', 'Supprimer', 'r', x.id)}</div>`}`];
    },
    editnote(m) {
      return [m.id ? 'Modifier la note' : 'Nouvelle note', `${champ('d', 'titre', 'Titre')}${champ('d', 'dossier', 'Dossier', { liste: dossiers().map(d => [d, d]) })}${m.d.dossier === 'Bestiaire' ? champ('d', 'famille', 'Famille', { liste: [...new Set([...Bestiaire.FAMILLES, m.d.famille].filter(f => f && f !== 'PNJ'))].map(f => [f, f]), vide: 'Aucune' }) : m.d.dossier === 'Cartes' ? '' : champ('d', 'plan', 'Plan à ouvrir depuis ce lieu', { liste: D.etat.notes.filter(x => x.dossier === 'Cartes' && x.image).map(x => [x.id, x.titre]), vide: 'Aucun' })}${champ('d', 'texte', 'Texte', { long: 1 })}${champ('d', 'secret', 'Notes du MJ', { long: 1 })}${champ('d', 'fiche', 'Fiche', { long: 1 })}${String(m.d.fiche || '').trim() ? '' : `<div>${btn('modelefiche', 'Partir d’un modèle de fiche')}</div>`}
        <p class="petit doux">Un # en début de ligne fait un titre, un tiret fait une liste.</p><div class="rang fin">${btn('fermer', 'Annuler')}${btn('gardernote', 'Enregistrer', 'v')}</div>`];
    },
    montee(m) {
      const p = perso(), ctx = contexte();
      if (m.idx === undefined) {
        const scores = R.calculer(p).scores, total = p.classes.reduce((t, k) => t + n(k.niveau), 0), actuelles = p.classes.map(k => k.nom);
        const apercu = i => { const g = Montee.calculer(p, { idx: i, sel: {}, asi: '' }, ctx); return [...g.caps.map(c => c.nom), ...g.sections.filter(x => x.nb).map(x => x.titre), g.asiOfferte && g.k.data ? 'Amélioration de caractéristiques' : '', g.voie ? 'Sous-classe' : ''].filter(Boolean).join(' · '); };
        const nouvelle = ui.nouvelle && biblio('classe').find(b => b.id === ui.nouvelle), manque = nouvelle ? Montee.manquePrereq([...actuelles, nouvelle.nom], scores) : [];
        return ['Montée de niveau', total >= 20 ? '<p>Niveau 20 : le maximum est atteint.</p>' : `<p class="petit doux">Quelle classe monte d’un niveau ?</p><div class="liste">${p.classes.map((k, i) => `<button class="ligne choixclasse" data-a="nivclasse" data-v="${i}"><b>${h(k.nom || 'Classe sans nom')}</b> <span class="doux">niveau ${n(k.niveau)} → ${n(k.niveau) + 1}</span><span class="petit doux">${h(apercu(i))}</span></button>`).join('')}</div>
          ${champ('ui', 'nouvelle', 'Ou commencer une nouvelle classe', { liste: biblio('classe').filter(b => !p.classes.some(k => k.libId === b.id || k.nom === b.nom)).map(b => [b.id, b.nom]), vide: 'Aucune' })}
          ${manque.length ? `<p class="alerte">Prérequis du multiclassage non remplis : ${h(manque.join(', '))}.</p>${champ('ui', 'derogation', 'Le MJ l’autorise quand même', { liste: [['oui', 'Oui']], vide: 'Non' })}` : ''}
          ${nouvelle ? `<div>${btn('nivclasse', 'Continuer', 'v', 'nouvelle', manque.length && !ui.derogation ? 'disabled' : '')}</div>` : ''}`];
      }
      const g = Montee.calculer(p, choixMontee(m), ctx), k = g.k, data = k.data || {}, asiOk = !g.manque.includes('Caractéristiques ou don');
      const pages = [{ nom: 'Niveau', ok: !g.voie || !!ui.voie, corps: () => `${g.voie ? champVoie(data) : ''}
        <h3>Points de vie</h3><div class="puces"><button class="puce ${m.de ? '' : 'on'}" data-a="nivpv" data-v="moy" aria-pressed="${!m.de}">Moyenne : ${g.moyenne}</button><button class="puce ${m.de ? 'on' : ''}" data-a="nivpv" data-v="de" aria-pressed="${!!m.de}">${m.de ? `Dé : ${m.de}` : `Lancer 1d${g.faces}`}</button></div><p class="petit doux">Gain : +${g.pv} PV (Constitution comprise).</p>
        <h3>Nouvelles capacités</h3>${g.caps.length ? listeCapacites(g.caps) : `<p class="petit doux">${k.data ? 'Aucune à ce niveau.' : 'Classe maison : ajoute ses capacités depuis la bibliothèque, en attendant le livre.'}</p>`}` }];
      if (g.asiOfferte) pages.push({ nom: 'Caracs', ok: asiOk, corps: () => {
        const caracs = R.CARACS.map(([c, nom]) => [c, `${nom} (${g.avant.scores[c]})`]);
        return `<h3>Amélioration de caractéristiques</h3>${data.ameliorations ? '' : '<p class="petit doux">Seulement si ton livre l’accorde à ce niveau.</p>'}<div class="puces">${[['', 'Plus tard'], ['deux', '+2 à une'], ['un', '+1 à deux'], ['don', 'Un don']].map(([v, t]) => `<button class="puce ${m.asi === v ? 'on' : ''}" data-a="nivasi" data-v="${v}" aria-pressed="${m.asi === v}">${t}</button>`).join('')}</div>
          ${m.asi === 'deux' || m.asi === 'un' ? champ('ui', 'car1', 'Caractéristique', { liste: caracs, vide: 'À choisir' }) : ''}${m.asi === 'un' ? champ('ui', 'car2', 'Deuxième caractéristique', { liste: caracs, vide: 'À choisir' }) : ''}${m.asi === 'don' ? champ('ui', 'don', 'Don', { liste: biblio('capacite').filter(b => b.origine === 'Don').map(b => [b.id, b.nom]), vide: 'À choisir' }) : ''}`; } });
      pages.push(...pagesChoix(g));
      pages.push({ nom: 'Synthèse', ok: g.pret, corps: () => `${g.pret ? '' : `<p class="alerte">Reste à choisir : ${h(g.manque.join(', '))}.</p>`}${synthese(p, g.q)}` });
      return [`${h(k.nom || 'Classe')} : niveau ${n(k.niveau)}`, diapos(m, pages, 'nivretour', 'nivvalide', 'Valider le niveau', g.pret)];
    },
    creation(m) {
      const d = m.d, { q, g } = construire(m), lib = !!m.classe, data = g?.k.data, c = R.calculer(q);
      const texte = id => { const b = id && D.etat.biblio.find(x => x.id === id); return b?.description ? `<p class="petit doux nb">${h(b.description)}</p>` : ''; };
      const liste = t => biblio(t).map(b => [b.id, b.nom]);
      const cd = biblio('classe').find(b => b.id === m.classe), nbComp = n(cd?.choixComp), prises = (cd?.listeComp || []).filter(k => n(d.competences[k])).length;
      const pages = [
        { nom: 'Identité', ok: !!d.nom.trim(), corps: () => `${champ('d', 'nom', 'Nom du personnage')}${champ('d', 'raceId', 'Race', { liste: liste('race'), vide: 'Race maison (texte libre)' })}${d.raceId ? texte(d.raceId) : champ('d', 'raceNom', 'Nom de la race', { ex: 'Orientais' })}
          ${champ('d', 'histoId', 'Historique', { liste: liste('historique'), vide: 'Historique maison (texte libre)' })}${d.histoId ? texte(d.histoId) : champ('d', 'histoNom', 'Nom de l’historique', { ex: 'Héritier déchu' })}${champ('d', 'alignement', 'Alignement', { ex: 'Loyal bon' })}` },
        { nom: 'Classe', ok: (lib && !(g?.voie && !ui.voie)) || (!lib && !!d.classeNom.trim()), corps: () => `<div class="puces">${biblio('classe').map(b => `<button class="puce ${m.classe === b.id ? 'on' : ''}" data-a="crclasse" data-v="${b.id}" aria-pressed="${m.classe === b.id}">${h(b.nom)}</button>`).join('')}<button class="puce ${lib ? '' : 'on'}" data-a="crclasse" data-v="">Classe maison</button></div>
          ${lib ? `${texte(m.classe)}${g.voie ? champVoie(data) : ''}<h3>Au niveau 1</h3>${listeCapacites(g.caps.filter(x => /^Classe/.test(x.origine || '')))}` : `${champ('d', 'classeNom', 'Nom de la classe', { ex: 'Protecteur' })}${champ('d', 'de', 'Dé de vie', { num: 1, liste: [[6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']] })}`}` },
        { nom: 'Caracs', ok: true, corps: () => `<p class="petit doux">Scores sans les bonus de race : ils sont ajoutés tout seuls.</p>${R.CARACS.map(([k, nom]) => `<div class="rang ligne score"><span class="g"><b>${nom}</b>${c.scores[k] !== n(d.caracs[k]) ? `<br><span class="petit doux">total ${c.scores[k]} (${S(c.mods[k])})</span>` : `<br><span class="petit doux">${S(c.mods[k])}</span>`}</span>${btn('crcarac', '−', 'mini', k + ',-1', `aria-label="${nom} moins 1"`)}<b class="val">${n(d.caracs[k])}</b>${btn('crcarac', '+', 'mini', k + ',1', `aria-label="${nom} plus 1"`)}</div>`).join('')}` },
        { nom: 'Compétences', ok: !nbComp || prises >= Math.min(nbComp, cd.listeComp.filter(k => !c.comp[k].donnee).length), corps: () => {
          const l = cd ? R.COMPETENCES.filter(([k]) => cd.listeComp?.includes(k) || c.comp[k].donnee) : R.COMPETENCES;
          return `${nbComp ? `<p>Choisis ${nbComp} compétences. <b>${prises}/${nbComp}</b></p><p class="petit doux">En pointillés : déjà donné par la race ou l’historique.</p>` : '<p class="petit doux">Touche les compétences maîtrisées.</p>'}<div class="puces">${l.map(([k, nom]) => { const don = c.comp[k].donnee, on = don || n(d.competences[k]); return `<button class="puce ${on ? 'on' : ''}" ${don ? 'disabled' : ''} data-a="crcomp" data-v="${k}" aria-pressed="${!!on}">${nom}</button>`; }).join('')}</div>`; } },
        ...(lib ? pagesChoix(g) : []),
        { nom: 'Histoire', ok: true, corps: () => TRAITS.map(([k, nom]) => champ('d', 'traits.' + k, nom, { long: 1 })).join('') },
      ];
      const pret = pages.every(x => x.ok) && (!g || g.pret);
      pages.push({ nom: 'Synthèse', ok: pret, corps: () => `${pret ? '' : `<p class="alerte">Reste à compléter : ${h([...pages.filter(x => !x.ok && x.nom !== 'Synthèse').map(x => x.nom), ...(g?.manque || [])].join(', '))}.</p>`}${synthese(null, q)}<p class="petit doux">Pour commencer à un niveau plus haut, utilise ensuite « Montée de niveau » sur la fiche.</p>` });
      return ['Nouveau personnage', diapos(m, pages, '', 'crvalide', 'Créer le personnage', pret) + `<div>${btn('crmain', 'Remplir la fiche à la main')}</div>`];
    },
    etats() {
      const p = perso();
      return ['États de ' + h(p.nom || 'Sans nom'), `<div class="puces">${ETATS.map(e => { const on = (p.etats || []).includes(e.id); return `<button class="puce ${on ? 'on' : ''}" data-a="etat" data-v="${e.id}" aria-pressed="${on}">${picto(e.id)}${h(e.nom)}</button>`; }).join('')}</div>`];
    },
    dormir() {
      const p = perso(), on = !!D.etat.repos[p?.id];
      return ['Repos long', `<p>Dis que ${h(p?.nom || 'ton personnage')} est prêt à dormir. Quand tout le monde l’est, le MJ partage les provisions et termine le repos.</p>
        <div class="liste">${tous().map(q => `<div class="ligne">${image(q.portrait, q.nom)}<b class="g">${h(q.nom || 'Sans nom')}</b><span class="${D.etat.repos[q.id] ? '' : 'doux'}">${D.etat.repos[q.id] ? 'Prêt' : 'Pas prêt'}</span></div>`).join('')}</div><div>${btn('dors', on ? 'Finalement, pas prêt' : 'Je suis prêt', on ? '' : 'v')}</div>`];
    },
    lien() { return ['Rejoindre une table', `<p>Écris le code que le MJ t’a donné, ou colle son lien.</p><label class="champ"><span>Code ou lien</span><input id="lien" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="K7MP-X2QD"></label><div class="rang fin">${btn('lireLien', 'Continuer', 'v')}</div>`]; },
    rejoindre(m) {
      return ['Rejoindre la table', `<p>Cet appareil va recevoir ${D.etat.persos.length ? 'les fiches de la table. Celles qui sont ici seront mises de côté.' : 'ta fiche.'}</p>${m.erreur ? `<p class="baisse">${h(m.erreur)}</p>` : ''}<div class="rang fin">${btn('fermer', 'Annuler')}${btn('rejoins', m.attente ? 'Un instant…' : 'Rejoindre', 'v', '', m.attente ? 'disabled' : '')}</div>`];
    },
    relier(m) {
      return ['Relier la table', `<p>À faire une seule fois, sur ton Mac.</p>
        <h3>1. Copie le script</h3><p class="petit doux">Il prépare la base et ses protections. Il ne contient aucun mot de passe.</p><div>${btn('copiescript', m.copie ? 'Copié' : 'Copier le script', 'v')}</div>
        <h3>2. Colle-le dans Supabase</h3><p class="petit doux">La page s’ouvre sur l’éditeur. Colle, puis clique sur Run.</p><div><a class="btn" style="display:inline-flex;align-items:center" href="https://supabase.com/dashboard/project/ihknwmcoptddqfitiwyu/sql/new" target="_blank" rel="noopener">Ouvrir Supabase</a></div>
        <h3>3. Vérifie</h3><p class="petit doux">Tes fiches et ta bibliothèque partent alors sur la table.</p><div>${btn('verifier', m.attente ? 'Envoi en cours…' : 'Vérifier', 'v', '', m.attente ? 'disabled' : '')}</div>${m.erreur ? `<p class="baisse">${h(m.erreur)}</p>` : ''}`];
    },
    joueurs(m) {
      const la = x => x.vu && Date.now() - new Date(x.vu) < 90000, P = D.etat.persos, siens = x => P.filter(p => (x.fiches || []).includes(p.id)), libres = P.filter(p => !Ligne.membres.some(x => (x.fiches || []).includes(p.id)));
      const etat = x => !x.vu ? 'Pas encore venu' : la(x) ? 'En ligne' : 'Vu le ' + new Date(x.vu).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      const joueur = x => { const l = siens(x), nom = l.map(p => p.nom || 'Sans nom').join(' et ') || x.nom || 'Nouveau joueur'; return `<div class="bloc"><div class="rang">${l[0] ? image(l[0].portrait, l[0].nom) : ''}<span class="g"><b>${h(nom)}</b><br><span class="petit doux">${etat(x)}</span></span></div><div class="puces" role="group" aria-label="Personnages de ce joueur">${P.map(p => { const on = l.includes(p); return `<button class="puce ${on ? 'on' : ''}" data-a="lierperso" data-v="${x.id}|${p.id}" aria-pressed="${on}">${h(p.nom || 'Sans nom')}</button>`; }).join('')}</div><div class="rang enroule">${btn('codejoueur', 'Nouveau code', 'v', 'm|' + x.id, `aria-label="Nouveau code : ${h(nom)}"`)}${btn('coupe', 'Couper', '', x.id, `aria-label="Couper l’accès de ${h(nom)}"`)}</div></div>`; };
      const donne = m.lien ? `<div class="bloc"><b>${h(m.pour)}</b>${m.code ? `<p style="font:400 34px var(--serif);letter-spacing:.1em;user-select:all">${h(lisible(m.code))}</p>` : '<p class="petit doux">Les codes courts ne sont pas encore activés dans la base. En attendant, voici un lien.</p>'}<p class="petit doux">${m.mj ? 'Il donne tous tes droits de MJ, notes secrètes comprises. Garde-le pour tes appareils.' : 'Donne-le à ce joueur seulement.' + (m.code ? ' Son ancien code ne marche plus.' : '')} Note-le : il ne sera plus affiché ensuite.</p>${m.code ? '' : `<p class="petit" style="overflow-wrap:anywhere;user-select:all">${h(m.lien)}</p>`}<div>${btn('copielien', m.copie ? 'Copié' : m.code ? 'Copier le message' : 'Copier le lien', 'v')}</div></div>` : '';
      return ['Joueurs et codes', `${donne}${m.erreur ? `<p class="baisse">${h(m.erreur)}</p>` : ''}${Ligne.membres.length ? '<p class="petit doux">Un joueur peut avoir plusieurs personnages : touche leurs noms pour les relier.</p>' : ''}${Ligne.membres.map(joueur).join('')}
        ${libres.length ? `<h3>Sans joueur</h3><div class="liste">${libres.map(p => `<div class="ligne">${image(p.portrait, p.nom)}<b class="g">${h(p.nom || 'Sans nom')}</b>${btn('codejoueur', 'Créer le code', 'v', 'p|' + p.id, `aria-label="Créer le code : ${h(p.nom || 'Sans nom')}"`)}</div>`).join('')}</div>` : ''}
        <div class="rang enroule">${btn('codejoueur', 'Code pour un nouveau joueur', '', 'n|')}${btn('codejoueur', 'Mon code de meneur', '', 'mj|')}</div>`];
    },
    reposlong(m) {
      const tous = D.etat.persos, l = tous.filter(p => m.prets.includes(p.id)), nomDe = p => h(p.nom || 'Sans nom');
      if (m.etape !== 2) return ['Repos long', `<p>Tout le monde est prêt ?</p><div class="liste">${tous.map(p => { const on = m.prets.includes(p.id); return `<button class="ligne" role="checkbox" aria-checked="${on}" data-a="pret" data-v="${p.id}">${image(p.portrait, p.nom)}<b class="g">${nomDe(p)}</b><span class="puce ${on ? 'on' : ''}">${on ? 'Prêt' : 'Pas prêt'}</span></button>`; }).join('')}</div>
        <div class="rang enroule">${l.length < tous.length ? btn('tousprets', 'Tous prêts') : ''}${btn('provisions', 'Choisir les provisions', 'v', '', l.length === tous.length ? '' : 'disabled')}</div>
        ${l.length && l.length < tous.length ? `<div>${btn('provisions', `Continuer sans les absents (${l.length} sur ${tous.length})`)}</div><p class="petit doux">Les autres ne se reposent pas et ne partagent rien.</p>` : ''}`];
      const t = R.rationsGroupe(l, m.choix), besoin = l.length * R.RATION, assez = t >= besoin;
      return ['Provisions du groupe', `<p>${l.length} personnage${l.length > 1 ? 's' : ''}, 1 ration chacun. Les provisions sont mises en commun.</p>
        <div class="rang total"><span class="g">Choisi</span><b class="${assez ? '' : 'baisse'}">${rations(t)} sur ${besoin}</b></div>
        <div class="rang enroule">${btn('finlong', 'Manger et se reposer', 'v', 'repas', assez ? '' : 'disabled')}${btn('finlong', 'Déjà mangé', '', 'mange')}</div>
        ${l.map(p => `<h3>${nomDe(p)}</h3>${R.vivres(p).length ? `<div class="liste">${R.vivres(p).map(o => { const k = n(m.choix[o.id]); return `<div class="ligne">${vignette(o)}<span class="g"><b>${h(o.nom)}</b><br><span class="petit doux">${rations(o.rations)} · ${n(o.qte)} en tout</span></span>${btn('mange', '−', 'mini', o.id + '|-1', `aria-label="Moins : ${h(o.nom)}" ${k ? '' : 'disabled'}`)}<b class="gros">${k}</b>${btn('mange', '+', 'mini', o.id + '|1', `aria-label="Plus : ${h(o.nom)}" ${k < n(o.qte) ? '' : 'disabled'}`)}</div>`; }).join('')}</div>` : '<p class="petit doux">Rien à manger dans son sac.</p>'}`).join('')}
        ${assez ? '' : `<h3>Pas assez pour tout le monde ?</h3><p class="petit doux">Le repos rend tout, mais la fatigue ne baisse pas. ${t ? 'Ce qui est choisi est mangé et partagé en parts égales.' : 'Personne ne mange.'}</p>
          <div class="liste">${l.map(p => { const f = R.faimApres(p, manqueRepas(l, m.choix)); return `<div class="ligne"><span class="g"><b>${nomDe(p)}</b><br><span class="petit doux">${jours(f.faim)} sans manger, tient ${jours(f.limite)}</span></span>${f.fatigue ? '<b class="baisse">+1 fatigue</b>' : ''}</div>`; }).join('')}</div>
          <div>${btn('finlong', t ? 'Partager et se reposer' : 'Dormir sans manger', '', 'faim')}</div>`}`];
    },
    slot(m) {
      const p = perso(), s = m.slot, o = p.equip?.[s] && R.objet(p, p.equip[s]), c = R.calculer(p);
      const prise = s === 'main2' && R.mainPrise(p);
      if (prise) return [R.NOM_EMPLACEMENT[s], `<p>${h(prise.nom)} se tient à deux mains : pas de bouclier ni de deuxième arme avec.</p><div class="rang enroule">${btn('retirer', 'Retirer ' + h(prise.nom), '', prise.id)}</div>`];
      const l = p.sac.filter(x => R.peutAller(x, s) && x.id !== o?.id && !(s === 'main2' && x.deuxMains));
      const diff = x => { const q = D.copie(p); R.equiper(q, x.id, s); return ecart(c, R.calculer(q)); };
      const sans = () => { const q = D.copie(p); R.retirer(q, o.id); return ecart(c, R.calculer(q)); };
      return [R.NOM_EMPLACEMENT[s], `${o ? `<h3>Porté</h3><div class="ligne r-${o.rarete || 'commun'}">${vignette(o)}<button class="g" style="text-align:left;min-height:44px" data-a="objet" data-v="${o.id}"><b>${h(o.nom)}</b><br><span class="petit">${sans()}</span></button>${btn('retirer', 'Retirer', '', o.id)}</div><div class="resume">${Bulle.html(p, o, true)}</div>` : ''}
        <h3>Dans le sac</h3><div class="liste">${l.map(x => `<div class="ligne r-${x.rarete || 'commun'}">${vignette(x)}<button class="g" style="text-align:left;min-height:44px" data-a="objet" data-v="${x.id}"><b>${h(x.nom)}</b>${porte(p, x) ? ' <span class="petit doux">porté ailleurs</span>' : ''}<br><span class="petit">${diff(x)}</span></button>${btn('equiper', 'Équiper', 'v', x.id + '|' + s)}</div>`).join('') || '<p class="vide">Aucun objet pour cet emplacement.</p>'}</div>`];
    },
    offrir(m) {
      const p = perso(), o = R.objet(p, m.id); if (!o) return ['Donner', '<p class="vide">Cet objet n’est plus dans le sac.</p>'];
      const max = n(o.qte) || 1; m.nb = Math.max(1, Math.min(max, m.nb));
      return [`Donner : ${h(o.nom)}`, `${max > 1 ? `<div class="rang"><span class="g">Combien ?</span>${btn('offrenb', '−', 'mini', '-1', `aria-label="Moins" ${m.nb <= 1 ? 'disabled' : ''}`)}<b class="gros">${m.nb}</b>${btn('offrenb', '+', 'mini', '1', `aria-label="Plus" ${m.nb >= max ? 'disabled' : ''}`)}<span class="doux">sur ${max}</span></div>` : ''}
        ${porte(p, o) && m.nb === max ? '<p class="petit doux">Il est porté : il sera retiré de l’équipement.</p>' : ''}
        <h3>À qui ?</h3><div class="liste">${tous().filter(q => q !== p).map(q => `<button class="ligne" data-a="offrira" data-v="${q.id}">${image(q.portrait, q.nom)}<b class="g">${h(q.nom || 'Sans nom')}</b></button>`).join('')}</div>`];
    },
    objet(m) { const p = perso(), o = R.objet(p, m.id); return o ? [h(o.nom), corpsObjet(p, o)] : ['Objet', '']; },
    detail(m) {
      const p = perso(), v = R.calculer(p)[m.cle === 'pvmax' ? 'pvMax' : m.cle], N = { ca: 'Classe d’armure', init: 'Initiative', vitesse: 'Vitesse', passive: 'Perception passive', pvmax: 'PV maximum' };
      return [N[m.cle], `${v.details.map(([a, b]) => `<div class="rang"><span class="g">${h(a)}</span><b>${b}</b></div>`).join('')}<div class="rang" style="border-top:1px solid var(--trait);padding-top:8px"><span class="g">Total calculé</span><b>${v.auto}</b></div>
        ${v.rappels.map(e => `<p style="color:var(--lilas)">${h(rappel(e))} (${h(e.source)})</p>`).join('')}${m.cle === 'init' ? btn('jet', 'Lancer l’initiative', 'v', 'Initiative', `data-n="${v.total}"`) : ''}
        ${champ('p', 'forces.' + m.cle, 'Forcer une autre valeur', { ex: 'Vide : calcul automatique' })}`];
    },
    pv() {
      const p = perso(), c = R.calculer(p);
      return ['Points de vie', `<div class="resultat"><b>${n(p.pv)}</b>sur ${c.pvMax.total}${n(p.pvTemp) ? `, plus ${n(p.pvTemp)} temporaires` : ''}</div>
        <label class="champ"><span>Montant</span><input id="montant" inputmode="numeric" value="" placeholder="0"></label><div class="rang">${btn('blesser', 'Dégâts', 'r g')}${btn('soigner', 'Soins', 'v g')}</div>
        ${champ('p', 'pvTemp', 'PV temporaires', { num: 1 })}`];
    },
    repos() {
      const p = perso(), c = R.calculer(p), r = c.niveau - n(p.dvUtilises), des = [...new Set(p.classes.map(k => n(k.de) || 8))];
      return ['Repos court', `<p>PV ${n(p.pv)} / ${c.pvMax.total}. Dés de vie restants : ${r} sur ${c.niveau}.</p><div class="rang enroule">${des.map(d => btn('devie', `Dépenser 1d${d} ${S(c.mods.con)}`, 'v', d, r < 1 || n(p.pv) >= c.pvMax.total ? 'disabled' : '')).join('')}</div>${ui.modale.txt ? `<p>${h(ui.modale.txt)}</p>` : ''}${btn('finrepos', 'Terminer le repos')}`];
    },
    des(m) {
      const j = D.etat.jets;
      return ['Lancer les dés', `${ui.jet ? `<div class="resultat">${dessinDes(ui.jet)}<span class="doux">${h(ui.jet.nom)}</span><b>${ui.jet.total}</b>${h(ui.jet.detail)}</div>` : ''}
        <div class="puces">${[['', 'Normal'], ['avantage', 'Avantage'], ['desavantage', 'Désavantage']].map(([k, t]) => `<button class="puce ${ui.mode === k ? 'on' : ''}" data-a="mode" data-v="${k}" aria-pressed="${ui.mode === k}">${t}</button>`).join('')}</div>
        <div class="grille">${champ('ui', 'nb', 'Nombre de dés', { num: 1 })}${champ('ui', 'bonus', 'Modificateur', { num: 1 })}</div>
        <div class="des">${[4, 6, 8, 10, 12, 20, 100].map(f => btn('de', 'd' + f, 'v', f)).join('')}</div><p class="petit doux">L’avantage s’applique à un seul d20.</p>
        ${D.etat.table.length ? `<h3>À la table</h3><div class="liste">${lignesTable(5)}</div>` : ''}${j.length ? `<h3>Derniers jets</h3>${j.map(x => `<div class="rang petit"><span class="g">${h(x.nom)}<br><span class="doux">${h(x.detail)}</span></span><b style="font-size:18px">${x.total}</b></div>`).join('')}` : ''}`];
    },
    edit(m) { return [m.titre, `${formulaire(m.d)}<div class="rang enroule" style="padding-top:8px">${btn('garder', 'Enregistrer', 'v g')}${m.id && !m.sac ? btn('supprimer', 'Supprimer', 'r') : ''}</div>`]; },
    donner(m) {
      const b = D.etat.biblio.find(x => x.id === m.id);
      return [`Donner : ${h(b?.nom)}`, `<div class="liste">${D.etat.persos.map(p => `<button class="ligne" data-a="donnera" data-v="${p.id}">${h(p.nom || 'Sans nom')}</button>`).join('') || '<p class="vide">Crée d’abord un personnage.</p>'}</div>`];
    },
    emplacements() {
      return ['Réglages des sorts', `${champ('p', 'incantation', 'Caractéristique d’incantation', { liste: R.CARACS, vide: R.caracClasse(perso()) ? `Selon la classe (${R.NOM_CARAC[R.caracClasse(perso())]})` : 'À choisir' })}<h3>Emplacements</h3><p class="petit doux">Nombre d’emplacements par niveau, selon la table de la classe. Laisse 0 si le personnage n’en a pas.</p><div class="grille" style="grid-template-columns:repeat(3,minmax(0,1fr))">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => champ('p', `emplSorts.${k}.max`, 'Niveau ' + k, { num: 1, ex: '0' })).join('')}</div>${coche('p', 'emplCourt', 'Récupérés aussi au repos court')}
        <h3>Sorts préparés</h3>${champ('p', 'prepMax', 'Limite de sorts préparés', { num: 1, ex: R.reglePrep(perso()) ? 'Selon la règle : ' + R.reglePrep(perso()) : 'Aucune' })}<p class="petit doux">Laisse vide ou 0 pour suivre la règle de la classe. Les tours de magie ne comptent pas.</p>`];
    },
    element(m) {
      const p = D.etat.persos.find(x => x.id === m.pid), x = p?.[m.liste].find(y => y.id === m.id); if (!x) return ['Élément', ''];
      return [h(x.nom), `${m.liste === 'sac' ? grande(x) : ''}<p class="doux">Appartient à ${h(p.nom || 'Sans nom')}${n(x.qte) > 1 ? `, x${n(x.qte)}. Un seul exemplaire part à la fois` : ''}.</p>${m.liste === 'sorts' ? detailSort(x) : x.description || x.texte ? `<p class="nb">${h(x.description || x.texte)}</p>` : ''}
        ${D.etat.persos.length > 1 ? `<h3>Passer à</h3><div class="liste">${D.etat.persos.filter(q => q !== p).map(q => `<button class="ligne" data-a="passera" data-v="${q.id}">${h(q.nom || 'Sans nom')}</button>`).join('')}</div>` : ''}<div>${btn('reprendre', 'Reprendre', 'r')}</div>`];
    },
    import(m) {
      const vu = new Set(D.etat.biblio.map(cleBib)); let neufs = 0, doubles = 0; m.elements.forEach(e => { const k = cleBib(e); vu.has(k) ? doubles++ : (neufs++, vu.add(k)); });
      const nb = Object.entries(TYPES).map(([k, t]) => [t, m.elements.filter(e => e.type === k).length]).filter(x => x[1]);
      return ['Importer la liste', `${nb.map(([t, k]) => `<div class="rang"><span class="g">${t}</span><b>${k}</b></div>`).join('')}<p>${neufs} nouveau${neufs > 1 ? 'x' : ''}, ${doubles} déjà dans la bibliothèque.</p>
        ${m.remarques.length ? `<h3>À vérifier (${m.remarques.length})</h3><div class="petit doux">${m.remarques.slice(0, 40).map(h).join('<br>')}${m.remarques.length > 40 ? '<br>...' : ''}</div>` : ''}
        <div class="rang enroule">${btn('importe', `Ajouter les nouveaux (${neufs})`, 'v', '', neufs ? '' : 'disabled')}${doubles ? btn('importe', 'Ajouter et remplacer les doublons', '', 'remplacer') : ''}</div>`];
    },
    compteurs() {
      const p = perso();
      return ['Compteurs', `${p.compteurs.map((k, i) => `<div class="bloc">${champ('p', `compteurs.${i}.nom`, 'Nom', { ex: 'Faveur du protecteur' })}<div class="grille">${champ('p', `compteurs.${i}.val`, 'Actuel', { num: 1 })}${champ('p', `compteurs.${i}.max`, 'Maximum', { num: 1 })}${champ('p', `compteurs.${i}.recharge`, 'Se recharge', { liste: [['court', 'Repos court ou long'], ['long', 'Repos long']], vide: 'Jamais' })}</div><div>${btn('ote', 'Retirer', '', 'p|compteurs|' + i)}</div></div>`).join('')}${btn('met', 'Ajouter un compteur', '', 'p|compteurs|compteur')}`];
    },
    question(m) { return [m.titre, `<p>${h(m.texte)}</p><div class="rang fin">${btn('fermer', 'Annuler')}${btn('oui', m.ok, 'r')}</div>`]; },
  };
  function ecart(a, b) {
    const l = [], x = (nom, u, v) => { if (u !== v) l.push(`<span class="${v > u ? 'hausse' : 'baisse'}">${nom} ${u} → ${v}</span>`); };
    x('CA', a.ca.total, b.ca.total); x('Initiative', a.init.total, b.init.total); x('PV max', a.pvMax.total, b.pvMax.total); x('Vitesse', a.vitesse.total, b.vitesse.total);
    R.CARACS.forEach(([k, nom]) => { x(nom, a.scores[k], b.scores[k]); x('Sauv. ' + nom, a.sauv[k].total, b.sauv[k].total); });
    R.COMPETENCES.forEach(([k, nom]) => x(nom, a.comp[k].total, b.comp[k].total));
    b.attaques.filter(t => !a.attaques.some(u => u.id === t.id && u.bonus === t.bonus && u.degats === t.degats)).forEach(t => l.push(`<span class="hausse">${h(t.nom)} : ${S(t.bonus)}${t.degats ? ', ' + h(t.degats) : ''}</span>`));
    a.attaques.filter(t => !b.attaques.some(u => u.id === t.id)).forEach(t => l.push(`<span class="baisse">Sans ${h(t.nom)}</span>`));
    return l.slice(0, 8).join(' · ') || '<span class="doux">Aucun changement chiffré</span>';
  }

  /* ---------- Affichage ---------- */
  /* Survol à la souris d'une case ou d'une zone équipée : le résumé de l'objet. Au doigt, la fenêtre s'ouvre et le montre. */
  const bulle = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'bulle', hidden: true }));
  let survole = null;
  const eteint = () => document.querySelectorAll('.vif').forEach(el => el.classList.remove('vif'));
  addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || e.target.closest?.('.bulle')) return;
    const x = e.target.closest?.('.mannequin .case, .mannequin .zone'), z = x && (x.dataset.z || x.dataset.v);
    if (x === survole) return;
    survole = x; eteint(); bulle.hidden = true;
    const p = z && perso(); if (!p) return;
    document.querySelectorAll(`.mannequin [data-z="${z}"], .zone[data-v="${z.startsWith('ceinture') ? 'taille' : z}"]`).forEach(el => el.classList.add('vif'));
    const o = p.equip?.[z] && R.objet(p, p.equip[z]); if (!o || ui.modale) return;
    bulle.innerHTML = Bulle.html(p, o); bulle.hidden = false;
    const r = x.getBoundingClientRect(), l = bulle.offsetWidth, ht = bulle.offsetHeight;
    const gauche = r.right + 10 + l <= innerWidth - 8 ? r.right + 10 : Math.max(8, r.left - 10 - l);
    bulle.style.left = gauche + scrollX + 'px';
    bulle.style.top = Math.max(8, Math.min(r.top, innerHeight - ht - 8)) + scrollY + 'px';
  });
  addEventListener('scroll', () => { bulle.hidden = true; survole = null; }, { passive: true });
  /* Ranger une liste en glissant sa poignée (souris ou doigt), ou au clavier. */
  function gardeOrdre(quoi) {
    const ids = [...document.querySelectorAll(`[data-range="${quoi}"] > [data-id]`)].map(e => e.dataset.id), p = perso();
    if (p) { p[quoi === 'capa' ? 'ordreCapa' : 'ordreSac'] = ids; maj(); }
  }
  addEventListener('pointerdown', e => {
    const t = e.target.closest?.('.tire'); if (!t || e.button) return;
    e.preventDefault(); const l = t.closest('[data-id]'), liste = l.parentElement; let y = e.clientY, bouge = false, fini = false;
    l.classList.add('tenue');
    const place = () => { for (const x of liste.children) { if (x === l) continue; const r = x.getBoundingClientRect(), avant = l.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_PRECEDING;
      if (avant ? y < r.top + r.height / 2 : y > r.top + r.height / 2) { bouge = true; if (avant) { x.before(l); return; } x.after(l); } } };
    const va = m => { if (m.pointerId !== e.pointerId) return; y = m.clientY; place(); };
    // Près du bord, la page défile toute seule.
    const defile = setInterval(() => { const d = y < 130 ? -12 : y > innerHeight - 110 ? 12 : 0; if (d) { const b = liste.scrollHeight > liste.clientHeight + 2 ? liste : null; b ? b.scrollTop += d : scrollBy(0, d); place(); } }, 30);
    const fin = () => { if (fini) return; fini = true; clearInterval(defile); removeEventListener('pointermove', va); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin); l.classList.remove('tenue'); if (bouge) gardeOrdre(liste.dataset.range); };
    addEventListener('pointermove', va); addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  });
  addEventListener('keydown', e => {
    const t = e.target.closest?.('.tire'), haut = e.key === 'ArrowUp'; if (!t || !(haut || e.key === 'ArrowDown')) return;
    e.preventDefault(); const l = t.closest('[data-id]'), x = haut ? l.previousElementSibling : l.nextElementSibling; if (!x) return;
    haut ? x.before(l) : x.after(l); const id = l.dataset.id; gardeOrdre(l.parentElement.dataset.range); document.querySelector(`[data-id="${CSS.escape(id)}"] .tire`)?.focus();
  });
  const E = Ecrans({ D, R, h, n, S, ui, btn, image, claire, texteNote, titreClasses, etatsDe, nivSort, combat, route, resume, dossiers });
  // Où arrive chacun : le meneur sur son écran, le joueur sur sa fiche.
  const chezSoi = () => Ligne.mj ? 'mj' : Ligne.joueur && Ligne.etat !== 'refuse' && D.etat.persos.length === 1 ? 'perso/' + D.etat.persos[0].id : 'entree';
  const enRoute = () => { if (route().vue !== 'accueil') return; const a = Ligne.relie ? chezSoi() : 'entree'; if (a !== 'entree') history.replaceState(null, '', '#/' + a); };
  const liensJeu = { change: () => maj(), degats: (p, v) => changerPV(-v, p), dire: t => dire(t), claire, confirmer: (t, x, f) => demander(t, x, 'Supprimer', () => { ui.modale = null; f(); }),
    fichier: f => choisirFichier('image/*', x => reduire(x, 2200).then(u => f(u, x.name.replace(/\.[^.]+$/, '').slice(0, 60)), () => dire('Cette image ne s’ouvre pas.'))),
    fiche: p => p.perso ? A.ouvrir(p.perso) : A.repere(p.note), visee: () => J.bas(), menu: (x, y) => { const r = menuPour($('.j-toile'), x, y); if (r) Menu.montrer(x, y, ...r); } };
  let derniere = '';
  function dessiner() {
    if (!$('#app')) return; // arrêté : ouvert dans un autre onglet
    if (Atlas.tire) return; // un repère ou la carte est sous le doigt : on redessine après
    const a = document.activeElement, cle = a?.dataset?.b ? `[data-r="${a.dataset.r}"][data-b="${a.dataset.b}"]` : a?.id ? '#' + a.id : a?.dataset?.a ? `[data-a="${a.dataset.a}"][data-v="${CSS.escape(a.dataset.v || '')}"]` : '';
    const sel = a && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
    const f = $('.feuille'), y = f?.scrollTop, memeModale = f?.dataset.t === ui.modale?.t, volet = $('.tiroir')?.scrollTop, ouverts = f ? [...f.querySelectorAll('details')].map(d => d.open) : [];
    const V = { accueil: vueAccueil, perso: vueFiche, creer: vueCreation, biblio: vueBiblio, tableau: vueTableau, mj: E.mj, appareil: vueAccueil, atlas: () => Ligne.joueur ? E.atlasJoueur() : E.entree(), jeu: () => Ligne.joueur ? E.tableJoueur() : E.entree() }; ui.vue = route().vue; V.accueil = V.entree = E.entree;
    const listeCapa = '.capas > .liste, .capas > .rangees', hautCapa = $(listeCapa)?.scrollTop;
    if (location.hash !== derniere) ui.range = '';
    bulle.hidden = true;
    const ecranMJ = route().vue === 'mj' && !Ligne.joueur, defiles = [...document.querySelectorAll('[data-defile]')].map(e => [e.dataset.defile, e.scrollTop]); Atlas.retenir();
    document.body.classList.toggle('ecranmj', ecranMJ); document.body.classList.toggle('q-docke', Ligne.joueur && route().vue === 'perso' && !D.etat.connuFerme);
    const nouveau = J.actif(); document.body.classList.toggle('n-plein', nouveau); if (nouveau) { J.dessiner(); document.body.classList.remove('q-docke'); document.documentElement.style.setProperty('--jets', $('#n-ecran.sanschat') ? '0px' : '310px'); }
    const surTableau = nouveau ? !!$('#tableau') : route().vue === 'tableau' || ecranMJ && ui.centre === 'carte', surJeu = nouveau ? !!$('#jeu') : route().vue === 'jeu' && Ligne.joueur || ecranMJ && ui.centre === 'table'; Ligne.vif = surTableau || surJeu || !Ligne.joueur && !!Jeu.active();
    if (nouveau) { if (surTableau) Tableau.rafraichir(); } else if (ecranMJ && (surTableau && $('.q-mj #tableau') || surJeu && $('.q-mj #jeu'))) { // la carte reste en place, tout ce qui l'entoure est refait
      const t = document.createElement('div'); t.innerHTML = E.mj(); ['.q-barre', '.q-groupe', '.q-main', '.q-journal', '.q-bas'].forEach(k => $(k).replaceWith(t.querySelector(k))); ['.q-plan', '.q-centre'].forEach(k => { $(k).className = t.querySelector(k).className; }); if (surTableau) Tableau.rafraichir();
    } else if (route().vue === 'tableau' && Ligne.tableauPret && $('.vuetableau #tableau')) Tableau.rafraichir(); // jamais refait en entier : un trait peut être en cours
    else if (surJeu && $('.vuejeu #jeu')) { /* la table se redessine seule */ }
    else $('#app').innerHTML = (Ligne.joueur && ['biblio', 'mj'].includes(route().vue) ? E.entree : V[route().vue] || E.entree)();
    defiles.forEach(([k, y]) => { const e = y && document.querySelector(`[data-defile="${CSS.escape(k)}"]`); if (e) e.scrollTop = y; });
    if ($('.a-vue')) Atlas.monter($('.a-vue'), ecranMJ ? { bouger: (id, x, y) => A.reperebouge(id, x, y), poser: (x, y) => A.reperepose(x, y), fini: dessiner } : { fini: dessiner });
    if (surJeu && $('#jeu')) Jeu.monter($('#jeu'), liensJeu);
    if (surTableau && $('#tableau')) Tableau.monter($('#tableau'), { change: maj, texte: (x, genre) => ouvrir('tabtexte', { d: D.copie(x), genre, neuf: !D.etat.tableau.some(y => y.id === x.id) }) });
    if (ui.modale) { const [t, c] = F[ui.modale.t](ui.modale); $('#modale').innerHTML = `<div class="voile" data-a="voile"><section class="feuille" role="dialog" aria-modal="true" aria-label="${t}" data-t="${ui.modale.t}"><header><h2>${t}</h2>${fermer}</header>${c}</section></div>`; }
    else $('#modale').innerHTML = '';
    document.body.style.overflow = ui.modale ? 'hidden' : ''; $('#app').inert = !!ui.modale;
    if (ui.modale && memeModale) { $('.feuille').scrollTop = y; $('.feuille').querySelectorAll('details').forEach((d, i) => d.open = !!ouverts[i]); }
    if (hautCapa && location.hash === derniere && $(listeCapa)) $(listeCapa).scrollTop = hautCapa;
    if (volet && location.hash === derniere && $('.tiroir')) $('.tiroir').scrollTop = volet;
    if (location.hash !== derniere) { derniere = location.hash; scrollTo(0, 0); }
    if (cle) { const e = (ui.modale ? $('#modale') : $('#app')).querySelector(cle); if (e) { e.focus({ preventScroll: true }); if (sel?.[0] != null) try { e.setSelectionRange(sel[0], sel[1]); } catch (_) { /* champ sans curseur */ } } }
  }
  let minuterie; const dire = (t, retour) => { const m = $('#message'); m.innerHTML = `<span>${h(t)}</span>${retour ? '<button data-a="annuler">Annuler</button>' : ''}`; m.classList.toggle('retour', !!retour); m.classList.add('vu'); clearTimeout(minuterie); minuterie = setTimeout(() => m.classList.remove('vu'), retour ? 8000 : 2600); };
  const cleBib = b => b.type + '|' + Import.plat(b.nom);
  // Affiche le résultat d'un don, d'une reprise ou d'un échange, avec le bouton Annuler.
  function geste(r) { ui.modale = null; D.etat.persos.forEach(bornePV); maj(); if (r.texte) dire(r.texte, r.ok); }
  const maj = () => { if (!D.garder()) dire('Enregistrement impossible : mémoire pleine. Exporte tes fiches.'); dessiner(); };
  const ouvrir = (t, x = {}) => { $('#message').classList.remove('vu'); ui.modale = { t, ...x }; dessiner(); };
  const demander = (titre, texte, ok, action) => ouvrir('question', { titre, texte, ok, action });
  /* Dés du MJ (images/des/, chiffres effacés par outils/des.py) : le résultat s'écrit sur la face avant. Au-delà de 8 dés, le détail suffit. */
  const DES_DESSINES = [2, 3, 4, 6, 8, 10, 12, 20, 100];
  function dessinDes(x) {
    if (!x.des?.length || x.des.length > 8 || !DES_DESSINES.includes(x.faces)) return '';
    let garde = false; const deux = x.garde !== undefined;
    return `<div class="desres ${x.des.length > 1 ? 'n' + (x.des.length > 4 ? 8 : x.des.length > 2 ? 4 : 2) : ''}" aria-hidden="true">${x.des.map(v => { const ecarte = deux && (garde || v !== x.garde); if (deux && !ecarte) garde = true; return `<span class="dedes d${x.faces} ${ecarte ? 'ecarte' : ''} ${x.faces === 20 && !ecarte && x.seul ? v === 20 ? 'vingt' : v === 1 ? 'un' : '' : ''}"><i></i><b>${v}</b></span>`; }).join('')}</div>`;
  }
  /* Résultat d'un jet, sur le côté de l'écran (demande du MJ) : deux au plus (attaque puis dégâts), chacun s'efface seul sauf si on le survole. */
  const jetsVus = [];
  function carteJet(suite) {
    const c = { ...ui.jet, ...suite, cle: D.id(), geste: Mouvements.dernier, el: document.createElement('section') };
    c.el.className = 'cartejet';
    c.el.innerHTML = `<header><h2>${h(c.nom)}</h2><button class="x" data-a="fermejet" data-v="${c.cle}" aria-label="Fermer le résultat">×</button></header><div class="corpsjet">${dessinDes(c)}<div><b class="totaljet">${c.total}</b><p>${h(c.detail)}</p></div></div>${c.note ? `<p class="notejet">${h(c.note)}</p>` : ''}${c.sort ? `<div class="rang enroule">${btn('encore', 'Relancer', '', c.cle, 'aria-label="Relancer pour le même sort"')}${/ lance /.test(c.note || '') ? btn('annulejet', 'Annuler le sort', '', c.cle) : ''}</div>` : ''}`;
    const compte = () => { clearTimeout(c.fin); c.fin = setTimeout(() => oteJet(c.cle), 12000); };
    c.el.addEventListener('pointerenter', () => clearTimeout(c.fin)); c.el.addEventListener('pointerleave', compte); compte();
    jetsVus.push(c); $('#jets').append(c.el); if (jetsVus.length > 2) oteJet(jetsVus[0].cle);
    $('#message').classList.remove('vu');
  }
  function oteJet(cle) { const i = jetsVus.findIndex(c => c.cle === cle); if (i < 0) return null; const [c] = jetsVus.splice(i, 1); clearTimeout(c.fin); c.el.remove(); return c; }
  function noter(nom, r, faces, nb, suite = {}) {
    const b = r.bonus ? ` ${S(r.bonus).replace(/(.)/, '$1 ')}` : '';
    const detail = r.garde !== undefined && r.des.length === 2 && nb === 1 ? `d20 : ${r.des.join(' et ')}, garde ${r.garde}${b}` : `${nb > 1 ? nb : ''}d${faces} : ${r.des.join(' + ')}${b}`;
    const paire = nb === 1 && r.des.length === 2;
    ui.jet = { quand: Date.now(), nom, faces, des: r.des, seul: nb === 1, garde: paire ? r.garde : undefined, total: r.total, detail: detail + (faces === 20 && nb === 1 ? r.garde === 20 ? ' · 20 naturel' : r.garde === 1 ? ' · 1 naturel' : '' : '') };
    D.etat.jets.unshift(ui.jet); D.etat.jets.length = Math.min(10, D.etat.jets.length); D.garder();
    if ($('.q-journal')) $('.q-journal').innerHTML = E.journal();
    if (suite) carteJet(suite);
    // À la table, tout le monde voit les jets des joueurs. L'initiative et les coups jugés par le meneur ont leur propre ligne.
    if (Ligne.joueur && J.actif() && !suite?.muet && nom !== 'Initiative') { const x = ui.jet; D.etat.table.unshift({ id: D.id(), quand: x.quand, perso: J.moi().nom || 'Sans nom', titre: nom, sous: String(x.total), texte: x.detail, jet: true }); D.etat.table.length = Math.min(50, D.etat.table.length); D.garder(); J.chat(); }
  }
  const VIERGE = { pouvoir: { nom: '', texte: '', sorts: [{ nom: '' }] }, effet: { cible: '', val: 1, condition: '' }, maitrise: { type: 'Langue', nom: '' }, capacite: { nom: '', niveau: 1, texte: '', effets: [] }, sousClasse: { nom: '' }, compteur: { nom: '', val: 1, max: 1, recharge: 'long' }, comp: { nom: '', carac: 'for', maitrise: 1 } };

  const portes = p => p.sac.filter(o => porte(p, o));
  const range = (p, avant, id) => { const l = avant.filter(o => o.id !== id && !porte(p, o)).map(o => o.nom); return l.length ? `. Rangé dans le sac : ${l.join(', ')}` : ''; };
  function porterObjet(id, faire) {
    const p = perso(), o = R.objet(p, id), avant = portes(p), m = R.objet(p, p.equip?.main1), deux = m && R.aDeuxMains(p, m);
    if (faire(p)) { const nb = R.pouvoirs(p).filter(k => k.id.startsWith(id + '|')).length; dire(o.nom + ' : équipé' + (nb ? `, ${nb} effet${nb > 1 ? 's' : ''}` : '') + range(p, avant, id) + (deux && porte(p, m) && m.id !== id && !R.aDeuxMains(p, m) ? `. ${m.nom} passe à une main` : '')); }
    else dire(R.mainPrise(p) ? `Impossible : ${R.mainPrise(p).nom} se tient à deux mains.` : 'Cet objet ne s’équipe pas.');
    ui.modale = null; bornePV(p); maj();
  }
  function jetSort(p, s, niv, suite = {}) { const d = R.desSort(p, s, niv); if (s.ajouteMod) d.bonus += R.incantation(p).mod; noter(s.nom + (s.typeDegats ? ' : ' + s.typeDegats : ''), R.lancer(d), d.faces, d.nb, { ...suite, perso: p.id }); }
  function jetAttaque(p, s, note) { noter(s.nom + ' : attaque', R.lancer({ bonus: R.incantation(p).attaque, mode: ui.mode }), 20, 1, { note, sort: s.id, quoi: 'attaque', perso: p.id }); }
  // Lance un sort : dépense l'emplacement, l'annonce, et retient ce lancer pour que son attaque et ses dés ne coûtent rien de plus.
  function incanter(p, s, choix) {
    const base = n(s.niveau), cle = p.id + '|' + s.id; let niv = 0, reste = '';
    if (base && choix !== 'rituel') {
      if (![1, 2, 3, 4, 5, 6, 7, 8, 9].some(k => k >= base && n(p.emplSorts?.[k]?.max))) { dire('Aucun emplacement de sort réglé pour ce niveau.'); return null; }
      niv = n(choix) || premierEmplacement(p, s);
      if (!niv || !R.depenser(p, niv)) { dire(`${s.nom} : plus d’emplacement disponible.`); return null; }
      const x = R.restants(p, niv); reste = `, il reste ${x} emplacement${x > 1 ? 's' : ''} de niveau ${niv}`;
    }
    ui.lances[cle] = { niv: niv || base, faits: {} };
    const sous = !base ? 'Tour de magie' : choix === 'rituel' ? 'En rituel' : 'Sort lancé au niveau ' + niv, note = `${p.nom || 'Sans nom'} lance ${s.nom}${reste}`;
    annoncer(p, s.nom, sous, s.description, note, () => { delete ui.lances[cle]; const e = niv && D.etat.persos.find(x => x.id === p.id)?.emplSorts?.[niv]; if (e) e.use = Math.max(0, n(e.use) - 1); });
    return { niv: niv || base, note, neuf: true };
  }
  function pourJet(p, s, quoi) {
    const cle = p.id + '|' + s.id, l = ui.lances[cle];
    if (l && !l.faits[quoi]) { l.faits[quoi] = true; return { niv: l.niv, note: n(s.niveau) ? 'Sort déjà lancé : rien de plus n’est dépensé.' : '' }; }
    const x = incanter(p, s); if (x) ui.lances[cle].faits[quoi] = true; return x;
  }
  // Journal de la table : ce que les joueurs lancent ou montrent. ligne.js l'envoie aux autres appareils : jamais de note secrète ici.
  function annoncer(p, titre, sous, texte, message, defaire, sansRetour, plus) {
    const a = { id: D.id(), quand: Date.now(), perso: p.nom || 'Sans nom', titre, sous, texte: texte || '', ...plus };
    D.etat.table.unshift(a); D.etat.table.length = Math.min(50, D.etat.table.length);
    if (sansRetour) return maj();
    Mouvements.noter(message, () => { if (defaire?.() === false) return false; D.etat.table = D.etat.table.filter(x => x.id !== a.id); return true; });
    maj(); dire(message, true);
  }
  const A = {
    montee() { Object.assign(ui, { nouvelle: '', derogation: '', voie: '', car1: '', car2: '', don: '' }); ouvrir('montee', { asi: '', sel: {} }); },
    diapo(v) { ui.modale.page = n(v); dessiner(); $('.feuille').scrollTop = 0; },
    crclasse(v) { Object.assign(ui.modale, { classe: v, sel: {} }); ui.voie = ''; dessiner(); },
    crcarac(v) { const [k, x] = v.split(','), d = ui.modale.d; d.caracs[k] = Math.min(20, Math.max(3, n(d.caracs[k]) + n(x))); dessiner(); },
    crcomp(v) { const d = ui.modale.d; d.competences[v] = n(d.competences[v]) ? 0 : 1; dessiner(); },
    crmain() { const p = D.nouveauPerso(); D.etat.persos.push(p); D.garder(); ui.modale = null; aller('creer/' + p.id + '/1'); },
    crvalide() {
      const { q } = construire(ui.modale); D.etat.persos.push(q); D.garder(); ui.modale = null; dire(`${q.nom} : personnage créé`); aller('perso/' + q.id);
    },
    nivclasse(v) { Object.assign(ui.modale, { idx: v === 'nouvelle' ? v : n(v), classe: ui.nouvelle, de: 0, sel: {}, asi: '', page: 0 }); Object.assign(ui, { voie: '', car1: '', car2: '', don: '' }); ui.ouverts.forEach(x => { if (x.startsWith('n|')) ui.ouverts.delete(x); }); dessiner(); $('.feuille').scrollTop = 0; },
    nivretour() { ui.modale.idx = undefined; dessiner(); },
    nivpv(v) { if (v === 'moy') ui.modale.de = 0; else if (!ui.modale.de) ui.modale.de = 1 + Math.floor(Math.random() * Montee.calculer(perso(), choixMontee(ui.modale), contexte()).faces); dessiner(); },
    nivasi(v) { ui.modale.asi = v; dessiner(); },
    nivchoix(v) {
      const [cle, id] = v.split('~'), g = ui.modale.t === 'creation' ? construire(ui.modale).g : Montee.calculer(perso(), choixMontee(ui.modale), contexte()), s = g.sections.find(x => x.cle === cle);
      let l = s.pris.slice();
      if (l.includes(id)) l = l.filter(x => x !== id);
      else if (l.length < s.max) l.push(id);
      else if (s.max === 1) l = [id];
      else return dire(`Déjà ${s.max} choisis : touche un choix pour le retirer.`);
      ui.modale.sel[cle] = l; dessiner();
    },
    nivvalide() {
      const p = perso(), g = Montee.calculer(p, choixMontee(ui.modale), contexte()); if (!g.pret) return;
      const avant = D.copie(p), k = g.q.classes[g.i], choisis = g.sections.filter(s => s.pris.length).map(s => `${s.titre} : ${s.pris.map(id => s.liste.find(o => o.id === id).nom).join(', ')}`);
      Object.assign(p, g.q);
      ui.modale = null;
      annoncer(p, 'Montée de niveau', `${k.nom} ${k.niveau}`, [`+${g.pv} PV`, g.caps.length ? 'Nouvelles capacités : ' + g.caps.map(c => c.nom).join(', ') : '', ...choisis, g.recus.length ? 'Sorts reçus : ' + g.recus.join(', ') : ''].filter(Boolean).join('\n'), `${p.nom || 'Sans nom'} : ${k.nom} niveau ${k.niveau}`,
        () => { const x = D.etat.persos.find(y => y.id === p.id); if (!x) return; Object.keys(x).forEach(c => delete x[c]); Object.assign(x, avant); });
    },
    etats: v => ouvrir('etats', { fiche: v }),
    etat(v) {
      const p = perso(), e = ETATS.find(x => x.id === v), avant = [...(p.etats || [])], on = avant.includes(v);
      p.etats = on ? avant.filter(x => x !== v) : [...avant, v];
      annoncer(p, e.nom, on ? 'État retiré' : 'État ajouté', e.texte, `${p.nom || 'Sans nom'} : ${e.nom} ${on ? 'retiré' : 'ajouté'}`, () => { p.etats = avant; });
    },
    montremaitrise(v) { const [type, nom] = v.split('|'); annoncer(perso(), nom, type, '', `${nom} : noté dans le journal de la table`); },
    montreetat(v) { const e = ETATS.find(x => x.id === v); annoncer(perso(), e.nom, 'État', e.texte, `${e.nom} montré à la table`); },
    dossier(v) { const k = 'notes|' + v; ui.ouverts.has(k) ? ui.ouverts.delete(k) : ui.ouverts.add(k); dessiner(); },
    tableau: () => aller('tableau'), taboutil: v => Tableau.outil(v), tabcouleur: v => Tableau.couleur(v), tabtrait: () => Tableau.epais(), tabzoom: v => Tableau.zoom(v), tabannule: () => Tableau.annuler(),
    tabtextecouleur(v) { ui.modale.d.c = v; dessiner(); },
    tabgarde() { const d = ui.modale.d; d.texte = String(d.texte || '').trim().slice(0, 3000); if (!d.texte) return dire('Il manque le texte.'); ui.modale = null; Tableau.poser(d); },
    tabote() { const i = ui.modale.d.id; ui.modale = null; Tableau.oter([i]); },
    tabvide() { demander('Effacer tout le tableau ?', 'Les textes, les dessins et les repères disparaissent pour tout le monde. La carte reste. « Annuler », en bas du tableau, les fait revenir tant que cette page est ouverte.', 'Tout effacer', () => { ui.modale = null; Tableau.oter(D.etat.tableau.filter(x => !Jeu.demandes.includes(x.t)).map(x => x.id)); }); },
    jeu: v => Jeu.commande(v), voirtable: () => aller('jeu'), jeuplein() { D.etat.tablePleine = !D.etat.tablePleine; D.garder(true); dessiner(); },
    note: v => ouvrir('note', { id: v }),
    montrernote(v) {
      const x = D.etat.notes.find(y => y.id === v); if (!x || Ligne.joueur) return; if (!Ligne.mj) return dire('Relie d’abord la table en ligne.');
      x.visible = !x.visible; dire(x.visible ? `${x.titre} : montrée aux joueurs` : `${x.titre} : cachée aux joueurs`); maj();
    },
    editnote(v) { const x = D.etat.notes.find(y => y.id === v); ouvrir('editnote', { id: v, d: x ? D.copie(x) : { titre: '', dossier: 'Livres', image: '', texte: '', secret: '', fiche: '' } }); },
    gardernote() {
      const m = ui.modale, d = m.d; d.titre = String(d.titre || '').trim(); if (!d.titre) return dire('Il manque le titre.');
      const i = D.etat.notes.findIndex(x => x.id === m.id); if (i < 0) { d.id = D.id(); D.etat.notes.push(d); } else D.etat.notes[i] = d;
      ui.ouverts.add('notes|' + d.dossier); ui.modale = { t: 'note', id: d.id }; dire('Note enregistrée'); maj();
    },
    supprimernote(v) { const x = D.etat.notes.find(y => y.id === v); demander('Supprimer cette note ?', `${x.titre} disparaît de tes notes de campagne.`, 'Supprimer', () => { D.etat.notes = D.etat.notes.filter(y => y.id !== v); const texte = `${x.titre} : note supprimée`; Mouvements.noter(texte, () => { D.etat.notes.push({ ...x, id: D.id() }); return true; }); geste({ ok: true, texte }); }); },
    accueil() { const l = D.etat.persos; aller(Ligne.mj ? 'mj' : !Ligne.joueur ? 'appareil' : route().vue !== 'perso' && l.length ? 'perso/' + (l.find(p => p.id === ui.moi) || l[0]).id : 'entree'); },
    entree(v) {
      const moi = Ligne.mj ? 'mj' : Ligne.joueur ? 'joueur' : ''; Object.assign(ui, { entree: v, entreeM: {}, code: '' });
      if (v === moi && Ligne.etat !== 'refuse' && chezSoi() !== 'entree') return aller(chezSoi());
      dessiner(); $('#code')?.focus();
    },
    sortir() { Object.assign(ui, { entree: '', entreeM: {}, code: '', connu: false, mainid: '', q: '' }); aller('entree'); }, reglages: () => aller('appareil'), ecranmj: () => aller('mj'),
    centre(v) { ui.centre = v; ui.pan = 'centre'; dessiner(); }, pan(v) { if (['rencontre', 'table', 'carte', 'atlas'].includes(v)) return A.centre(v); ui.pan = v; dessiner(); },
    regarde(v) { ui.regarde = v; ui.centre = 'rencontre'; ui.pan = 'centre'; dessiner(); if (innerWidth <= 1080) $('.q-fiche')?.scrollIntoView({ block: 'start' }); },
    /* Atlas : un repère est la rubrique « repere » d'une note. Un joueur ne le reçoit que si la note et la carte sont montrées. */
    voiratlas: () => aller('atlas'),
    ouvreplan(v) { const x = D.etat.notes.find(y => y.id === v); Object.assign(ui, { atlas: x.plan, centre: 'atlas', pan: 'centre', aplacer: '' }); Atlas.oublier(); if (Ligne.joueur) { ui.mainid = ''; ui.connu = false; if (route().vue !== 'atlas') return aller('atlas'); } dessiner(); },
    atlascarte(v) { ui.atlas = v; ui.aplacer = ''; if (Ligne.joueur) ui.mainid = ''; Atlas.oublier(); dessiner(); }, atlaszoom(v) { Atlas.zoom(v); dessiner(); },
    repere(v) { ui.mainid = v; ui.pan = 'main'; if (innerWidth > 1080) { ui.pan = 'centre'; D.etat.mainFerme = false; } dessiner(); if ($('.q-main')) $('.q-main').scrollTop = 0; },
    voirrepere(v) { const x = D.etat.notes.find(y => y.id === v); ui.atlas = x.repere ? x.repere.carte : x.id; ui.centre = 'atlas'; ui.pan = 'centre'; Atlas.oublier(x.repere); if (Ligne.joueur) { ui.mainid = v; ui.connu = false; if (route().vue !== 'atlas') return aller('atlas'); } dessiner(); if (Ligne.joueur) scrollTo(0, 0); },
    reperebouge(id, x, y) { const e = D.etat.notes.find(z => z.id === id), avant = e.repere; e.repere = { ...avant, x, y }; maj(); Mouvements.noter(`${e.titre} : repère déplacé`, () => { e.repere = avant; return true; }); dire(`${e.titre} : repère déplacé`, true); },
    reperepose(x, y) { const e = D.etat.notes.find(z => z.id === ui.aplacer); if (!e) return; e.repere = { carte: ui.atlas, x, y, genre: 'lieu' }; ui.aplacer = ''; ui.mainid = e.id; maj(); dire(`${e.titre} : placé sur la carte`); },
    repereote(v) { const e = D.etat.notes.find(z => z.id === v), avant = e.repere; delete e.repere; maj(); Mouvements.noter(`${e.titre} : retiré de la carte`, () => { e.repere = avant; return true; }); dire(`${e.titre} : retiré de la carte`, true); },
    pasplacer() { ui.aplacer = ''; dessiner(); },
    maingenre(v) { ui.genre = v; dessiner(); if ($('.q-main')) $('.q-main').scrollTop = 0; }, mainouvre(v) { ui.mainid = v; dessiner(); },
    mainplie() { if (route().vue === 'mj') D.etat.mainFerme = !D.etat.mainFerme; else if (innerWidth >= 1340) D.etat.connuFerme = !D.etat.connuFerme; else ui.connu = !ui.connu; maj(); },
    biblio: () => aller('biblio'), ouvrir: v => aller('perso/' + v), onglet: v => location.replace('#/perso/' + route().id + '/' + v),
    fiche: () => aller('perso/' + route().id), modifier: () => aller('creer/' + route().id + '/1'), etape: v => location.replace('#/creer/' + route().id + '/' + v),
    nouveau() {
      const d = D.nouveauPerso(); Object.assign(d, { classes: [], raceId: '', raceNom: '', histoId: '', histoNom: '', classeNom: '', de: 8 });
      R.CARACS.forEach(([k]) => { d.caracs[k] = n(d.caracs[k]) || 10; });
      ui.voie = ''; ouvrir('creation', { d, classe: '', sel: {}, page: 0 });
    },
    fermer() { ui.modale = null; dessiner(); }, oui() { const f = ui.modale.action; ui.modale = null; f(); },
    slot: v => ouvrir('slot', { slot: v }), objet: v => ouvrir('objet', { id: v }), detail: v => ouvrir('detail', { cle: v }), pv: () => ouvrir('pv'), des: () => { ui.jet = null; ouvrir('des'); }, compteurs: () => ouvrir('compteurs'),
    equiper(v) { const [id, s] = v.split('|'); porterObjet(id, p => R.equiper(p, id, s)); },
    porter(v) { const p = perso(), o = R.objet(p, v); if (porte(p, o)) { R.retirer(p, v); bornePV(p); dire(o.nom + ' : rangé dans le sac'); maj(); } else porterObjet(v, q => R.placer(q, v)); },
    mains(v) { const [id, k] = v.split('|'), p = perso(), avant = portes(p), o = R.objet(p, id); if (R.tenir(p, id, k)) dire(`${o.nom} : à ${n(k) === 2 ? 'deux mains' : 'une main'}${range(p, avant, id)}`); bornePV(p); maj(); },
    montreobjet(v) { const p = perso(), o = R.objet(p, v); annoncer(p, o.nom, infosObjet(o), [degatsObjet(o), o.description].filter(Boolean).join('\n'), `${o.nom} : noté dans le journal de la table`); },
    mange(v) { const [id, k] = v.split('|'), c = ui.modale.choix, o = D.etat.persos.map(p => R.objet(p, id)).find(Boolean); c[id] = Math.max(0, Math.min(n(o?.qte), n(c[id]) + n(k))); dessiner(); },
    retirer(v) { const p = perso(); R.retirer(p, v); ui.modale = null; bornePV(p); dire('Retour dans le sac'); maj(); },
    qte(v) { const [id, k] = v.split('|'), o = R.objet(perso(), id); o.qte = Math.max(1, n(o.qte) + n(k)); maj(); },
    utiliser(v) {
      const p = perso(), o = R.objet(p, v), d = R.lireDes(o.soin), fixe = d ? n((/([+-]\s*\d+)\s*$/.exec(o.soin) || [, '0'])[1].replace(/\s/g, '')) : n(o.soin); let t = o.nom + (o.categorie === 'nourriture' ? ' : mangé' : ' : utilisé');
      if (o.soin) { let s = fixe; if (d) { const r = R.lancer({ ...d, bonus: fixe }); noter(o.nom, r, d.faces, d.nb); s = r.total; } p.pv = Math.min(R.calculer(p).pvMax.total, n(p.pv) + s); t = `${o.nom} : ${s} PV rendus`; }
      o.qte = n(o.qte) - 1; if (o.qte < 1) enlever(p, o.id); ui.modale = null; dire(t); maj();
    },
    offre(v) { ouvrir('offrir', { id: v, nb: 1 }); }, offrenb(v) { ui.modale.nb += n(v); dessiner(); },
    offrira(v) {
      if (Ligne.joueur) {
        const m = ui.modale, p = perso(), q = tous().find(x => x.id === v), o = R.objet(p, m.id), nom = o.nom + (m.nb > 1 ? ' x' + m.nb : ''), desc = o.description; ui.modale = null; dessiner(); dire('Envoi…');
        return void Ligne.donner(p.id, v, m.id, m.nb).then(() => { bornePV(p); annoncer(p, nom, `Donné à ${q.nom || 'Sans nom'}`, desc, '', null, true); dire(`${nom} : donné à ${q.nom || 'Sans nom'}`); }, () => dire('Le don n’est pas parti : la table ne répond pas. L’objet est toujours dans ton sac.'));
      }
      const m = ui.modale, p = perso(), q = D.etat.persos.find(x => x.id === v), o = R.objet(p, m.id), desc = o?.description, r = Mouvements.passer(p, q, 'sac', m.id, m.nb, true);
      ui.modale = null; if (!r.ok) return maj();
      [p, q].forEach(bornePV); const nb = m.nb > 1 ? ' x' + m.nb : '';
      annoncer(p, o.nom + nb, `Donné à ${q.nom || 'Sans nom'}`, desc, `${p.nom || 'Sans nom'} donne ${o.nom}${nb} à ${q.nom || 'Sans nom'}`, r.defaire);
    },
    jeter(v) { const p = perso(), o = R.objet(p, v); demander('Jeter cet objet ?', `${o.nom} sera retiré du sac de ${p.nom || 'ce personnage'}.`, 'Jeter', () => { enlever(p, o.id); maj(); }); },
    editobjet(v) { const o = R.objet(perso(), v); ouvrir('edit', { titre: 'Modifier cet exemplaire', d: D.copie(o), id: o.id, sac: 'sac' }); },
    editcapa(v) { const k = perso().capacites.find(x => x.id === v); ouvrir('edit', { titre: k ? 'Modifier la capacité' : 'Nouvelle capacité', d: k ? D.copie(k) : { type: 'capacite', nom: '', origine: '', texte: '', effets: [] }, id: k?.id, sac: 'capacites' }); },
    blesser() { changerPV(-Math.max(0, n($('#montant').value))); ui.modale = null; maj(); },
    pvmj(v) { const [id, k] = v.split('|'); changerPV(n(k), D.etat.persos.find(p => p.id === id)); maj(); },
    pvde(v) { ouvrir('pv', { fiche: v }); },
    tiroir() { D.etat.tiroirFerme = !D.etat.tiroirFerme; maj(); $('[data-a="tiroir"]')?.focus({ preventScroll: true }); },
    pvun(v) { changerPV(n(v)); maj(); },
    soigner() { changerPV(Math.max(0, n($('#montant').value))); ui.modale = null; maj(); },
    mort(v) { const p = perso(), k = v[0], i = n(v[1]); p.mort ||= { s: 0, e: 0 }; p.mort[k] = n(p.mort[k]) === i ? i - 1 : i; maj(); },
    fatigue(v) { const p = perso(); p.fatigue = Math.min(6, Math.max(0, n(p.fatigue) + n(v))); maj(); },
    compte(v) { const [i, d] = v.split(',').map(Number), k = perso().compteurs[i]; k.val = Math.max(0, n(k.val) + d); if (n(k.max)) k.val = Math.min(n(k.max), k.val); maj(); },
    reposcourt: () => ouvrir('repos'), finrepos() { R.reposCourt(perso()); ui.lances = {}; ui.modale = null; dire('Repos court terminé'); maj(); },
    devie(v) { const p = perso(), c = R.calculer(p), r = R.lancer({ nb: 1, faces: n(v), bonus: c.mods.con }), s = Math.max(0, r.total); noter('Dé de vie', r, n(v), 1); p.pv = Math.min(c.pvMax.total, n(p.pv) + s); p.dvUtilises = n(p.dvUtilises) + 1; ui.modale.txt = `${ui.jet.detail} : ${s} PV rendus.`; maj(); },
    reposlong() { const p = perso(); if (Ligne.joueur) return ouvrir('dormir'); ouvrir('reposlong', { prets: D.etat.persos.filter(q => q === p || D.etat.repos[q.id]).map(q => q.id) }); },
    dors() { const p = perso(), r = D.etat.repos; r[p.id] ? delete r[p.id] : r[p.id] = true; maj(); },
    lien: () => ouvrir('lien'), relier: () => ouvrir('relier'), joueurs: () => ouvrir('joueurs'),
    lireLien() { const c = codeDe($('#lien').value); c ? ouvrir('rejoindre', { code: c }) : dire('Ce code ou ce lien n’est pas complet.'); },
    rejoins() { const m = ui.modale; relierAvec(m, m.code, false, () => { ui.modale = null; ui.entree = ''; dire('Relié à la table'); aller(chezSoi()); }); },
    verifier() { const m = ui.modale; if (!Ligne.essai) { m.erreur = 'Commence par copier le script.'; return dessiner(); } relierAvec(m, Ligne.essai, true, () => { ouvrir('joueurs'); dire('La table est en ligne'); }); },
    copiescript() { const m = ui.modale; Ligne.script().then(copier).then(() => { m.copie = true; m.erreur = ''; dessiner(); }, e => { m.erreur = e.message === 'mac' ? 'Ouvre l’app sur ton Mac, à l’adresse http://localhost:8420.' : 'La copie n’a pas marché. Réessaie.'; dessiner(); }); },
    copielien() { const m = ui.modale; copier(m.code ? `Compagnon : ${m.lien.split('#')[0]}\nCode : ${lisible(m.code)}` : m.lien).then(() => { m.copie = true; dessiner(); }, () => dire('Sélectionne le lien et copie-le à la main.')); },
    codejoueur(v) {
      const m = ui.modale, [t, id] = v.split('|'), p = D.etat.persos.find(x => x.id === id), x = Ligne.membres.find(y => y.id === id), mj = t === 'mj', siens = x && D.etat.persos.filter(q => x.fiches.includes(q.id)); m.erreur = '';
      const pour = (p?.nom || siens?.map(q => q.nom || 'Sans nom').join(' et ')) || '', sansCode = e => { if (e.code !== 'PGRST202') throw e; return Ligne.inviter({ fiche: p?.id ?? siens?.[0]?.id ?? null, nom: pour, autre_mj: mj }); };
      Ligne.vider().then(ok => { if (!ok) throw 0; return Ligne.coder({ fiche: p?.id ?? null, membre: x?.id ?? null, nom: pour, autre_mj: mj }).catch(sansCode); }).then(async c => Object.assign(m, { lien: await Ligne.adresse(c), code: c.length > 12 ? '' : c, copie: false, mj, pour: mj ? 'Pour tes appareils' : pour ? 'Pour le joueur de ' + pour : 'Pour un nouveau joueur' }), () => { m.erreur = 'La table ne répond pas. Réessaie dans un instant.'; }).then(() => { if (ui.modale === m) { dessiner(); $('.feuille').scrollTop = 0; } });
    },
    lierperso(v) {
      const m = ui.modale, [id, pid] = v.split('|'), x = Ligne.membres.find(y => y.id === id), avec = !x.fiches.includes(pid), p = D.etat.persos.find(q => q.id === pid); m.erreur = '';
      Ligne.lier({ membre: id, fiche: pid, avec }).then(() => dire(`${p.nom || 'Personnage'} : ${avec ? 'relié à ce joueur' : 'détaché de ce joueur'}`), e => { m.erreur = e.code === 'PGRST202' ? 'La base doit d’abord apprendre les codes : un script à lancer une fois.' : 'La table ne répond pas. Réessaie dans un instant.'; }).then(() => { if (ui.modale === m) dessiner(); });
    },
    coupe(v) { demander('Couper cet accès ?', 'Le code et les liens de ce joueur cessent de marcher. Sa fiche reste sur la table.', 'Couper', () => { Ligne.couper({ membre: v }).then(() => ouvrir('joueurs'), () => dire('La table ne répond pas. L’accès n’est pas coupé.')); dessiner(); }); },
    quitter() { demander('Quitter la table ?', Ligne.mj ? 'Cet appareil garde ses fiches mais n’envoie et ne reçoit plus rien. Pour revenir, il te faudra ton code de meneur, un lien MJ ou relancer le script.' : 'Cet appareil n’envoie et ne reçoit plus rien. Pour revenir, il te faudra ton code ou ton lien.', 'Quitter', () => { Ligne.quitter(); D.etat.compagnons = []; D.etat.repos = {}; maj(); A.sortir(); }); },
    pret(v) { const m = ui.modale; m.prets = m.prets.includes(v) ? m.prets.filter(x => x !== v) : [...m.prets, v]; dessiner(); },
    tousprets() { ui.modale.prets = D.etat.persos.map(p => p.id); dessiner(); },
    provisions() { const m = ui.modale; m.etape = 2; m.choix = R.repas(D.etat.persos.filter(p => m.prets.includes(p.id))); dessiner(); },
    finlong(v) {
      const m = ui.modale, CLES = ['pv', 'pvTemp', 'mort', 'dvUtilises', 'fatigue', 'compteurs', 'emplSorts', 'faim'], l = D.etat.persos.filter(p => m.prets.includes(p.id));
      const manque = v === 'faim' ? manqueRepas(l, m.choix) : 0;
      const faits = l.map(p => { const avant = D.copie(Object.fromEntries(CLES.map(k => [k, p[k]]))), pris = v === 'mange' ? [] : R.manger(p, m.choix), f = R.faimApres(p, manque); R.reposLong(p, manque); return { id: p.id, nom: p.nom || 'Sans nom', avant, pris, faim: f.faim, fatigue: n(p.fatigue) - n(avant.fatigue) }; });
      l.forEach(p => delete D.etat.repos[p.id]); ui.modale = null; ui.lances = {};
      const menu = faits.filter(f => f.pris.length).map(f => `${f.nom} : ${f.pris.map(x => x.o.nom + (x.nb > 1 ? ' x' + x.nb : '')).join(', ')}`).join('\n'), titre = 'Repos long', las = faits.filter(f => f.fatigue > 0).map(f => f.nom);
      annoncer(l.length > 1 ? { nom: 'Groupe' } : l[0], titre, faits.map(f => f.nom).join(', '), v === 'mange' ? 'Le groupe avait déjà mangé.' : (menu ? 'Provisions partagées\n' + menu : 'Personne n’a mangé.') + (manque ? '\nPas assez à manger\n' + faits.map(f => `${f.nom} : ${jours(f.faim)} sans manger${f.fatigue > 0 ? ', 1 niveau de fatigue' : ''}`).join('\n') : ''),
        `${titre} terminé${v === 'repas' ? ', provisions partagées' : ''}${manque ? (las.length ? `. Fatigue pour ${las.join(', ')}` : ', pas assez mangé') : ''}`, () => faits.forEach(f => { const q = D.etat.persos.find(x => x.id === f.id); if (q) { Object.assign(q, f.avant); R.rendreRepas(q, f.pris); } }));
    },
    jet(v, el) { noter(v, R.lancer({ bonus: n(el.dataset.n), mode: ui.mode }), 20, 1); if (ui.modale?.t === 'detail' && v !== 'Initiative') { ui.modale = null; dessiner(); }
      // L'initiative part à la table : le compteur de rencontre du MJ la reçoit et range le personnage.
      if (v === 'Initiative' && perso()) { const p = perso(), total = ui.jet.total; if (ui.modale?.t === 'detail') ui.modale = null; annoncer(p, 'Initiative', String(total), '', '', null, true, { init: total, pid: p.id }); if (Rencontre.relever().length) maj(); } },
    betejet(v, el) { noter(v, R.lancer({ bonus: n(el.dataset.n), mode: ui.mode }), 20, 1); },
    betedes(v, el) { const d = R.formule(el.dataset.n); if (d) noter(v, R.lancer(d), d.faces, d.nb); },
    famille(v) { const k = 'bete|' + v; ui.ouverts.has(k) ? ui.ouverts.delete(k) : ui.ouverts.add(k); dessiner(); },
    nouvellebete() { ouvrir('editnote', { id: undefined, d: { titre: '', dossier: 'Bestiaire', famille: '', image: '', texte: '', secret: '', fiche: Bestiaire.MODELE } }); },
    modelefiche() { ui.modale.d.fiche = Bestiaire.MODELE; dessiner(); },
    betemet(v) { const x = D.etat.notes.find(y => y.id === v), l = Rencontre.ajouterBete(x); if (route().vue === 'mj') { noter(x.titre + ' : initiative', Rencontre.lancerGroupe(v), 20, 1); ui.regarde = l[0].id; ui.centre = 'rencontre'; } maj(); dire(`${l[0].nom} : dans la rencontre`); },
    beteinit(v) { const x = D.etat.notes.find(y => y.id === v); if (!Rencontre.la().lignes.some(l => l.note === v)) Rencontre.ajouterBete(x); noter(x.titre + ' : initiative', Rencontre.lancerGroupe(v), 20, 1); maj(); },
    rentour(v) { Rencontre.avancer(n(v)); ui.regarde = ''; maj(); $('.ren.tour, .q-l.tour')?.scrollIntoView({ block: 'nearest' }); },
    renpersos() { D.etat.persos.forEach(Rencontre.ajouterPerso); maj(); },
    renbetes() { Rencontre.lancerBetes().forEach(({ note, r }) => noter((D.etat.notes.find(x => x.id === note)?.titre || 'Créature') + ' : initiative', r, 20, 1)); maj(); },
    reninit(v) { const l = Rencontre.la().lignes.find(x => x.id === v); if (l.note) noter((D.etat.notes.find(x => x.id === l.note)?.titre || l.nom) + ' : initiative', Rencontre.lancerGroupe(l.note), 20, 1); else { const r = R.lancer({ bonus: R.calculer(Rencontre.perso(l)).init.total }); l.init = r.total; noter(l.nom + ' : initiative', r, 20, 1); } maj(); },
    renfiche(v) { const l = Rencontre.la().lignes.find(x => x.id === v); l.perso ? aller('perso/' + l.perso) : ouvrir('note', { id: l.note }); },
    renpv(v) { const [id, k] = v.split('|'), l = Rencontre.la().lignes.find(x => x.id === id), p = Rencontre.perso(l); if (p) changerPV(n(k), p); else l.pv = Math.max(0, Math.min(l.pvMax ?? 9999, n(l.pv) + n(k))); maj(); },
    renote(v) { Rencontre.oter(v); maj(); },
    renfin() { demander('Terminer la rencontre ?', 'L’ordre et les PV des créatures sont effacés. Les fiches des personnages ne changent pas.', 'Terminer', () => { Rencontre.finir(); ui.regarde = ''; maj(); dire('Rencontre terminée'); }); },
    degats(v) { const a = R.calculer(perso()).attaques[n(v)], d = R.lireDes(a.de); if (!d) return; noter(a.nom + ' : dégâts', R.lancer({ ...d, bonus: a.bonusDegats }), d.faces, d.nb); },
    de(v) { const nb = Math.min(100, Math.max(1, Math.round(n(ui.nb)))), f = n(v); noter(`${nb}d${f}`, R.lancer({ nb, faces: f, bonus: n(ui.bonus), mode: ui.mode }), f, nb, null); dessiner(); $('.feuille').scrollTop = 0; },
    mode(v) { ui.mode = v; dessiner(); },
    carac(v) { const [k, d] = v.split(','), p = perso(); p.caracs[k] = Math.min(30, Math.max(1, n(p.caracs[k]) + n(d))); maj(); },
    sauv(v) { const p = perso(), a = R.calculer(p).sauv[v].donnee; if (a) return dire(`Maîtrise donnée par ${a} : elle reste cochée.`); p.sauvegardes[v] = !p.sauvegardes[v]; maj(); },
    compmaison(v) { const m = perso().compsMaison[n(v)]; if (!m) return; m.maitrise = (n(m.maitrise) + 1) % 3; maj(); },
    comp(v) { const p = perso(), donnee = R.calculer(p).comp[v].donnee, m = n(p.competences[v]); p.competences[v] = donnee ? (m > 1 ? 0 : 2) : (m + 1) % 3; maj(); },
    ajouteclasse() { perso().classes.push({ nom: '', niveau: 1, de: 8, sousClasse: '' }); maj(); }, retireclasse(v) { perso().classes.splice(n(v), 1); maj(); },
    pvauto() { const p = perso(), v = R.pvConseilles(p), plein = n(p.pv) >= R.calculer(p).pvMax.total; p.pvMax = v; if (plein) p.pv = R.calculer(p).pvMax.total; bornePV(p); maj(); },
    portrait: () => choisirFichier('image/*', async f => { try { perso().portrait = await reduire(f); maj(); } catch (e) { dire('Cette image ne peut pas être lue.'); } }), sansportrait() { perso().portrait = ''; maj(); },
    imageobjet: () => choisirFichier('image/*', async f => { const d = ui.modale?.d; try { d.image = await reduire(f, 320); dessiner(); } catch (e) { dire('Cette image ne peut pas être lue.'); } }), sansimage() { delete ui.modale.d.image; dessiner(); },
    supprimerperso() { const p = perso(); demander('Supprimer ce personnage ?', `${p.nom || 'Ce personnage'} et son sac seront effacés définitivement.`, 'Supprimer', () => { D.etat.persos = D.etat.persos.filter(x => x !== p); D.garder(); A.accueil(); }); },
    met(v) { const [r, b, t] = v.split('|'), o = racine(r); if (!Array.isArray(lire(o, b))) ecrire(o, b, []); lire(o, b).push(D.copie(VIERGE[t])); r === 'p' ? maj() : dessiner(); },
    ote(v) { const [r, b, i] = v.split('|'); lire(racine(r), b).splice(n(i), 1); r === 'p' ? maj() : dessiner(); },
    bascule(v) { const [b, k] = v.split('|'), d = ui.modale.d, l = d[b] || []; d[b] = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; dessiner(); },
    saut(v) { document.getElementById(v)?.scrollIntoView({ block: 'start' }); },
    depli(v) { ui.ouverts.has(v) ? ui.ouverts.delete(v) : ui.ouverts.add(v); dessiner(); }, emplacements: () => ouvrir('emplacements'),
    prepare(v) { const p = perso(), s = p.sorts.find(x => x.id === v), max = R.limitePrep(p); s.prepare = !s.prepare; maj(); if (s.prepare && max && R.prepares(p) > max) dire(`${R.prepares(p)} sorts préparés pour une limite de ${max} : décoches-en un.`); },
    ranger(v) { ui.range = ui.range === v ? '' : v; dessiner(); },
    masquecapa(v) { const p = perso(), l = new Set(p.capasMasquees || []); l.has(v) ? l.delete(v) : l.add(v); p.capasMasquees = [...l]; maj(); },
    filtresorts(v) { ui.filtreSorts = v; dessiner(); },
    empl(v) { const [k, d] = v.split(',').map(Number), e = perso().emplSorts[k]; e.use = Math.min(n(e.max), Math.max(0, n(e.use) + d)); maj(); },
    lancer(v) { const [id, choix] = v.split('|'), p = perso(); incanter(p, p.sorts.find(x => x.id === id), choix); },
    attsort(v) { const p = perso(), s = p.sorts.find(x => x.id === v), l = pourJet(p, s, 'attaque'); if (l) jetAttaque(p, s, l.note); },
    encore(v) { const c = jetsVus.find(x => x.cle === v), p = c && D.etat.persos.find(x => x.id === c.perso), x = p?.sorts.find(y => y.id === c.sort), note = 'Même sort : rien de plus n’est dépensé.'; if (x) c.quoi === 'attaque' ? jetAttaque(p, x, note) : jetSort(p, x, c.niv, { note, sort: x.id, quoi: 'des', niv: c.niv }); },
    fermejet(v) { oteJet(v); },
    annulejet(v) { const c = jetsVus.find(x => x.cle === v); if (!c) return; if (c.geste !== Mouvements.dernier) { dire('Autre chose a été fait depuis : ce sort ne peut plus être annulé d’ici.'); return; } oteJet(v); A.annuler(); },
    lancerobjet(v) { const c = v.lastIndexOf('|'), p = perso(), k = pouvoirDe(p, v.slice(0, c)), x = k?.sorts[n(v.slice(c + 1))]; if (!x) return; annoncer(p, x.nom, 'Sort donné par : ' + k.objet, sortNomme(x.nom)?.description || k.texte, `${p.nom || 'Sans nom'} lance ${x.nom} avec ${k.objet}`); },
    montreeffet(v) { const p = perso(), k = pouvoirDe(p, v); if (k) annoncer(p, k.nom, 'Effet de : ' + k.objet, k.texte, `${k.nom} : noté dans le journal de la table`); },
    montrecapa(v) { const p = perso(), k = R.capacites(p).find(x => idCapa(x) === v); if (k) annoncer(p, k.nom, k.origine || 'Capacité', k.texte, `${k.nom} : noté dans le journal de la table`); },
    videtable() { demander('Vider le chat ?', 'Messages, jets et actions sont effacés pour tout le monde, définitivement. Les fiches ne changent pas.', 'Vider', () => { D.etat.table = []; maj(); }); },
    nivobjet(v) { const c = v.lastIndexOf('|'); ui.nivs[v.slice(0, c)] = n(v.slice(c + 1)); dessiner(); },
    desobjet(v) { const c = v.lastIndexOf('|'), p = perso(), x = pouvoirDe(p, v.slice(0, c)).sorts[n(v.slice(c + 1))], s = sortNomme(x.nom); jetSort(p, s, ui.nivs[v] || n(x.niv) || n(s.niveau)); },
    desort(v) { const p = perso(), s = p.sorts.find(x => x.id === v), l = pourJet(p, s, 'des'); if (l) jetSort(p, s, l.niv || undefined, { note: l.note, sort: s.id, quoi: 'des', niv: l.niv || undefined }); },
    editsort(v) { const s = perso().sorts.find(x => x.id === v); ouvrir('edit', { titre: 'Modifier ce sort', d: D.copie(s), id: s.id, sac: 'sorts' }); },
    oublier(v) { const p = perso(), s = p.sorts.find(x => x.id === v); demander('Retirer ce sort ?', `${s.nom} disparaît de la fiche de ${p.nom || 'ce personnage'}.`, 'Retirer', () => { p.sorts = p.sorts.filter(x => x !== s); maj(); }); },
    volet(v) { ui.volet = v; dessiner(); }, deplie(v) { ui.deplies.has(v) ? ui.deplies.delete(v) : ui.deplies.add(v); dessiner(); },
    element(v) { const [id, liste, pid] = v.split('|'); ouvrir('element', { id, liste, pid }); },
    passera(v) { const m = ui.modale, q = x => D.etat.persos.find(p => p.id === x); geste(Mouvements.passer(q(m.pid), q(v), m.liste, m.id)); },
    reprendre() { const m = ui.modale; geste(Mouvements.reprendre(D.etat.persos.find(p => p.id === m.pid), m.liste, m.id)); },
    annuler() { const r = Mouvements.annuler(); if (!r) return; if (ui.modale?.sort) ui.modale = null; D.etat.persos.forEach(bornePV); maj(); dire(r.ok ? 'Annulé. ' + r.texte : 'Impossible d’annuler : l’élément n’est plus là.'); },
    importbiblio: () => choisirFichier('.csv,.json,.txt,text/csv,application/json', async f => { try { const t = await Import.texte(f);
      // Paquet préparé avec l'app (outils/paquet.py) : bibliothèque et fiches du MJ, ajoutées une seule fois.
      if (/^\s*\{\s*"paquet"/.test(t)) { const l = JSON.parse(t).paquet, nb = D.installer(l); maj(); return dire(nb ? `${nb} éléments ajoutés` : 'Ce paquet est déjà installé.'); }
      const r = Import.lire(t); r.elements.length ? ouvrir('import', r) : dire('Aucun élément trouvé dans ce fichier.'); } catch (e) { dire(e instanceof SyntaxError ? 'Ce fichier est abîmé ou incomplet.' : e.message); } }),
    modele: () => telecharger('modele-bibliotheque.csv', Import.modele(), 'text/csv'),
    importe(v) {
      const B = D.etat.biblio, ajoutes = [], remplaces = [];
      ui.modale.elements.forEach(e => { const i = B.findIndex(b => cleBib(b) === cleBib(e)); if (i < 0) { const x = { ...e, id: D.id() }; B.push(x); ajoutes.push(x.id); } else if (v === 'remplacer' && !ajoutes.includes(B[i].id)) { remplaces.push(B[i]); B[i] = { ...e, id: B[i].id }; suivre(B[i]); } });
      const texte = `Import : ${ajoutes.length} ajouté${ajoutes.length > 1 ? 's' : ''}${remplaces.length ? `, ${remplaces.length} remplacé${remplaces.length > 1 ? 's' : ''}` : ''}`;
      Mouvements.noter(texte, () => { D.etat.biblio = D.etat.biblio.filter(b => !ajoutes.includes(b.id)).map(b => { const a = remplaces.find(r => r.id === b.id); if (a) suivre(a); return a || b; }); return true; });
      geste({ ok: true, texte });
    },
    filtre(v) { ui.filtre = v; dessiner(); },
    page(v) { ui.page = n(v); dessiner(); if (innerWidth >= 900) return void ($('.tiroir').scrollTop = 0); const e = $('.pages'); if (e && e.getBoundingClientRect().top < 60) scrollTo(0, e.getBoundingClientRect().top + scrollY - 72); },
    edit(v) { const b = D.etat.biblio.find(x => x.id === v), t = b?.type || ui.filtre; ouvrir('edit', { titre: (b ? 'Modifier ' : 'Créer ') + UN[t], id: b?.id, d: b ? D.copie(b) : { type: t, nom: '', ...(t === 'sort' ? { niveau: 1 } : t === 'objet' ? { categorie: 'arme', rarete: 'commun', emplacements: [], effets: [] } : t === 'classe' ? { de: 8, capacites: [] } : {}) } }); },
    garder() {
      const m = ui.modale, d = m.d; d.nom = String(d.nom || '').trim(); if (!d.nom) return dire('Il manque le nom.');
      delete d.essai;
      if (m.sac) { const p = perso(), l = p[m.sac], i = l.findIndex(x => x.id === m.id); if (i < 0) l.push({ ...d, id: D.id() }); else { l[i] = d; if (m.sac === 'sac') Object.keys(p.equip).forEach(s => { if (p.equip[s] === d.id && !R.peutAller(d, s)) p.equip[s] = null; }); } }
      else { const i = D.etat.biblio.findIndex(x => x.id === m.id); if (i < 0) D.etat.biblio.push({ ...d, id: D.id() }); else { D.etat.biblio[i] = d; suivre(d); } }
      ui.modale = null; dire('Enregistré'); maj();
    },
    supprimer() { const m = ui.modale; demander('Supprimer de la bibliothèque ?', `${m.d.nom} disparaît de la bibliothèque. Les personnages qui l’ont déjà le gardent.`, 'Supprimer', () => { const b = D.etat.biblio.find(x => x.id === m.id), texte = `${m.d.nom} : supprimé de la bibliothèque`; D.etat.biblio = D.etat.biblio.filter(x => x.id !== m.id); Mouvements.noter(texte, () => { D.etat.biblio.push(b); return true; }); geste({ ok: true, texte }); }); },
    donner: v => ouvrir('donner', { id: v }),
    donnera(v) { const b = D.etat.biblio.find(x => x.id === ui.modale.id), p = D.etat.persos.find(x => x.id === v); geste(Mouvements.donner(p, b)); },
    metessais() { manque().forEach(e => D.etat.biblio.push({ rarete: 'commun', effets: [], ...D.copie(e), id: D.id(), essai: true })); maj(); },
    oteessais() { demander('Supprimer les éléments d’essai ?', 'Seuls les éléments marqués « essai » sont retirés de la bibliothèque.', 'Supprimer', () => { D.etat.biblio = D.etat.biblio.filter(b => !b.essai); maj(); }); },
    exporter: () => telecharger(`compagnon-arda-${new Date().toISOString().slice(0, 10)}.json`, D.exporter(), 'application/json'),
    importer: () => choisirFichier('.json,application/json', async f => { const t = await f.text(); demander('Remplacer les données ?', 'Les fiches et la bibliothèque de cet appareil seront remplacées par celles du fichier.', 'Remplacer', () => { try { D.importer(t) ? (D.installer(LIVRE), D.garder(), Mouvements.vider(), dire('Sauvegarde importée')) : dire('Mémoire pleine : import non enregistré'); } catch (e) { dire('Ce fichier n’est pas une sauvegarde valide.'); } dessiner(); }); }),
  };
  /* ---------- Table en ligne ---------- */
  const codeCourt = t => { const c = String(t || '').replace(/^.*rejoindre\//, '').toUpperCase().replace(/[\s–—-]/g, ''); return /^([2-9A-HJ-NP-Z]{8}|[2-9A-HJ-NP-Z]{12})$/.test(c) ? c : ''; };
  const codeDe = t => (/(?:rejoindre\/|^\s*)([0-9a-f]{64})\s*$/.exec(t || '') || [])[1] || codeCourt(t);
  const lisible = c => c.length > 12 ? c : c.replace(/(.{4})(?=.)/g, '$1-');
  document.addEventListener('submit', e => {
    if (e.target.id !== 'entrer') return; e.preventDefault(); const c = codeDe(ui.code), m = ui.entreeM; if (m.attente) return;
    if (!c) { m.erreur = 'Ce code n’est pas complet.'; return dessiner(); }
    const voulu = ui.entree, va = () => relierAvec(m, c, false, () => { Object.assign(ui, { entree: '', entreeM: {}, code: '' }); dire((voulu === 'mj') === Ligne.mj ? 'Relié à la table' : Ligne.mj ? 'C’est un code de meneur' : 'C’est un code de joueur'); aller(chezSoi()); });
    Ligne.relie && Ligne.etat !== 'refuse' ? demander('Changer d’accès ?', `Cet appareil est relié ${Ligne.mj ? 'comme meneur' : 'comme joueur'}. Pour y revenir, il te faudra ton code ou ton lien.`, 'Changer', va) : va();
  });
  async function copier(t) {
    if (navigator.clipboard && isSecureContext) return navigator.clipboard.writeText(t);
    const e = Object.assign(document.createElement('textarea'), { value: t }); document.body.append(e); e.select(); const ok = document.execCommand('copy'); e.remove(); if (!ok) throw new Error('copie');
  }
  function relierAvec(m, code, garderIci, suite) {
    m.attente = true; m.erreur = ''; dessiner();
    Ligne.rejoindre(code, garderIci).then(() => { Mouvements.vider(); suite(); dessiner(); }, e => { m.attente = false; m.erreur = e.message === 'code_refuse' ? (garderIci ? 'La base ne te reconnaît pas encore : le script copié ici n’a pas été lancé dans Supabase.' : 'Ce code ou ce lien ne marche pas. Demande-en un nouveau au MJ.') : e.code === 'PGRST202' ? 'La base n’est pas prête : lance d’abord le script dans Supabase.' : e.message === 'memoire' ? 'Mémoire de l’appareil pleine.' : 'La table ne répond pas. Vérifie la connexion.'; dessiner(); });
  }
  // Un changement venu d'un autre appareil attend que la saisie, le clic ou le glissement en cours soit fini.
  let aRefaire = false, prets = new Set(Object.keys(D.etat.repos));
  function occupeEcran() { const a = document.activeElement; return gl || appui || attente || $('.tenue') || (a?.closest('#app, #modale') && !a.matches('[data-libre]') && (a.matches('select, [data-pv], #lien') || a.matches('input:not([type=checkbox]), textarea') && a.value !== a.defaultValue)); }
  setInterval(() => { if (!aRefaire || occupeEcran()) return; aRefaire = false; if (ui.modale && !['question', 'joueurs', 'relier', 'lien', 'rejoindre'].includes(ui.modale.t) && route().vue === 'perso' && !perso()) ui.modale = null; try { dessiner(); } catch (e) { ui.modale = null; dessiner(); } }, 300);
  function arrive(info) {
    if (info.arret) { document.body.style.overflow = ''; document.body.innerHTML = `<main class="q-accueil"><div class="q-feuille"><h1>Compagnon</h1><p class="q-sous">Ouvert dans un autre onglet</p><p>Un seul onglet travaille à la fois, pour ne rien mélanger.</p><div class="q-code"><button class="btn v" id="reprendre">Reprendre ici</button></div></div></main>`; $('#reprendre').addEventListener('click', () => location.reload()); return; }
    if (info.premier) { if (Ligne.mj) { const neuf = !D.etat.rencontre; Rencontre.la(); if (D.installer(LIVRE) || neuf) D.garder(); } return; }
    if (info.refermee) dire('Table fermée aux joueurs. Ouvre-la quand la partie commence : tout est resté en place.');
    if (info.change || info.etat || ui.modale?.t === 'joueurs') aRefaire = true;
    const neufs = D.etat.persos.filter(p => D.etat.repos[p.id] && !prets.has(p.id)); prets = new Set(Object.keys(D.etat.repos));
    if (Ligne.mj) { const inits = Rencontre.relever(); if (inits.length) { D.garder(); aRefaire = true; dire('Initiative : ' + inits.join(', ')); } }
    if (!Ligne.joueur) { const a = Jeu.relever(), b = Tour.relever(), dits = [...(a || []), ...(b || [])]; if (a || b) { D.garder(); aRefaire = true; if (dits.length) dire(dits.join('. '), !!a?.retour && !b?.length); } }
    if (Ligne.mj && neufs.length) { if (ui.modale?.t === 'reposlong' && ui.modale.etape !== 2) ui.modale.prets = [...new Set([...ui.modale.prets, ...neufs.map(p => p.id)])]; dire(neufs.map(p => p.nom || 'Sans nom').join(', ') + (neufs.length > 1 ? ' : prêts à dormir' : ' : prêt à dormir')); }
    if (Ligne.joueur && info.neufs.some(x => x.scene) && Jeu.scene()) dire('Le meneur ouvre une scène.');
    else if (Ligne.joueur && info.neufs.length) dire([['Reçu : ', info.neufs.filter(x => x.nom).map(x => x.nom)], ['Note du MJ, à lire dans « Ce que je connais » : ', info.neufs.filter(x => x.note && !x.lieu).map(x => x.note)], ['Sur l’atlas : ', info.neufs.filter(x => x.lieu).map(x => x.note)]].filter(([, l]) => l.length).map(([t, l]) => t + l.join(', ')).join('. '));
    else if (info.corrige && Ligne.joueur) dire('Seul le MJ peut ajouter ou modifier un objet.');
    else if (info.etat && Ligne.etat !== 'ok' && Ligne.relie) dire(ETATS_LIGNE[Ligne.etat]);
  }
  const lienOuvert = () => { if (route().vue !== 'rejoindre') return; const c = codeDe(location.hash); history.replaceState(null, '', '#/'); vue = route(); c ? ouvrir('rejoindre', { code: c }) : dire('Ce lien n’est pas complet.'); };
  // Une race ou une classe corrigée dans la bibliothèque se met à jour sur les fiches qui l'utilisent.
  function suivre(d) { D.etat.persos.forEach(p => [p.race, p.historique, ...(p.classes || [])].forEach(o => { if (o?.libId === d.id) { o.nom = d.nom; o.data = donneesPubliques(d); if (d.type === 'classe') o.de = n(d.de) || 8; } })); }
  const donneesPubliques = b => { const { id, noteMJ, essai, ...r } = D.copie(b); return r; };
  function enlever(p, id) { R.retirer(p, id); p.sac = p.sac.filter(o => o.id !== id); }
  // Les dégâts entament d'abord les PV temporaires ; un soin efface les sauvegardes contre la mort.
  function changerPV(v, p = perso()) {
    if (v < 0) { const t = Math.min(-v, n(p.pvTemp)); p.pvTemp = n(p.pvTemp) - t; p.pv = Math.max(0, n(p.pv) + v + t); }
    else if (v > 0) { p.pv = Math.min(R.calculer(p).pvMax.total, n(p.pv) + v); p.mort = { s: 0, e: 0 }; }
  }
  /* PV écrits directement : « 12 » fixe le total, « +5 » soigne, « -8 » blesse (les temporaires d'abord). */
  function saisirPV(el) {
    const p = perso(), t = el.value.replace(/\s/g, '').replace(/[−–]/g, '-'), x = /^([+-]?)(\d{1,6})$/.exec(t);
    if (el.dataset.pv === 'xp') p.xp = x ? Math.max(0, x[1] ? n(p.xp) + n(t) : n(x[2])) : n(p.xp);
    else if (el.dataset.pv === 'temp') p.pvTemp = t === '' ? 0 : x ? n(x[2]) : n(p.pvTemp);
    else if (x && x[1]) changerPV(n(t), p);
    else if (x) { const avant = n(p.pv); p.pv = Math.min(R.calculer(p).pvMax.total, n(x[2])); if (p.pv > avant) p.mort = { s: 0, e: 0 }; }
    D.garder(); redessiner(el);
  }
  function bornePV(p) { p.pv = Math.max(0, Math.min(n(p.pv), R.calculer(p).pvMax.total)); }
  function telecharger(nom, contenu, type) { const u = URL.createObjectURL(new Blob([contenu], { type })), a = document.createElement('a'); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  function choisirFichier(types, f) { const e = $('#fichier'); e.accept = types; e.value = ''; e.onchange = () => e.files[0] && f(e.files[0]); e.click(); }
  function reduire(f, cote = 480) {
    return new Promise((ok, non) => { const u = URL.createObjectURL(f), i = new Image(); i.onerror = () => { URL.revokeObjectURL(u); non(); }; i.onload = () => { const k = Math.min(1, cote / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.82)); }; i.src = u; });
  }

  /* ---------- Glisser-déposer ----------
     Souris : on tire la ligne. Doigt : appui long, ou poignée. Un seul code pour objets, sorts et capacités. */
  let gl = null, sansClic = 0;
  const cibleSous = () => document.elementFromPoint(gl.x, gl.y)?.closest('[data-depot]');
  function attraper() {
    const [orig, id, liste, pid] = gl.src.split('|');
    const x = orig === 'b' ? D.etat.biblio.find(b => b.id === id) : D.etat.persos.find(p => p.id === pid)?.[liste].find(o => o.id === id);
    if (!x) return lacher(false);
    clearTimeout(gl.minuteur); gl.actif = true; getSelection()?.removeAllRanges(); $('#message').classList.remove('vu');
    gl.fantome = document.createElement('div'); gl.fantome.className = 'fantome'; gl.fantome.textContent = x.nom; document.body.append(gl.fantome);
    if (innerWidth < 900) $('#quai').innerHTML = `<p>Lâche sur un personnage</p><div>${D.etat.persos.map(p => `<div class="ligne" data-depot="${p.id}">${h(p.nom || 'Sans nom')}</div>`).join('') || '<span class="doux">Aucun personnage</span>'}</div>`;
    document.body.classList.add('glisse'); navigator.vibrate?.(15); deplacer(); defiler();
  }
  function deplacer() {
    gl.fantome.style.transform = `translate(${gl.x}px,${gl.y}px)`;
    const c = cibleSous(); if (c === gl.cible) return;
    gl.cible?.classList.remove('survol'); c?.classList.add('survol'); gl.cible = c;
  }
  function defiler() {
    if (!gl?.actif) return;
    // Au bord de l'écran, la page (ou la liste du bas sur téléphone) défile pour atteindre un personnage caché.
    const quai = innerWidth < 900 && $('#quai'), haut = quai ? quai.getBoundingClientRect().top : 58, bas = innerHeight;
    const v = quai && gl.y < haut ? 0 : gl.y < haut + 50 ? -9 : gl.y > bas - 50 ? 9 : 0;
    if (v && (quai || gl.x < ($('.tiroir')?.getBoundingClientRect().left ?? innerWidth))) { quai ? quai.scrollTop += v : scrollBy(0, v); deplacer(); }
    requestAnimationFrame(defiler);
  }
  function lacher(depose) {
    if (!gl) return; const g = gl; clearTimeout(g.minuteur);
    const vers = depose && g.actif ? cibleSous()?.dataset.depot : '';
    gl = null; if (!g.actif) return;
    sansClic = Date.now() + 350; g.fantome.remove(); g.cible?.classList.remove('survol'); document.body.classList.remove('glisse'); $('#quai').innerHTML = '';
    const q = D.etat.persos.find(p => p.id === vers); if (!q) return;
    const [orig, id, liste, pid] = g.src.split('|');
    if (orig === 'b') geste(Mouvements.donner(q, D.etat.biblio.find(b => b.id === id)));
    else if (pid !== vers) geste(Mouvements.passer(D.etat.persos.find(p => p.id === pid), q, liste, id));
  }
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest('[data-glisse]'); if (!el || e.button || !e.isPrimary || ui.modale || e.target.closest('[data-a="donner"]')) return;
    gl = { src: el.dataset.glisse, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, pointeur: e.pointerId };
    if (e.pointerType !== 'mouse' && !e.target.closest('.poignee')) gl.minuteur = setTimeout(attraper, 380);
  });
  document.addEventListener('pointermove', e => {
    if (!gl || e.pointerId !== gl.pointeur) return;
    gl.x = e.clientX; gl.y = e.clientY;
    if (gl.actif) return deplacer();
    const d = Math.hypot(gl.x - gl.x0, gl.y - gl.y0);
    if (gl.minuteur) { if (d > 10) lacher(false); } else if (d > 6) attraper();
  });
  document.addEventListener('pointerup', e => { if (gl && e.pointerId === gl.pointeur) { gl.x = e.clientX; gl.y = e.clientY; lacher(true); } });
  document.addEventListener('pointercancel', () => lacher(false));
  addEventListener('blur', () => lacher(false));
  document.addEventListener('touchmove', e => { if (gl?.actif) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (gl && e.target.closest('[data-glisse]')) e.preventDefault(); });
  document.addEventListener('click', e => { if (Date.now() < sansClic) { e.stopPropagation(); e.preventDefault(); } }, true);

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
    if (el.dataset.a === 'voile') { if (e.target === el && !['edit', 'editnote'].includes(ui.modale.t)) A.fermer(); return; }
    if (J.actif() && J.clic(el.dataset.a, el.dataset.v, el)) return;
    A[el.dataset.a]?.(el.dataset.v, el);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'aplacer') { ui.aplacer = e.target.value; return dessiner(); }
    const el = e.target;
    if (el.dataset.pv) return saisirPV(el);
    if ('mult' in el.dataset) { Rencontre.la().mult = n(el.value) || 1; maj(); return dire(n(el.value) > 1 ? `Dégâts des joueurs sur les créatures : × ${el.value.replace('.', ',')}` : 'Dégâts des joueurs : normaux'); }
    if (el.dataset.ren) { // compteur de rencontre : initiative, mémo, PV (« 12 » fixe, « -8 » blesse, « +5 » soigne)
      const [id, k] = el.dataset.ren.split('|'), l = Rencontre.la().lignes.find(x => x.id === id), t = el.value.replace(/\s/g, '').replace(/[−–]/g, '-'), x = /^([+-]?)(\d{1,4})$/.exec(t); if (!l) return;
      if (k === 'memo') l.memo = el.value.trim();
      else if (k === 'init') l.init = t === '' ? null : x ? n(t) : l.init;
      else if (x) { const p = Rencontre.perso(l); if (p) { if (x[1]) changerPV(n(t), p); else { const avant = n(p.pv); p.pv = Math.min(R.calculer(p).pvMax.total, n(t)); if (p.pv > avant) p.mort = { s: 0, e: 0 }; } } else if (l.pvMax === null) l.pv = l.pvMax = n(x[2]); else l.pv = Math.max(0, Math.min(l.pvMax, x[1] ? n(l.pv) + n(t) : n(t))); }
      D.garder(); return redessiner(el);
    }
    if (el.dataset.a2 === 'origine') {
      const p = perso(), b = D.etat.biblio.find(x => x.id === el.value), o = lire(p, el.dataset.chemin);
      if (b) { Object.assign(o, { nom: b.nom, libId: b.id, data: donneesPubliques(b) }); if (b.type === 'classe') { o.de = n(b.de) || 8; o.sousClasse = ''; } } else { delete o.libId; delete o.data; }
      return maj();
    }
    if (!el.dataset.b) return;
    const o = racine(el.dataset.r), b = el.dataset.b; let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.t === 'n' && !(v === '' && ['vitesse'].includes(b))) v = n(v);
    if (/^(monnaie\.|pvMax|pvTemp|xp|emplSorts\.\d\.max|compteurs\.\d+\.(val|max))/.test(b)) v = Math.max(0, v);
    if (/^classes\.\d+\.niveau$/.test(b)) v = Math.min(20, Math.max(1, Math.round(v)));
    if (/^caracs\./.test(b)) v = Math.min(30, Math.max(1, Math.round(v)));
    if (/^emplSorts/.test(b)) v = Math.min(9, Math.round(v));
    const plein = b === 'pvMax' && n(o.pv) >= R.calculer(o).pvMax.total;
    ecrire(o, b, v);
    if (b === 'pvMax') { if (plein) o.pv = R.calculer(o).pvMax.total; bornePV(o); }
    if (el.dataset.r === 'p' && !D.garder()) dire('Enregistrement impossible : mémoire pleine. Exporte tes fiches.');
    redessiner(el);
  });
  /* Quitter un champ enregistre tout de suite, mais l'écran attend la fin du clic pour se redessiner :
     sinon le champ ou le bouton visé est remplacé pendant le clic, et la saisie ou l'appui sont perdus. */
  let appui = false, attente = null;
  const redessiner = el => { attente = el; if (!appui) setTimeout(finSaisie); };
  function finSaisie() {
    if (!attente || appui) return;
    const a = document.activeElement; if (a?.tagName === 'SELECT' && a !== attente) return; // menu en train de s'ouvrir
    attente = null; dessiner();
  }
  const leve = () => { appui = false; setTimeout(finSaisie); };
  document.addEventListener('pointerdown', () => { appui = true; }, true);
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, leve, true)); addEventListener('blur', leve);
  document.addEventListener('focusout', () => { if (attente) setTimeout(finSaisie); });
  document.addEventListener('input', e => { if (e.target.id === 'code') { ui.code = e.target.value; return; } if (e.target.id === 'chercheq') { ui.q = e.target.value; return dessiner(); } if (e.target.id === 'cherchenote') { ui.cherchenote = e.target.value; const s = e.target.selectionStart; dessiner(); $('#cherchenote').setSelectionRange(s, s); } if (e.target.id === 'cherchebete') { ui.cherchebete = e.target.value; const s = e.target.selectionStart; dessiner(); $('#cherchebete').setSelectionRange(s, s); } if (e.target.id === 'cherche') { ui.cherche = e.target.value; const s = e.target.selectionStart; dessiner(); $('#cherche').setSelectionRange(s, s); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && gl) return lacher(false); if (e.key === 'Escape' && ui.modale) A.fermer(); if (e.key === 'Enter' && e.target.matches('input[data-b],input[data-ren]')) e.target.blur(); });
  // « Nouveau » disparaît quand on quitte la rubrique où l'élément a été vu.
  const J = Joueur({ D, R, h, n, S, ui, btn, E, A, dire, maj, dessiner, noter, annoncer, route, tous, etatsDe, sortNomme, idCapa, premierEmplacement, blocs: { planche, blocMannequin, blocEffets, blocBio, blocSorts, corpsObjet, rations, kg } });
  /* Clic droit chez le meneur : ce qu'on peut faire de ce qui est touché. Ailleurs, les boutons de la ligne, puis les gestes généraux. */
  function menuMeneur(c, x, y) {
    if (c.closest('.j-toile')) {
      const s = Jeu.sousSouris(x, y), q = s?.pion, S1 = Jeu.scene(); if (!S1) return null; const tour = D.etat.rencontre?.lignes.length && ['Tour suivant', () => A.rentour('1')];
      if (!q) return [s?.porte ? 'Porte' : S1.titre, '', [s?.porte ? [s.porte.o ? 'Fermer la porte' : 'Ouvrir la porte', () => Jeu.porte(s.porte)] : 0, '-', ['Voir toute la carte', () => Jeu.zoom('0')], ['Mesurer', () => Jeu.commande('outil|regle')], ['Signaler un endroit', () => Jeu.commande('outil|signal')], '-', tour, [S1.active ? 'Fermer la scène aux joueurs' : 'Ouvrir la scène aux joueurs', () => Jeu.commande('ouvrir')], ['Réglages de la scène', () => Jeu.commande('reglages')], Mouvements.dernier ? ['Annuler le dernier geste', () => A.annuler()] : 0]];
      const pv = q.perso && D.etat.persos.find(p => p.id === q.perso); return [q.nom || 'Pion', pv ? `${n(pv.pv)} PV` : '', [q.perso || q.note ? ['Ouvrir la fiche', () => liensJeu.fiche(q)] : 0, ['PV, états, réglages du pion…', () => { Jeu.sel = { id: q.id }; Jeu.rafraichir(); }], pv ? ['Changer les PV…', () => A.pvde(q.perso)] : 0, pv ? ['États…', () => A.etats(q.perso)] : 0, '-', q.perso ? [q.cache ? 'Ne plus griser (visible)' : 'Griser (se cache)', () => Jeu.regler(q.id, p => { p.cache = !p.cache; })] : 0, q.perso ? 0 : [q.couche === 'mj' ? 'Montrer aux joueurs' : 'Cacher aux joueurs', () => Jeu.regler(q.id, p => { p.couche = p.couche === 'mj' ? 'table' : 'mj'; })], q.perso ? 0 : [q.nomVu ? 'Cacher son nom' : 'Donner son nom aux joueurs', () => Jeu.regler(q.id, p => { p.nomVu = !p.nomVu; })], tour, '-', ['Retirer de la carte', () => Jeu.retirer(q.id)]]];
    }
    const e = c.closest('.q-perso,.q-l,.q-r,.q-fiche,.carte,.depli,.lobj,.att,.comp,.a-rep,.q-atlas,#tableau,#modale .feuille,.q-barre,.q-main,.outils'), vus = new Set(), l = [], id = e?.matches('.q-perso') && e.querySelector('[data-a=regarde]')?.dataset.v.slice(2), titre = (ui.modale ? '' : e?.querySelector('h2,h3,.nom,.n')?.firstChild?.textContent || '').trim();
    if (id) return [titre, '', [['Voir sa fiche ici', () => { ui.centre = 'rencontre'; A.regarde('p-' + id); }], ['Ouvrir la fiche entière', () => A.ouvrir(id)], '-', ['Changer les PV…', () => A.pvde(id)], ['États…', () => A.etats(id)]]];
    if (e?.matches('.a-rep')) l.push(['Ouvrir la note', () => A.voirrepere(e.dataset.v)]);
    else if (e) [...e.querySelectorAll('button[data-a]')].filter(b => b.offsetParent && !b.disabled).forEach(b => { let t = (b.getAttribute('aria-label') || b.querySelector('small') && b.firstChild?.nodeType === 3 && b.firstChild.textContent || b.textContent).trim().replace(/\s+/g, ' ').replace(titre && ' : ' + titre, ''); if (titre && t === titre) t = 'Ouvrir'; if (t.length < 3 || vus.has(t) || l.length > 11) return; vus.add(t); const { a, v } = b.dataset; l.push([t.slice(0, 60), () => { const y = [...document.querySelectorAll(`[data-a="${a}"]`)].find(z => z.dataset.v === v); (y || b).click(); }]); });
    const general = [['Dés…', () => A.des()], Mouvements.dernier ? ['Annuler le dernier geste', () => A.annuler()] : 0, ...(route().vue === 'mj' ? [['Rencontre', () => A.centre('rencontre')], ['Table', () => A.centre('table')], ['Carte', () => A.centre('carte')], ['Atlas', () => A.centre('atlas')], ['Préparer', () => A.biblio()]] : Ligne.joueur ? [['Ma fiche', () => A.accueil()]] : [['Écran du meneur', () => A.ecranmj()]])];
    if (ui.modale) return [$('#modale h2')?.textContent || 'Fenêtre', '', [...l.filter(z => z[0] !== 'Fermer'), '-', ['Fermer', () => A.fermer()]]];
    if (route().vue === 'entree' || route().vue === 'accueil') return null;
    return [(titre || 'Compagnon').slice(0, 50), '', l.length ? l : general];
  }
  const menuPour = (c, x, y) => J.actif() && c.closest('#n-ecran') ? J.menuPour(c, x, y) : menuMeneur(c, x, y);
  Jeu.liens = liensJeu; // le meneur juge les coups même s'il n'a pas ouvert l'onglet « Table »
  Menu.pour = menuPour; Menu.avant = () => { appui = false; lacher(false); Jeu.lacher(); };
  enRoute(); let vue = route();
  addEventListener('hashchange', () => {
    enRoute(); if (route().vue !== 'atlas' && (route().vue !== 'perso' || route().id !== vue.id)) { ui.connu = false; ui.mainid = ''; }
    const p = vue.vue === 'perso' && D.etat.persos.find(x => x.id === vue.id);
    if (p) (RUBRIQUE[vue.sous || 'principal'] || []).forEach(k => p[k].forEach(x => delete x.nouveau));
    if (p) D.garder(); vue = route(); lacher(false); ui.modale = null; dessiner(); lienOuvert();
  });
  const taille = () => innerWidth >= 1340 ? 4 : innerWidth > 1080 && innerWidth < 1100 ? 3 : innerWidth >= 1100 ? 2 : innerWidth >= 900 ? 1 : 0;
  history.scrollRestoration = 'manual'; // une page s'ouvre toujours en haut
  const reduit = () => document.documentElement.style.setProperty('--z', Math.min(1, innerWidth / 980)); reduit();
  let grand = taille(); addEventListener('resize', () => { reduit(); lacher(false); const g = taille(); if (g !== grand) { grand = g; dessiner(); } });
  if (!Ligne.relie && D.installer(LIVRE) && !D.garder()) D.etat.livres = [];
  if (!Ligne.relie) Rencontre.la();
  dessiner(); if (D.erreur) dire(D.erreur);
  Ligne.demarrer(arrive); lienOuvert();
})();
