/* Tout ce que le MJ donne, reprend ou passe d'un personnage à l'autre.
   Chaque geste sait se défaire tout seul, sans toucher au reste de la fiche. */
const Mouvements = (() => {
  const R = Regles, D = Donnees, n = R.n;
  const LISTE = { objet: 'sac', sort: 'sorts', capacite: 'capacites' };
  const pile = [];
  const qui = id => D.etat.persos.find(p => p.id === id);
  const empilable = o => ['consommable', 'nourriture', 'objet'].includes(o.categorie || 'objet') && !(o.emplacements || []).length;
  const pareil = (a, b) => !!a.libId && a.libId === b.libId && a.nom === b.nom;
  const connait = (p, liste, x) => liste !== 'sac' && p[liste].some(o => pareil(o, x));
  const noter = (texte, annuler) => { pile.push({ texte, annuler }); if (pile.length > 30) pile.shift(); };

  // Ajoute l'élément, ou sa quantité à une ligne identique, et renvoie l'identifiant de la ligne concernée.
  function mettre(p, liste, x) {
    const d = liste === 'sac' && empilable(x) && p.sac.find(o => pareil(o, x));
    if (d) { d.qte = n(d.qte) + Math.max(1, n(x.qte)); d.nouveau = true; return d.id; }
    p[liste].push({ ...x, nouveau: true }); return x.id;
  }
  // Enlève un exemplaire, ou « nb ». « remettre » le replace, équipé au même endroit si la place est libre.
  function oter(pid, liste, id, nb = 1) {
    const p = qui(pid), i = p ? p[liste].findIndex(o => o.id === id) : -1; if (i < 0) return null;
    const o = p[liste][i];
    if (liste === 'sac' && n(o.qte) > nb) {
      o.qte = n(o.qte) - nb;
      return { x: { ...D.copie(o), id: D.id(), qte: nb }, remettre: () => { const q = qui(pid), z = q?.sac.find(y => y.id === id); if (z) z.qte = n(z.qte) + nb; else if (q) q.sac.push({ ...D.copie(o), qte: nb }); return !!q; } };
    }
    const places = liste === 'sac' ? Object.keys(p.equip).filter(s => p.equip[s] === id) : [], original = D.copie(o);
    if (liste === 'sac') R.retirer(p, id);
    p[liste].splice(i, 1);
    return { x: D.copie(o), remettre: () => {
      const q = qui(pid); if (!q) return false;
      q[liste].splice(Math.min(i, q[liste].length), 0, original);
      places.forEach(s => { if (!q.equip[s] && !(s === 'main1' && q.equip.main2 && o.deuxMains) && !(s === 'main2' && R.mainPrise(q))) q.equip[s] = id; });
      return true;
    } };
  }
  const nom = p => p.nom || 'Sans nom';

  function donner(p, b) {
    const liste = LISTE[b.type], x = { ...D.copie(b), libId: b.id, id: D.id() };
    delete x.noteMJ; delete x.essai; // les secrets du MJ restent dans la bibliothèque
    if (liste === 'sac') x.qte = 1;
    if (connait(p, liste, x)) return { ok: false, texte: `${nom(p)} a déjà : ${b.nom}` };
    const id = mettre(p, liste, x), texte = `${b.nom} : donné à ${nom(p)}`;
    noter(texte, () => !!oter(p.id, liste, id)); return { ok: true, texte };
  }
  function reprendre(p, liste, id) {
    const r = oter(p.id, liste, id); if (!r) return { ok: false, texte: 'Cet élément n’est plus là.' };
    const texte = `${r.x.nom} : repris à ${nom(p)}`; noter(texte, r.remettre); return { ok: true, texte };
  }
  // « entreJoueurs » : l'annonce à la table se charge elle-même de l'annulation.
  function passer(p, q, liste, id, nb = 1, entreJoueurs = false) {
    const o = p[liste].find(x => x.id === id); if (!o || p === q) return { ok: false, texte: '' };
    if (connait(q, liste, o)) return { ok: false, texte: `${nom(q)} a déjà : ${o.nom}` };
    nb = liste === 'sac' ? Math.max(1, Math.min(nb, n(o.qte) || 1)) : 1;
    const r = oter(p.id, liste, id, nb); delete r.x.prepare;
    const nid = mettre(q, liste, r.x), texte = `${r.x.nom}${nb > 1 ? ' x' + nb : ''} : de ${nom(p)} à ${nom(q)}`, defaire = () => !!oter(q.id, liste, nid, nb) && r.remettre();
    if (!entreJoueurs) noter(texte, defaire); return { ok: true, texte, defaire };
  }
  function annuler() { const g = pile.pop(); if (!g) return null; return { ok: g.annuler(), texte: g.texte }; }
  return { LISTE, donner, reprendre, passer, annuler, noter, vider: () => { pile.length = 0; }, get dernier() { return pile[pile.length - 1]?.texte || ''; } };
})();
