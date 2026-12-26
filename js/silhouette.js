/* Silhouette dessinée pour l'app. Chaque zone porte le nom de son emplacement. */
const Silhouette = p => {
  const z = (slot, d, extra = '') => {
    const o = p.equip?.[slot] && Regles.objet(p, p.equip[slot]);
    return `<g class="zone ${o ? 'porte r-' + (o.rarete || 'commun') : ''}" data-a="slot" data-v="${slot}" aria-label="${Regles.NOM_EMPLACEMENT[slot]}" ${extra}>${d}</g>`;
  };
  const m = d => `<path d="${d}"/><path d="${d}" transform="matrix(-1 0 0 1 200 0)"/>`;
  return `<svg class="corps" viewBox="0 0 200 420" role="group" aria-label="Silhouette du personnage">
  ${z('cape', '<path d="M66 82 L134 82 L146 150 L160 352 L128 372 L100 362 L72 372 L40 352 L54 150 Z"/>')}
  ${z('jambes', m('M72 206 L98 206 L98 246 L94 344 L74 344 L68 262 Z'))}
  ${z('pieds', m('M73 348 L95 348 L95 376 L93 392 L58 392 L60 382 L74 370 Z'))}
  ${z('torse', '<path d="M72 84 L92 78 L108 78 L128 84 L132 122 L126 182 L74 182 L68 122 Z"/>')}
  ${z('taille', '<path d="M73 186 L127 186 L129 202 L71 202 Z"/>')}
  <g class="fond">${m('M50 112 L66 116 L62 158 L46 154 Z')}</g>
  ${z('epaules', m('M70 82 L68 112 L46 108 Q46 84 70 82 Z'))}
  ${z('poignets', m('M45 158 L61 162 L56 200 L42 197 Z'))}
  ${z('mains', m('M41 201 L56 204 L56 220 L48 234 L38 228 L37 212 Z'))}
  ${z('cou', '<path d="M90 60 L110 60 L112 75 L100 79 L88 75 Z"/>')}
  ${z('tete', '<path d="M100 10 Q124 10 124 34 L121 50 Q114 60 100 60 Q86 60 79 50 L76 34 Q76 10 100 10 Z"/><path class="trait" d="M84 34 L96 37 M116 34 L104 37 M100 34 L100 54"/>')}
  </svg>`;
};
