/* Éléments d'essai, à supprimer quand la vraie bibliothèque arrivera.
   Objets et sorts sont maintenant dans livre-drs.js. Race et classe de D&D 5 (document de référence SRD 5.1, licence CC BY 4.0). */
const ESSAI = [
  { type: 'race', nom: 'Nain (essai)', vitesse: 7.5, effets: [{ cible: 'carac.con', val: 2 }], maitrises: [{ type: 'Langue', nom: 'Commun' }, { type: 'Langue', nom: 'Nain' }], capacites: [{ nom: 'Vision dans le noir', niveau: 1, texte: 'Vous voyez à 18 m dans la lumière faible comme dans la lumière vive.' }] },
  { type: 'classe', nom: 'Guerrier (essai)', de: 10, sauvegardes: ['for', 'con'], choixComp: 2, listeComp: ['acrobaties', 'athletisme', 'dressage', 'histoire', 'intimidation', 'perception', 'perspicacite', 'survie'],
    maitrises: [{ type: 'Armure', nom: 'Toutes les armures' }, { type: 'Armure', nom: 'Boucliers' }, { type: 'Arme', nom: 'Armes courantes' }, { type: 'Arme', nom: 'Armes de guerre' }],
    capacites: [{ nom: 'Second souffle', niveau: 1, texte: 'Action bonus : récupérez 1d10 + votre niveau de guerrier en PV. Une fois par repos court ou long.' }, { nom: 'Fougue', niveau: 2, texte: 'Une action supplémentaire pendant votre tour. Une fois par repos court ou long.' }] },
];
