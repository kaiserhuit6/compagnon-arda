/* Menu du clic droit, propre au site (demande du MJ) : souris, ou doigt posé un instant sur téléphone.
   « Menu.pour » dit ce qu'il contient selon ce qui est touché ; app.js le fournit. Les champs de texte gardent le menu du navigateur, pour coller et corriger. */
const Menu = (() => {
  const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const boite = Object.assign(document.createElement('div'), { id: 'menu', hidden: true }); boite.setAttribute('role', 'menu'); document.body.append(boite);
  let actions = [], retour = null, pour = () => null, avant = () => {};
  const fermer = () => { if (boite.hidden) return false; boite.hidden = true; actions = []; retour?.isConnected && retour.focus?.({ preventScroll: true }); return true; };
  function montrer(x, y, titre, sous, l) { // l : [texte, action, précision, impossible], ou '-' pour un trait
    l = l.filter(Boolean).filter((a, i, t) => a !== '-' || (i && t[i - 1] !== '-' && i < t.length - 1)); if (!l.length) return; actions = l; retour = document.activeElement;
    boite.innerHTML = `<h3>${h(titre)}${sous ? `<small>${h(sous)}</small>` : ''}</h3>` + l.map((a, i) => a === '-' ? '<hr>' : `<button role="menuitem" data-menu="${i}" ${a[3] ? 'disabled' : ''}><span>${h(a[0])}</span>${a[2] ? `<small>${h(a[2])}</small>` : ''}</button>`).join('');
    boite.hidden = false; boite.style.left = Math.max(8, Math.min(x, innerWidth - boite.offsetWidth - 8)) + 'px'; boite.style.top = Math.max(8, Math.min(y, innerHeight - boite.offsetHeight - 8)) + 'px'; boite.scrollTop = 0;
  }
  function ouvrir(cible, x, y) { if (!cible?.closest || cible.closest('#menu')) return; const r = pour(cible, x, y); if (r) montrer(x, y, ...r); }
  const champ = e => e.target.closest?.('input:not([type=checkbox]):not([type=range]),textarea,select');
  let doigt = false, minuteur = 0, ax = 0, ay = 0, tenu = false;
  document.addEventListener('contextmenu', e => { if (champ(e)) return; e.preventDefault(); if (!doigt && !e.target.closest('.j-toile')) ouvrir(e.target, e.clientX, e.clientY); }); // la carte décide elle-même : le bouton droit la déplace aussi
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest?.('#menu')) fermer(); clearTimeout(minuteur); tenu = false; doigt = e.pointerType !== 'mouse';
    if (e.pointerType !== 'touch' || !e.isPrimary || champ(e) || e.target.closest('#menu,.poignee,.tire,#tableau,.a-vue')) return;
    ax = e.clientX; ay = e.clientY; const c = e.target; minuteur = setTimeout(() => { tenu = true; avant(); ouvrir(c, ax, ay); }, 550);
  }, true);
  document.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - ax, e.clientY - ay) > 8) clearTimeout(minuteur); }, true);
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => clearTimeout(minuteur), true)); document.addEventListener('scroll', () => clearTimeout(minuteur), true);
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-menu]'); if (tenu) { tenu = false; if (!b) { e.preventDefault(); e.stopPropagation(); return; } }
    if (!b) return; e.stopPropagation(); const a = actions[+b.dataset.menu]; fermer(); a?.[1]();
  }, true);
  document.addEventListener('keydown', e => {
    if (boite.hidden) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); fermer(); }
    if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); const l = [...boite.querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement); l[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : l.length - 1)) % l.length]?.focus(); }
  }, true);
  addEventListener('blur', fermer);
  return { montrer, fermer, set pour(f) { pour = f; }, set avant(f) { avant = f; } };
})();
