/* Atlas (meneur et joueurs) : une carte est une note du dossier « Cartes », un repère est la rubrique « repere » d'une note ({carte, x, y, genre}, en %).
   Ce fichier dessine et gère le zoom et les gestes. Rien de secret ici : cartes et repères sont dans les notes.
   Chez un joueur, il n'y a que les cartes et les lieux montrés, et rien ne se déplace (pas de « bouger »). */
const Atlas = (() => {
  const DESSINS = { city: 'M3 20V10l4-3 4 3v10M11 20V7l5-4 5 4v13M2 20h20', fort: 'M4 20V6h3v3h3V6h4v3h3V6h3v14zM10 20v-5h4v5', forest: 'M12 21v-5M5 16h14L12 9zM7 10h10l-5-7z', cave: 'M3 20c0-9 4-15 9-15s9 6 9 15zM9 20c0-4 1-7 3-7s3 3 3 7', gate: 'M5 21V9a7 7 0 0 1 14 0v12M12 3v18M5 21h14', battle: 'M4 4l14 14M20 4L6 18M3 17l4 4M21 17l-4 4', humanoid: 'M12 4a3 3 0 1 0 .1 0M5 21c0-6 3-9 7-9s7 3 7 9', lieu: 'M12 21c-5-6-7-9-7-12a7 7 0 0 1 14 0c0 3-2 6-7 12zM12 7a2 2 0 1 0 .1 0' };
  const M = { z: 0, x: 0, y: 0, vise: null, tire: false }; let vieille = null, liens = {};
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const oublier = vise => { M.z = 0; M.vise = vise || null; };
  // Au premier affichage : cadrer sur les repères, sinon toute la carte.
  function preparer(reperes) {
    if (M.z) return; const l = M.vise ? [M.vise] : reperes.map(x => x.repere);
    if (!l.length) { M.z = 1; M.cx = M.cy = 50; return; }
    const b = k => [Math.min(...l.map(r => r[k])), Math.max(...l.map(r => r[k]))], [x0, x1] = b('x'), [y0, y1] = b('y');
    M.z = M.vise ? 3 : Math.min(4, Math.max(1, 70 / Math.max(12, x1 - x0))); M.cx = (x0 + x1) / 2; M.cy = (y0 + y1) / 2;
  }
  // Les noms qui se gênent ne s'affichent qu'au survol, au toucher ou en zoomant.
  function noms(v) {
    const pris = [], c = v.querySelector('.a-carte'), W = c.offsetWidth, H = c.offsetHeight, P = [...c.querySelectorAll('.a-rep')], gene = b => pris.some(p => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1]);
    const lieu = e => [parseFloat(e.style.left) / 100 * W, parseFloat(e.style.top) / 100 * H]; P.forEach(e => { const [x, y] = lieu(e); pris.push([x - 15, y - 15, x + 15, y + 15]); });
    P.sort((a, b) => b.classList.contains('on') - a.classList.contains('on')).forEach(e => {
      const [x, y] = lieu(e), t = e.querySelector('span'), l = t.offsetWidth, u = t.offsetHeight / 2;
      const o = [['d', [x + 16, y - u, x + 18 + l, y + u]], ['g', [x - 18 - l, y - u, x - 16, y + u]], ['b', [x - l / 2, y + 16, x + l / 2, y + 17 + 2 * u]], ['h', [x - l / 2, y - 17 - 2 * u, x + l / 2, y - 16]]].find(([, b]) => b[0] > 0 && b[2] < W && !gene(b));
      e.dataset.cote = o ? o[0] : ''; if (o) pris.push(o[1]);
    });
  }
  const html = (carte, src, reperes, choisi, caches) => { preparer(reperes); return `<div class="a-vue"><div class="a-carte" style="width:${M.z * 100}%"><img data-scelle="${h(carte.image)}" ${src ? `src="${h(src)}"` : 'hidden'} alt="Carte : ${h(carte.titre)}" draggable="false">${reperes.map(x => `<button class="a-rep ${x.id === choisi ? 'on' : ''} ${caches && !x.visible ? 'a-cache' : ''}" style="left:${Number(x.repere.x) || 0}%;top:${Number(x.repere.y) || 0}%" data-a="repere" data-v="${h(x.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${DESSINS[x.repere.genre] || DESSINS.lieu}"/></svg><span>${h(x.titre)}</span></button>`).join('')}</div></div>`; };
  const centre = v => { const c = v.querySelector('.a-carte'); if (!c.offsetHeight) return; M.cx = (v.scrollLeft + v.clientWidth / 2) / c.offsetWidth * 100; M.cy = (v.scrollTop + v.clientHeight / 2) / c.offsetHeight * 100; };
  function retenir() { const v = document.querySelector('.a-vue'); vieille = v?.querySelector('img') || null; }
  function monter(v, l) {
    liens = l; if (v.monte) { vieille = null; return; } v.monte = true; const c = v.querySelector('.a-carte'), img = c.querySelector('img');
    if (vieille && vieille.src && vieille.dataset.scelle === img.dataset.scelle) img.replaceWith(vieille); vieille = null; // la même image reste : pas de clignotement
    const im = c.querySelector('img'), cadrer = () => { v.scrollLeft = M.cx / 100 * c.offsetWidth - v.clientWidth / 2; v.scrollTop = M.cy / 100 * c.offsetHeight - v.clientHeight / 2; noms(v); };
    if (im.complete && im.naturalWidth) cadrer(); im.addEventListener('load', cadrer, { once: true });
    v.addEventListener('scroll', () => centre(v), { passive: true });
    v.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); regler(M.z * Math.exp(-e.deltaY * .01)); }, { passive: false });
    let g = null; const point = e => { const b = c.getBoundingClientRect(), p = (a, d, t) => Math.round(Math.min(100, Math.max(0, (a - d) / t * 100)) * 10) / 10; return [p(e.clientX, b.left, b.width), p(e.clientY, b.top, b.height)]; };
    v.addEventListener('pointerdown', e => { if (e.button) return; const r = liens.bouger && e.target.closest('.a-rep'); if (!r && e.pointerType !== 'mouse') return; g = { r, x: e.clientX, y: e.clientY, l: v.scrollLeft, t: v.scrollTop, id: e.pointerId }; });
    v.addEventListener('pointermove', e => {
      if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!M.tire && Math.hypot(dx, dy) < 6) return;
      if (!M.tire) { M.tire = true; v.setPointerCapture(e.pointerId); v.classList.add('a-tire'); }
      if (g.r) { [g.px, g.py] = point(e); g.r.style.left = g.px + '%'; g.r.style.top = g.py + '%'; } else { v.scrollLeft = g.l - dx; v.scrollTop = g.t - dy; }
    });
    const fin = e => { if (!g || e.pointerId !== g.id) return; const k = g, bouge = M.tire; g = null; M.tire = false; v.classList.remove('a-tire'); if (!bouge) return; M.bouge = Date.now(); if (k.r && k.px !== undefined && e.type === 'pointerup') liens.bouger(k.r.dataset.v, k.px, k.py); else liens.fini(); };
    v.addEventListener('pointerup', fin); v.addEventListener('pointercancel', fin);
    // Le clic qui suit un glissement ne compte pas.
    v.addEventListener('click', e => { if (Date.now() - (M.bouge || 0) < 80) { e.stopPropagation(); return; } if (v.closest('.a-place') && !e.target.closest('.a-rep')) liens.poser(...point(e)); }, true);
  }
  function regler(z) { M.z = Math.min(8, Math.max(1, z)); const v = document.querySelector('.a-vue'), c = v.querySelector('.a-carte'), { cx, cy } = M; c.style.width = M.z * 100 + '%'; v.scrollLeft = cx / 100 * c.offsetWidth - v.clientWidth / 2; v.scrollTop = cy / 100 * c.offsetHeight - v.clientHeight / 2; noms(v); }
  return { html, monter, retenir, oublier, zoom: v => regler(v === '0' ? 1 : v === '+' ? M.z * 1.5 : M.z / 1.5), get tire() { return M.tire; } };
})();
