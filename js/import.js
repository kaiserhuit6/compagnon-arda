/* Lecture d'une liste pour la bibliothèque : tableau CSV (Numbers, Excel) ou fichier JSON. */
const Import = (() => {
  const R = Regles, n = R.n;
  const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").toLowerCase().trim();
  const COLONNES = ['Type', 'Nom', 'Catégorie', 'Se porte sur', 'Rareté', 'Poids', 'Prix', 'Description', 'Dégâts', 'Dégâts à deux mains', 'Type de dégâts', 'Propriétés', 'Groupe', 'Bonus magique', 'CA', 'Type d’armure', 'PV rendus', 'Rations', 'Effets', 'Niveau', 'École', 'Temps d’incantation', 'Portée', 'Composantes', 'Durée', 'Sauvegarde', 'Note MJ'];
  const TYPES = { objet: 'objet', objets: 'objet', arme: 'objet', armure: 'objet', sort: 'sort', sorts: 'sort', capacite: 'capacite', don: 'capacite' };
  const CATS = { arme: 'arme', armes: 'arme', armure: 'armure', armures: 'armure', bouclier: 'bouclier', boucliers: 'bouclier', bijou: 'bijou', bijoux: 'bijou', vetement: 'vetement', vetements: 'vetement', consommable: 'consommable', consommables: 'consommable', nourriture: 'nourriture', aliment: 'nourriture', aliments: 'nourriture', ration: 'nourriture', rations: 'nourriture', objet: 'objet', objets: 'objet' };
  const RARETES = { commun: 'commun', 'peu commun': 'peu-commun', 'peu-commun': 'peu-commun', rare: 'rare', 'tres rare': 'tres-rare', 'tres-rare': 'tres-rare', legendaire: 'legendaire', artefact: 'artefact' };
  const LIEUX = { ...Object.fromEntries(R.EMPLACEMENTS.map(([k, t]) => [plat(t), k.replace(/^anneau\d/, 'anneau')])), epaule: 'epaules', main: 'main1', doigt: 'anneau' };
  const ARMURES = { legere: 'legere', intermediaire: 'intermediaire', lourde: 'lourde' };
  const GROUPES = { courante: 'Armes courantes', 'armes courantes': 'Armes courantes', 'de guerre': 'Armes de guerre', guerre: 'Armes de guerre', 'armes de guerre': 'Armes de guerre' };
  const CIBLES = { ...Object.fromEntries(R.CIBLES.map(([k, t]) => [plat(t), k])), ca: 'ca', vitesse: 'vitesse', ...Object.fromEntries(R.CARACS.map(([k, t]) => [plat(t), 'carac.' + k])) };

  function tableau(t) {
    t = t.replace(/^\uFEFF/, '');
    const l1 = t.split(/\r?\n/)[0], sep = [';', '\t', ','].sort((a, b) => l1.split(b).length - l1.split(a).length)[0];
    const lignes = []; let l = [], c = '', dans = false;
    for (let i = 0; i < t.length; i++) {
      const x = t[i];
      if (dans) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else dans = false; } else c += x; }
      else if (x === '"' && !c) dans = true;
      else if (x === sep) { l.push(c); c = ''; }
      else if (x === '\n') { l.push(c); lignes.push(l); l = []; c = ''; }
      else if (x !== '\r') c += x;
    }
    if (c || l.length) { l.push(c); lignes.push(l); }
    return lignes.filter(x => x.some(y => y.trim()));
  }
  function depuisTableau(t) {
    const [tete, ...lignes] = tableau(t), remarques = [], elements = [];
    const col = Object.fromEntries((tete || []).map((x, i) => [plat(x), i]));
    if (col.nom === undefined) throw new Error('Il manque la colonne « Nom » sur la première ligne.');
    lignes.forEach((l, i) => {
      const v = nom => String(l[col[plat(nom)]] ?? '').trim(), dit = m => remarques.push(`Ligne ${i + 2}, ${v('Nom') || 'sans nom'} : ${m}`);
      const lu = (nom, table, defaut) => { const x = v(nom); if (!x) return defaut; const r = table[plat(x)]; if (r === undefined) dit(`« ${x} » n’est pas reconnu (${nom})`); return r ?? defaut; };
      const nb = nom => { const x = v(nom), m = /-?\d+([.,]\d+)?/.exec(x); if (x && !m) dit(`« ${x} » n’est pas un nombre (${nom})`); return m ? n(m[0]) : 0; };
      if (!v('Nom')) return dit('ignorée, il manque le nom');
      const type = lu('Type', TYPES, 'objet'), effets = [];
      v('Effets').split('|').map(x => x.trim()).filter(Boolean).forEach(x => {
        const m = /^(.+?)\s*([+\-−]\s*\d+(?:[.,]\d+)?)\s*(?:\((.+)\))?$/.exec(x), cible = m && CIBLES[plat(m[1])];
        cible ? effets.push({ cible, val: n(m[2].replace('−', '-').replace(/\s/g, '')), condition: m[3] || '' }) : dit(`effet « ${x} » non reconnu`);
      });
      const e = { type, nom: v('Nom'), description: v('Description'), noteMJ: v('Note MJ') };
      const props = plat(v('Propriétés'));
      if (type === 'objet') {
        const tp = plat(v('Type'));
        Object.assign(e, { categorie: lu('Catégorie', CATS, CATS[tp] || 'objet'), rarete: lu('Rareté', RARETES, 'commun'), poids: nb('Poids'), prix: v('Prix'), effets, emplacements: [] });
        v('Se porte sur').split(/[,/|]/).map(x => x.trim()).filter(Boolean).forEach(x => { const s = LIEUX[plat(x)]; s ? e.emplacements.includes(s) || e.emplacements.push(s) : dit(`emplacement « ${x} » non reconnu`); });
        if (e.categorie === 'arme') Object.assign(e, { degats: v('Dégâts'), degats2: v('Dégâts à deux mains'), typeDegats: v('Type de dégâts'), portee: v('Portée'), magie: nb('Bonus magique'), classeArme: lu('Groupe', GROUPES, ''), finesse: props.includes('finesse'), deuxMains: props.includes('deux mains'), distance: props.includes('distance'), lancer: props.includes('lancer') });
        if (['armure', 'bouclier'].includes(e.categorie)) Object.assign(e, { caBase: nb('CA'), typeArmure: lu('Type d’armure', ARMURES, '') });
        if (v('PV rendus')) e.soin = v('PV rendus');
        if (e.categorie === 'nourriture') e.rations = nb('Rations');
      } else if (type === 'sort') {
        Object.assign(e, { niveau: Math.min(9, Math.max(0, Math.round(nb('Niveau')))), ecole: v('École'), incantation: v('Temps d’incantation'), portee: v('Portée'), composantes: v('Composantes'), duree: v('Durée'), degats: v('Dégâts'), typeDegats: v('Type de dégâts'),
          sauvegarde: lu('Sauvegarde', Object.fromEntries(R.CARACS.map(([k, t]) => [plat(t), k])), ''), rituel: props.includes('rituel'), concentration: props.includes('concentration'), attaque: props.includes('attaque') });
      } else { e.texte = e.description; delete e.description; Object.assign(e, { origine: plat(v('Type')) === 'don' ? 'Don' : '', effets }); }
      elements.push(e);
    });
    return { elements, remarques };
  }
  function depuisJson(t) {
    const d = JSON.parse(t), l = Array.isArray(d) ? d : d?.biblio, remarques = [];
    if (!Array.isArray(l)) throw new Error('Ce fichier ne contient pas de bibliothèque.');
    const elements = l.filter((e, i) => { const bon = e && typeof e === 'object' && ['objet', 'sort', 'capacite', 'race', 'classe', 'historique'].includes(e.type) && String(e.nom || '').trim(); if (!bon) remarques.push(`Élément ${i + 1} : ignoré, type ou nom manquant`); return bon; }).map(e => {
      const x = JSON.parse(JSON.stringify(e)); delete x.id; delete x.essai; x.nom = String(x.nom).trim();
      ['emplacements', 'effets', 'capacites', 'maitrises', 'competences', 'sauvegardes', 'listeComp', 'sousClasses'].forEach(k => { if (k in x && !Array.isArray(x[k])) delete x[k]; });
      return x;
    });
    return { elements, remarques };
  }
  const lire = t => /^\s*[[{]/.test(t.replace(/^\uFEFF/, '')) ? depuisJson(t.replace(/^\uFEFF/, '')) : depuisTableau(t);
  async function texte(f) { const b = await f.arrayBuffer(); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } }
  function modele() {
    const ex = [
      { Type: 'Objet', Nom: 'Dague', 'Catégorie': 'Arme', 'Se porte sur': 'Main principale, Main secondaire', 'Rareté': 'Commun', Poids: '0,5', Prix: '2 po', 'Dégâts': '1d4', 'Type de dégâts': 'perforants', 'Propriétés': 'finesse, lancer', Groupe: 'Courante', 'Portée': '6/18 m' },
      { Type: 'Objet', Nom: 'Anneau de protection', 'Catégorie': 'Bijou', 'Se porte sur': 'Anneau', 'Rareté': 'Rare', Effets: 'CA +1 | Toutes les sauvegardes +1' },
      { Type: 'Sort', Nom: 'Détection de la magie', Niveau: '1', 'École': 'Divination', 'Propriétés': 'rituel, concentration', 'Temps d’incantation': '1 action', 'Portée': 'Personnelle', Composantes: 'V, S', 'Durée': '10 minutes' },
    ];
    const c = x => /[;"\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
    return '\uFEFF' + [COLONNES, ...ex.map(e => COLONNES.map(k => e[k] || ''))].map(l => l.map(c).join(';')).join('\r\n');
  }
  return { lire, texte, modele, plat };
})();
