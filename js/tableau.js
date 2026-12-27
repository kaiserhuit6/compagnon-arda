/* Tableau d'aventure : la carte de la région, sur laquelle toute la table écrit et dessine (repris de la page « Aventure » de Roll20).
   Un élément est remplacé, jamais modifié sur place : ligne.js compare les versions. Coordonnées : celles de la page Roll20, 1750 x 1167. */
const Tableau = (() => {
  const D = Donnees, L = 1750, H = 1167, NS = 'http://www.w3.org/2000/svg';
  const COULEURS = [['encre', 'Encre', '#20140a'], ['rouge', 'Rouge', '#a01818'], ['bleu', 'Bleu', '#1d4f8c'], ['vert', 'Vert', '#2f6b2a'], ['orange', 'Orange', '#e8590c']];
  const OUTILS = [['main', 'Déplacer', 'M8 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1V4a1.5 1.5 0 0 1 3 0v6m0-4.500a1.500 1.500 0 0 1 3 0V13m0-4a1.500 1.500 0 0 1 3 0v5a7 7 0 0 1-7 7h-1c-3 0-4.500-1.500-6-4l-2.500-4.500c-.8-1.500 1-2.800 2.200-1.500L8 14'], ['crayon', 'Dessiner', 'M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4'], ['texte', 'Écrire', 'M5 7V5h14v2M12 5v14M9 19h6'], ['repere', 'Repère', 'M12 21c4-5 6-8 6-11a6 6 0 0 0-12 0c0 3 2 6 6 11zM12 12.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z'], ['gomme', 'Gomme', 'M8 19l-4-4L14 5l6 6-8 8zM9 10l6 6M12 19h8']];
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), n = x => Number.isFinite(Number(x)) ? Number(x) : 0, r1 = x => Math.round(x * 10) / 10;
  const teinte = c => (COULEURS.find(x => x[0] === c) || COULEURS[0])[2];
  let boite = null, svg, monde, calque, outils, liens = {}, vue = null, outil = 'main', coul = 'encre', gros = false, pile = [], doigts = new Map(), geste = null, pince = null;

  /* Dessin */
  function chemin(p) { // courbe qui passe au milieu des points
    if (p.length < 6) return `M${n(p[0])} ${n(p[1])}L${n(p[2] ?? p[0]) + (p.length < 4 ? .1 : 0)} ${n(p[3] ?? p[1])}`;
    let s = `M${n(p[0])} ${n(p[1])}`; for (let i = 2; i < p.length - 2; i += 2) s += `Q${n(p[i])} ${n(p[i + 1])} ${(n(p[i]) + n(p[i + 2])) / 2} ${(n(p[i + 1]) + n(p[i + 3])) / 2}`;
    return s + `L${n(p[p.length - 2])} ${n(p[p.length - 1])}`;
  }
  function element(x) {
    const c = teinte(x.c), a = `data-el="${h(x.id)}" class="el-${h(x.t)}"`;
    if (x.t === 'trait' && Array.isArray(x.p)) { const d = chemin(x.p); return `<g ${a}><path d="${d}" stroke="transparent" stroke-width="22"/><path d="${d}" stroke="${c}" stroke-width="${n(x.e) || 3}"/></g>`; }
    if (x.t === 'texte') { const s = Math.min(60, Math.max(8, n(x.s) || 18)); return `<g ${a} transform="translate(${n(x.x)} ${n(x.y)})"><rect class="papier" rx="4"/><text font-size="${s}" fill="${c}">${String(x.texte || '').split('\n').map((l, i) => `<tspan x="0" y="${r1(s * (1 + i * 1.3))}">${h(l) || ' '}</tspan>`).join('')}</text></g>`; }
    if (x.t === 'repere') return `<g ${a} transform="translate(${n(x.x)} ${n(x.y)})"><circle r="16" fill="transparent"/><circle r="7" fill="${c}" stroke="#f3e6c4" stroke-width="2"/><text font-size="19" stroke-width="3.500" font-weight="700" fill="${c}" x="13" y="6">${h(x.texte)}</text></g>`;
    return '';
  }
  function rafraichir() {
    if (!boite) return;
    if (!geste) calque.innerHTML = D.etat.tableau.filter(x => !Jeu.demandes.includes(x.t)).sort((a, b) => (a.t === 'trait' ? 0 : 1) - (b.t === 'trait' ? 0 : 1)).map(element).join('');
    calque.querySelectorAll('.papier').forEach(p => { const b = p.nextSibling.getBBox(); for (const [k, v] of [['x', b.x - 7], ['y', b.y - 3], ['width', b.width + 14], ['height', b.height + 6]]) p.setAttribute(k, v); });
    boite.dataset.outil = outil;
    outils.innerHTML = `<div class="puces">${OUTILS.map(([k, nom, d]) => `<button class="outil ${outil === k ? 'on' : ''}" data-a="taboutil" data-v="${k}" aria-pressed="${outil === k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${nom}</span></button>`).join('')}<button class="outil" data-a="tabannule" ${pile.length ? '' : 'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2"/></svg><span>Annuler</span></button></div>
      ${['crayon', 'texte', 'repere'].includes(outil) ? `<div class="puces">${COULEURS.map(([k, nom, c]) => `<button class="pastille ${coul === k ? 'on' : ''}" style="--c:${c}" data-a="tabcouleur" data-v="${k}" aria-label="${nom}" aria-pressed="${coul === k}"></button>`).join('')}${outil === 'crayon' ? `<button class="btn" data-a="tabtrait" aria-pressed="${gros}">${gros ? 'Trait épais' : 'Trait fin'}</button>` : ''}</div>` : ''}`;
  }

  /* Vue : x, y = coin du monde à l'écran, k = échelle */
  const taille = () => svg.getBoundingClientRect();
  function cadrer() {
    const t = taille(), min = Math.min(t.width / L, t.height / H); vue.k = Math.min(6, Math.max(min, vue.k));
    const borne = (v, monde, ecran) => monde <= ecran ? (ecran - monde) / 2 : Math.min(0, Math.max(ecran - monde, v));
    vue.x = borne(vue.x, L * vue.k, t.width); vue.y = borne(vue.y, H * vue.k, t.height);
    monde.setAttribute('transform', `translate(${vue.x} ${vue.y}) scale(${vue.k})`);
  }
  function autour(f, px, py) { const k = vue.k; vue.k = Math.min(6, Math.max(.05, k * f)); vue.x = px - (px - vue.x) * vue.k / k; vue.y = py - (py - vue.y) * vue.k / k; cadrer(); }
  // À l'ouverture : tout voir sur un grand écran, la carte sur un téléphone.
  function ajuster(tout) { const t = taille(), z = tout || t.width > 700 ? [0, 0, L, H] : [0, 520, 890, 647]; vue = { x: 0, y: 0, k: Math.min(t.width / z[2], t.height / z[3]) }; vue.x = t.width / 2 - (z[0] + z[2] / 2) * vue.k; vue.y = t.height / 2 - (z[1] + z[3] / 2) * vue.k; cadrer(); }
  const zoom = v => { const t = taille(); v === '0' ? ajuster(true) : autour(v === '+' ? 1.4 : 1 / 1.4, t.width / 2, t.height / 2); };
  const point = e => { const t = taille(); return [Math.min(L, Math.max(0, r1((e.clientX - t.left - vue.x) / vue.k))), Math.min(H, Math.max(0, r1((e.clientY - t.top - vue.y) / vue.k)))]; };

  /* Changements. « pile » : de quoi revenir en arrière, sur cet appareil seulement. */
  function changer(l, retour) { // l : [identifiant, nouvel élément ou null]
    const avant = l.map(([i]) => [i, D.etat.tableau.find(x => x.id === i) || null]);
    const m = new Map(l), T = D.etat.tableau.filter(x => !m.has(x.id) || m.get(x.id)).map(x => m.get(x.id) || x), la = new Set(T.map(x => x.id));
    D.etat.tableau = [...T, ...l.filter(([i, x]) => x && !la.has(i)).map(([, x]) => x)];
    if (!retour) { pile.push(avant); if (pile.length > 50) pile.shift(); }
    liens.change();
  }
  const poser = x => changer([[x.id, x]]), oter = ids => { if (ids.length) changer(ids.map(i => [i, null])); };
  // Un élément effacé revient sous un nouvel identifiant : la base garde la trace de l'effacement.
  function annuler() { const a = pile.pop(); if (!a) return; const neuf = new Map(); changer(a.map(([i, x]) => { if (!x || D.etat.tableau.some(y => y.id === i)) return [i, x]; const id = D.id(); neuf.set(i, id); return [id, { ...x, id }]; }), true); pile.forEach(p => p.forEach(e => { if (neuf.has(e[0])) { e[0] = neuf.get(e[0]); if (e[1]) e[1] = { ...e[1], id: e[0] }; } })); }
  function alleger(p, seuil) { // retire les points qui ne changent pas la forme
    const garde = new Set([0, p.length / 2 - 1]), file = [[0, p.length / 2 - 1]];
    while (file.length) { const [a, b] = file.pop(), ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay, d = Math.hypot(dx, dy); let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const x = p[2 * i] - ax, y = p[2 * i + 1] - ay, e = d ? Math.abs(x * dy - y * dx) / d : Math.hypot(x, y); if (e > m) { m = e; k = i; } } if (m > seuil) { garde.add(k); file.push([a, k], [k, b]); } }
    return [...garde].sort((a, b) => a - b).flatMap(i => [p[2 * i], p[2 * i + 1]]);
  }
  const decale = (x, dx, dy) => x.t === 'trait' ? { ...x, p: x.p.map((v, i) => r1(v + (i % 2 ? dy : dx))) } : { ...x, x: r1(n(x.x) + dx), y: r1(n(x.y) + dy) };

  /* Souris, doigt, stylet */
  const sous = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#tableau [data-el]');
  function gommer(e) { // un geste rapide saute des points : on regarde aussi entre les deux
    const a = geste.dernier || { clientX: e.clientX, clientY: e.clientY }, dx = e.clientX - a.clientX, dy = e.clientY - a.clientY, pas = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
    for (let i = 1; i <= pas; i++) { const g = sous({ clientX: a.clientX + dx * i / pas, clientY: a.clientY + dy * i / pas }); if (g && !geste.ids.has(g.dataset.el)) { geste.ids.add(g.dataset.el); g.style.opacity = .15; } }
    geste.dernier = { clientX: e.clientX, clientY: e.clientY };
  }
  const ecart = () => { const [a, b] = [...doigts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  function bas(e) {
    if (e.button > 0 && e.pointerType === 'mouse') return;
    svg.setPointerCapture(e.pointerId); doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (doigts.size === 2) { if (geste?.trait) geste.trait.remove(); geste = null; rafraichir(); pince = ecart(); return; } // deux doigts : zoom
    if (doigts.size > 2) return;
    const [x, y] = point(e); geste = { x, y, ex: e.clientX, ey: e.clientY, vx: vue.x, vy: vue.y, bouge: false };
    if (outil === 'crayon') { geste.p = [x, y]; geste.trait = document.createElementNS(NS, 'path'); geste.trait.setAttribute('stroke', teinte(coul)); geste.trait.setAttribute('stroke-width', gros ? 7 : 3); geste.trait.setAttribute('d', chemin(geste.p)); calque.append(geste.trait); }
    else if (outil === 'gomme') { geste.ids = new Set(); gommer(e); }
    else { const g = sous(e); geste.id = g?.dataset.el; if (outil === 'main' && g) geste.g = g; }
  }
  function va(e) {
    if (!doigts.has(e.pointerId)) return; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pince) { if (doigts.size < 2) return; const m = ecart(), t = taille(); vue.x += m.x - pince.x; vue.y += m.y - pince.y; autour(m.d / pince.d, m.x - t.left, m.y - t.top); pince = m; return; }
    if (!geste) return; const dx = e.clientX - geste.ex, dy = e.clientY - geste.ey; if (Math.hypot(dx, dy) > 5) geste.bouge = true;
    if (geste.p) { (e.getCoalescedEvents?.() || []).concat(e).forEach(c => { const [x, y] = point(c), p = geste.p; if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) * vue.k > 1.5) p.push(x, y); }); geste.trait.setAttribute('d', chemin(geste.p)); }
    else if (geste.ids) gommer(e);
    else if (!geste.bouge) return;
    else if (geste.g) { const el = D.etat.tableau.find(x => x.id === geste.id); if (el) { const t = el.t === 'trait' ? [0, 0] : [n(el.x), n(el.y)]; geste.g.setAttribute('transform', `translate(${t[0] + dx / vue.k} ${t[1] + dy / vue.k})`); } }
    else { vue.x = geste.vx + dx; vue.y = geste.vy + dy; cadrer(); }
  }
  function haut(e) {
    if (!doigts.delete(e.pointerId)) return;
    if (pince) { if (!doigts.size) { pince = null; rafraichir(); } return; }
    const g = geste; geste = null; if (!g) return;
    if (e.type === 'pointercancel') return rafraichir();
    if (g.p) { // un très long trait est coupé : la table refuse les éléments trop lourds
      const p = alleger(g.p, .7 / vue.k), l = []; for (let i = 0; i < p.length; i += 1498) { const m = p.slice(i ? i - 2 : 0, i + 1498), id = D.id(); l.push([id, { id, t: 'trait', c: coul, e: gros ? 7 : 3, p: m }]); } return changer(l);
    }
    if (g.ids) return g.ids.size ? oter([...g.ids]) : rafraichir();
    const el = D.etat.tableau.find(x => x.id === g.id), dx = (e.clientX - g.ex) / vue.k, dy = (e.clientY - g.ey) / vue.k;
    if (g.bouge && g.g && el) return poser(decale(el, dx, dy));
    if (g.bouge) return rafraichir();
    if (el && el.t !== 'trait') return liens.texte(el, el.t);
    if (outil === 'texte') return liens.texte({ id: D.id(), t: 'texte', x: g.x, y: g.y, c: coul, s: '19', texte: '' }, 'texte');
    if (outil === 'repere') return liens.texte({ id: D.id(), t: 'repere', x: g.x, y: g.y, c: coul, texte: '' }, 'repere');
    rafraichir();
  }
  function monter(b, l) {
    liens = l; if (boite === b) return; boite = b; doigts.clear(); geste = pince = null;
    b.innerHTML = `<svg class="toile" role="img" aria-label="Carte de la région et notes du groupe"><g class="monde"><image href="images/tableau/fond.jpg" width="${L}" height="${H}" preserveAspectRatio="none"/><image href="images/tableau/carte.webp" x="3.500" y="535" width="875" height="628" preserveAspectRatio="none"/><g class="calque"></g></g></svg>
      <div class="zooms"><button class="btn mini" data-a="tabzoom" data-v="+" aria-label="Agrandir">+</button><button class="btn mini" data-a="tabzoom" data-v="-" aria-label="Réduire">−</button><button class="btn mini" data-a="tabzoom" data-v="0" aria-label="Voir tout le tableau"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div><div class="outils"></div>`;
    svg = b.querySelector('.toile'); monde = b.querySelector('.monde'); calque = b.querySelector('.calque'); outils = b.querySelector('.outils');
    svg.addEventListener('pointerdown', bas); svg.addEventListener('pointermove', va); svg.addEventListener('pointerup', haut); svg.addEventListener('pointercancel', haut);
    svg.addEventListener('wheel', e => { e.preventDefault(); const t = taille(); autour(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0025)), e.clientX - t.left, e.clientY - t.top); }, { passive: false });
    rafraichir(); document.fonts?.ready.then(rafraichir); if (vue) cadrer(); else ajuster();
    new ResizeObserver((_, o) => { if (boite !== b || !b.isConnected) return o.disconnect(); cadrer(); }).observe(svg);
  }
  return { COULEURS, monter, rafraichir, poser, oter, annuler, zoom, outil(v) { outil = v; rafraichir(); }, couleur(v) { coul = v; rafraichir(); }, epais() { gros = !gros; rafraichir(); } };
})();
