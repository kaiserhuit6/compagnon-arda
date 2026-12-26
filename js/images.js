/* Illustration d'un élément : la sienne, sinon la plus simple du même genre. */
const Images = (() => {
  const L = 'images/objets/', B = 'images/base/';
  const BASE = { anneau: L + 'anneau-de-marche-sur-l-eau.jpg', gants: L + 'gants-piegeurs-de-projectiles.jpg', bottes: L + 'bottes-de-sept-lieues.jpg', cape: L + 'cape-de-protection.jpg', capuche: L + 'cape-elfique.jpg',
    amulette: L + 'amulette-d-antidetection.jpg', lunettes: L + 'lunettes-de-nuit.jpg', casque: L + 'heaume-de-comprehension-des-langues.jpg', bracelets: L + 'bracelets-d-archer.jpg', baguette: L + 'baguette-de-detection-de-la-magie.jpg',
    baton: L + 'baton-de-la-vipere.jpg', broche: L + 'broche-de-defense.jpg', bandeau: L + 'bandeau-d-intelligence.jpg', carquois: L + 'carquois-d-ehlonna.jpg', lanterne: L + 'lanterne-de-revelation.jpg', flute: L + 'flute-terrifiante.jpg' };
  ['arbalete', 'arc', 'bouclier', 'corde', 'dague', 'epee', 'fleches', 'hache', 'lance', 'marteau', 'masse', 'sac'].forEach(k => BASE[k] = B + k + '.png');
  ['potion', 'armure', 'parchemin', 'cartes', 'chapeau', 'perle', 'plume', 'gemme', 'embleme', 'fronde', 'ceinture', 'jambes', 'epaules', 'sort', 'capacite', 'outil', 'instrument', 'livre', 'monture', 'vehicule', 'bateau', 'vetement', 'vivres', 'viande', 'poisson', 'fromage', 'fruit', 'boisson', 'plat'].forEach(k => BASE[k] = B + k + '.svg');
  // Genre de l'objet, quand il en dit plus que le nom.
  const GENRES = { 'Monture ou animal': 'monture', 'Véhicule': 'vehicule', Bateau: 'bateau', Poison: 'potion', Potion: 'potion', Viande: 'viande', Poisson: 'poisson', 'Plat cuisiné': 'plat', 'Pain et pâtisserie': 'vivres', 'Laitage et œufs': 'fromage', 'Fruit ou légume': 'fruit', Boisson: 'boisson' };
  // Mots du nom, du plus précis au plus général.
  const MOTS = [[/^(chalemie|cor\b|cornemuse|luth|lyre|tambour|tympanion|viole)/, 'instrument'], [/^(outils|materiel|ustensiles|accessoires|instruments|marteau$|masse$|pelle|pioche|pied-de|grappin|piton|pics en|equipement d|cadenas|menottes|loupe|trousse)/, 'outil'], [/^(livre|grimoire|manuel|traite)\b/, 'livre'], [/^(rations|ble|farine|poulet|sel )/, 'vivres'], [/^(chevre|mouton|cochon|vache|boeuf|bœuf)$/, 'monture'], [/^(costume|habits|tenue|robe)/, 'vetement'], [/^focaliseur.*(baguette|sceptre|houx)/, 'baguette'], [/^focaliseur.*baton/, 'baton'], [/^focaliseur.*cristal/, 'gemme'], [/^focaliseur.*orbe|^boule de cristal|^orbe|^sphere/, 'perle'], [/^sceptre/, 'baguette'], [/^ailes/, 'cape'], [/^robe/, 'vetement'], [/^(dards|flechette)/, 'fleches'], [/^billes de fronde/, 'fronde'], [/^(fouet|filet)/, 'corde'], [/^(coutille|sceptre)/, 'lance'], [/^(merlin|pic de guerre)/, 'marteau'], [/^massue/, 'masse'], [/^jeu de cartes/, 'cartes'], [/^bougie|^lampe/, 'lanterne'],
    [/^bouclier|^ecu|^pavois/, 'bouclier'], [/^potion|^huile|^philtre|^elixir|^fiole|^antidote|^poison/, 'potion'], [/^parchemin|^livre|^grimoire|^lettre/, 'parchemin'], [/^cartes?\b/, 'cartes'], [/^cordes?\b/, 'corde'],
    [/^(anneau|bague|chevaliere)/, 'anneau'], [/^(gant|gantelet|mitaine)/, 'gants'], [/^(botte|chausson|chaussure|sandale)/, 'bottes'], [/^(capuche|capuchon)/, 'capuche'], [/^(cape|mante|manteau)/, 'cape'], [/^lunette/, 'lunettes'], [/^(heaume|casque)/, 'casque'], [/^(chapeau|bonnet)/, 'chapeau'],
    [/^(bandeau|diademe|couronne)/, 'bandeau'], [/^(bracelet|brassard)/, 'bracelets'], [/^(amulette|collier|medaillon|pendentif|talisman)/, 'amulette'], [/^(broche|fibule)/, 'broche'], [/^baguette/, 'baguette'], [/^baton/, 'baton'], [/^ceintur/, 'ceinture'],
    [/^carquois/, 'carquois'], [/^(munition|fleche|carreau)/, 'fleches'], [/^perle/, 'perle'], [/^plume/, 'plume'], [/^(gemme|cristal|fragment|pierre|joyau|rubis|saphir|emeraude|diamant)/, 'gemme'], [/^(embleme|symbole)/, 'embleme'], [/^(poussiere|poudre|sac|bourse)/, 'sac'], [/^(lanterne|torche)/, 'lanterne'], [/^flute/, 'flute'],
    [/arbalete/, 'arbalete'], [/\barcs?\b/, 'arc'], [/fronde/, 'fronde'], [/dague|poignard|couteau/, 'dague'], [/hache/, 'hache'], [/marteau/, 'marteau'], [/masse|gourdin|morgenstern|fleau/, 'masse'], [/lance|javeline|pique|hallebarde|trident|glaive/, 'lance'], [/epee|lame|sabre|rapiere|cimeterre/, 'epee']];
  const LIEU = { tete: 'casque', cou: 'amulette', epaules: 'epaules', cape: 'cape', torse: 'armure', poignets: 'bracelets', mains: 'gants', taille: 'ceinture', jambes: 'jambes', pieds: 'bottes', anneau: 'anneau' };
  const CAT = { arme: 'epee', armure: 'armure', bouclier: 'bouclier', bijou: 'gemme', consommable: 'potion', nourriture: 'vivres' };
  const sienne = o => /^(images\/|data:image\/(jpeg|png|webp);)/.test(o.image || '') ? o.image : '';
  function de(o, genre) {
    if (sienne(o)) return o.image;
    if (genre) return BASE[genre];
    if (GENRES[o.genre]) return BASE[GENRES[o.genre]];
    const nom = Import.plat(o.nom), m = MOTS.find(([r]) => r.test(nom)) || (o.famille && MOTS.find(([r]) => r.test(Import.plat(o.famille))));
    return BASE[m ? m[1] : (o.emplacements || []).map(e => LIEU[e]).find(Boolean) || (o.categorie === 'arme' && o.distance ? 'arc' : CAT[o.categorie]) || 'sac'];
  }
  return { de, sienne };
})();
