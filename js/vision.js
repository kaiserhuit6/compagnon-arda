/* Brouillard de guerre : qui voit quoi. Calculs seulement, l'écran est dans jeu.js.
   Repère : la carte fait toujours 1000 de large et S.h de haut. Une case fait 1000 / S.cols.
   Un mur : { id, k, a: [x1, y1, x2, y2], o } ; k = m mur, f obstacle (on voit, on ne passe pas), r rideau (on passe, on ne voit pas), p porte, s porte secrète ; o = ouverte.
   Clarté : 0 noir, 128 pénombre, 255 plein jour. */
const Vision = (() => {
  const N = 240; // largeur des grilles gardées en mémoire (exploré, brouillard à la main)
  const haut = S => Math.max(1, Math.round(N * S.h / 1000)), pas = S => 1000 / S.cols, unites = (S, m) => m / (S.metres || 1.5) * pas(S);
  const n = x => Number.isFinite(Number(x)) ? Number(x) : 0;

  /* Grilles rangées en texte court : valeur puis longueur, par suites. */
  function ranger(g) { let s = '', i = 0; while (i < g.length) { let j = i; while (j < g.length && g[j] === g[i]) j++; s += g[i] + (j - i).toString(36) + '.'; i = j; } return s; }
  function deranger(t, S) { const g = new Uint8Array(N * haut(S)); let i = 0; for (const x of String(t || '').split('.')) { if (!x) continue; const l = parseInt(x.slice(1), 36) || 0; g.fill(Number(x[0]) || 0, i, i + l); i += l; } return g; }

  const ferme = w => 'ps'.includes(w.k) && !w.o;
  const murs = (S, passage) => (S.murs || []).filter(w => w.k === 'm' || ferme(w) || w.k === (passage ? 'f' : 'r')).map(w => w.a);
  // Deux segments se croisent-ils ? Sert aux déplacements.
  function croise(ax, ay, bx, by, [cx, cy, dx, dy]) {
    const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy, d = rx * sy - ry * sx; if (Math.abs(d) < 1e-9) return false;
    const t = ((cx - ax) * sy - (cy - ay) * sx) / d, u = ((cx - ax) * ry - (cy - ay) * rx) / d; return t >= 0 && t <= 1 && u >= -1e-6 && u <= 1 + 1e-6;
  }
  const bloque = (S, ax, ay, bx, by) => murs(S, true).some(m => croise(ax, ay, bx, by, m));

  const abrite = (S, ax, ay, bx, by) => murs(S).some(m => croise(ax, ay, bx, by, m)); // un mur entre les deux

  /* Ce qu'on voit depuis un point : un rayon vers chaque bout de mur, et juste à côté. */
  function polygone(px, py, L, h) {
    const T = [...L, [-2, -2, 1002, -2], [1002, -2, 1002, h + 2], [1002, h + 2, -2, h + 2], [-2, h + 2, -2, -2]], k = T.length, X = new Float64Array(k), Y = new Float64Array(k), SX = new Float64Array(k), SY = new Float64Array(k), A = [];
    T.forEach(([a, b, c, d], i) => { X[i] = a - px; Y[i] = b - py; SX[i] = c - a; SY[i] = d - b; for (const t of [Math.atan2(b - py, a - px), Math.atan2(d - py, c - px)]) A.push(t - 1e-5, t, t + 1e-5); });
    A.sort((a, b) => a - b); const P = []; let vieux = NaN;
    for (const a of A) {
      if (a === vieux) continue; vieux = a; const rx = Math.cos(a), ry = Math.sin(a); let m = Infinity;
      for (let i = 0; i < k; i++) { const d = rx * SY[i] - ry * SX[i]; if (d < 1e-12 && d > -1e-12) continue; const t = (X[i] * SY[i] - Y[i] * SX[i]) / d; if (t < 0 || t >= m) continue; const u = (X[i] * ry - Y[i] * rx) / d; if (u >= -1e-9 && u <= 1 + 1e-9) m = t; }
      if (m < Infinity) P.push(px + rx * m, py + ry * m);
    }
    return P;
  }
  // Un mur hors de portée d'une lumière ne compte pas pour elle.
  const proches = (L, x, y, r) => L.filter(([a, b, c, d]) => { const dx = c - a, dy = d - b, l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((x - a) * dx + (y - b) * dy) / l)) : 0; return Math.hypot(a + t * dx - x, b + t * dy - y) <= r; });

  let toiles = {}; const toile = (nom, W, H) => { const t = toiles[nom] || (toiles[nom] = document.createElement('canvas').getContext('2d', { willReadFrequently: true })); if (t.canvas.width !== W || t.canvas.height !== H) { t.canvas.width = W; t.canvas.height = H; } t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.globalAlpha = 1; return t; };
  let memoire = new Map(), marque = ''; // vues déjà calculées, tant que les murs ne changent pas
  function vueDe(S, L, x, y, r) { const c = x.toFixed(1) + '|' + y.toFixed(1) + '|' + (r ? r.toFixed(1) : ''); let p = memoire.get(c); if (!p) { if (memoire.size > 400) memoire.clear(); memoire.set(c, p = polygone(x, y, r ? proches(L, x, y, r) : L, S.h)); } return p; }
  const chemin = (c, P, k) => { c.beginPath(); for (let i = 0; i < P.length; i += 2) c.lineTo(P[i] * k, P[i + 1] * k); c.closePath(); };
  const disque = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

  /* La clarté de chaque point de la carte pour un groupe d'yeux.
     pions : ceux qui éclairent ({x, y, lum: [vive, faible]}, en mètres) ; yeux : ceux qui regardent ({x, y, nuit, aveugle}). */
  function clarte(S, pions, yeux, W = 720) {
    const H = Math.max(1, Math.round(W * S.h / 1000)), k = W / 1000, M = toile('m' + W, W, H); M.fillStyle = S.fog === 'aucun' ? '#fff' : '#000'; M.fillRect(0, 0, W, H);
    if (S.fog === 'vision') {
      const L = murs(S), m = L.join(';') + S.h; if (m !== marque) { marque = m; memoire.clear(); }
      const C = toile('c' + W, W, H), B = toile('b' + W, W, H), c = pas(S); C.fillStyle = S.ambiance === 'nuit' ? '#000' : S.ambiance === 'penombre' ? '#808080' : '#fff'; C.fillRect(0, 0, W, H);
      if (S.ambiance !== 'jour') [...(S.lums || []).filter(l => l.on !== false), ...pions.filter(p => p.lum && p.lum[1] > 0).map(p => ({ x: p.x, y: p.y, v: p.lum[0], f: p.lum[1] }))].forEach(l => {
        const f = unites(S, Math.max(n(l.v), n(l.f))), v = unites(S, n(l.v)); if (!f) return;
        C.save(); chemin(C, vueDe(S, L, l.x, l.y, f), k); C.clip(); C.globalCompositeOperation = 'lighten'; C.fillStyle = '#808080'; disque(C, l.x * k, l.y * k, f * k); if (v) { C.fillStyle = '#fff'; disque(C, l.x * k, l.y * k, v * k); } C.restore();
      });
      yeux.forEach(e => {
        B.globalCompositeOperation = 'copy'; B.drawImage(C.canvas, 0, 0); B.globalCompositeOperation = 'lighter';
        if (n(e.nuit) > 0) { B.fillStyle = '#7f7f7f'; disque(B, e.x * k, e.y * k, unites(S, n(e.nuit)) * k); } // noir vu comme pénombre, pénombre comme jour
        B.globalCompositeOperation = 'lighten'; B.fillStyle = '#808080'; disque(B, e.x * k, e.y * k, c * .75 * k);
        B.globalCompositeOperation = 'destination-in'; B.fillStyle = '#000';
        if (e.aveugle) disque(B, e.x * k, e.y * k, c * .75 * k); else { chemin(B, vueDe(S, L, e.x, e.y), k); B.fill(); }
        M.globalCompositeOperation = 'lighten'; M.drawImage(B.canvas, 0, 0);
      });
    }
    if (S.fog !== 'aucun' && S.voile) { // zones ouvertes ou fermées à la main par le meneur
      const g = deranger(S.voile, S), h = haut(S), Z = toile('z', N, h), I = Z.createImageData(N, h);
      for (let i = 0; i < g.length; i++) { const q = g[i]; if (q) { const v = q === 1 ? 255 : 0; I.data[4 * i] = I.data[4 * i + 1] = I.data[4 * i + 2] = v; I.data[4 * i + 3] = 255; } }
      Z.putImageData(I, 0, 0); M.globalCompositeOperation = 'source-over'; M.imageSmoothingEnabled = true; M.drawImage(Z.canvas, 0, 0, W, H);
    }
    const d = M.getImageData(0, 0, W, H).data, niv = new Uint8Array(W * H); for (let i = 0; i < niv.length; i++) niv[i] = d[4 * i];
    return { W, H, niv, en: (x, y) => { const i = Math.floor(x * k), j = Math.floor(y * k); return i < 0 || j < 0 || i >= W || j >= H ? 0 : niv[j * W + i]; } };
  }
  // Les lumières de couleur, à poser par-dessus la carte avant le brouillard.
  function lueurs(S, lums, W = 480) {
    const l = S.fog === 'aucun' ? [] : lums.filter(x => x.c && x.on !== false && Math.max(n(x.v), n(x.f)) > 0); if (!l.length) return null;
    const k = W / 1000, H = Math.max(1, Math.round(W * S.h / 1000)), T = toile('l' + W, W, H), L = murs(S); T.clearRect(0, 0, W, H);
    l.forEach(x => { const r = unites(S, Math.max(n(x.v), n(x.f))), g = T.createRadialGradient(x.x * k, x.y * k, 0, x.x * k, x.y * k, r * k); g.addColorStop(0, x.c + '90'); g.addColorStop(.5, x.c + '55'); g.addColorStop(1, x.c + '00'); T.save(); chemin(T, polygone(x.x, x.y, proches(L, x.x, x.y, r), S.h), k); T.clip(); T.fillStyle = g; disque(T, x.x * k, x.y * k, r * k); T.restore(); });
    return T.canvas;
  }
  const SEUIL = 60;
  // Un pion se voit dès qu'un morceau de lui est éclairé.
  function seVoit(c, S, p) { const r = pas(S) * Math.max(.5, n(p.t) || 1) * .38; if (c.en(p.x, p.y) > SEUIL) return true; for (let i = 0; i < 8; i++) if (c.en(p.x + r * Math.cos(i * Math.PI / 4), p.y + r * Math.sin(i * Math.PI / 4)) > SEUIL) return true; return false; }
  // Ajoute à la mémoire (grille de 0 et de 1) ce qui est vu maintenant. Vrai si quelque chose de neuf.
  function retenir(g, c, S) { const h = haut(S); let neuf = false; for (let j = 0; j < h; j++) { const y = Math.min(c.H - 1, Math.floor((j + .5) * c.H / h)); for (let i = 0; i < N; i++) if (!g[j * N + i] && c.niv[y * c.W + Math.floor((i + .5) * c.W / N)] > SEUIL) { g[j * N + i] = 1; neuf = true; } } return neuf; }
  // L'image du brouillard, à poser sur la carte. force : 1 chez le joueur, moins chez le meneur, qui voit au travers.
  function ombre(c, S, explore, force = 1) {
    const { W, H, niv } = c, O = toile('o', W, H), I = O.createImageData(W, H), d = I.data, h = haut(S), T = new Uint8Array(256), U = new Uint8Array(256);
    for (let v = 0; v < 256; v++) { const a = v >= 128 ? .42 * (255 - v) / 127 : 1 - .58 * v / 128; T[v] = 255 * a * force; U[v] = 255 * Math.min(a, .72) * force; }
    for (let y = 0, i = 0; y < H; y++) { const l = Math.min(h - 1, Math.floor(y * h / H)) * N; for (let x = 0; x < W; x++, i++) { const q = 4 * i; d[q] = 9; d[q + 1] = 8; d[q + 2] = 10; d[q + 3] = (explore && explore[l + Math.floor(x * N / W)] ? U : T)[niv[i]]; } }
    O.putImageData(I, 0, 0); return O.canvas;
  }
  return { N, haut, pas, unites, ranger, deranger, murs, bloque, abrite, polygone, lueurs, clarte, seVoit, retenir, ombre, SEUIL };
})();
