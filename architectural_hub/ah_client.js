// Architectural Hub connection, shared by the apps the hub hosts (loaded by each app's page).
// Inside the hub, apps share models (made in Space Planner), locations (made in Site Context, with their context buildings
// and labels) and analysis concepts (Envelope and Energy, Daylight Compliance, Cost Estimate, Shadows) through the hub, which
// keeps them and saves them to the project folder. Opened on their own, the apps work as before.
window.AH = (() => {
  const inHub = window.parent !== window;
  let store = { ready: false, models: [], locations: [], concepts: [] }, seq = 0;
  const waits = new Map(), subs = new Set();
  const send = (type, data = {}) => { if (inHub) try { window.parent.postMessage({ ah: 1, type, ...data }, '*'); } catch (e) { console.warn(e); } };
  window.addEventListener('message', e => {
    const d = e.data;
    if (!d || d.ah !== 1 || e.source !== window.parent) return;
    if (d.type === 'store') { store = { concepts: [], ...d.store, ready: true }; for (const f of subs) try { f(store); } catch (err) { console.error(err); } }
    // a key pressed in the hub around the app (Esc), as if pressed in the app
    if (d.type === 'key') (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: d.key, code: d.key, bubbles: true, cancelable: true }));
    if (d.type === 'focus') try { window.__ahFocus?.(d.id); } catch (err) { console.error(err); }
    if (d.type === 'flush') Promise.allSettled([...flushers].map(fn => fn())).then(() => send('flushed'));
    // the hub asks for the active concept, to bring it into SketchUp
    if (d.type === 'export') Promise.resolve().then(() => exporter ? exporter() : null)
      .then(data => send('exported', { reqId: d.reqId, data }), err => { console.error(err); send('exported', { reqId: d.reqId, data: { error: err.message || String(err) } }); });
    if (d.reqId && waits.has(d.reqId)) { waits.get(d.reqId)(d); waits.delete(d.reqId); }
  });
  const ask = (type, data = {}) => new Promise((res, rej) => {
    if (!inHub) return rej(new Error('Not in the Architectural Hub'));
    const reqId = 'r' + (++seq) + Math.random().toString(36).slice(2, 8);
    waits.set(reqId, res);
    send(type, { ...data, reqId });
    setTimeout(() => { if (waits.delete(reqId)) rej(new Error('The hub did not answer')); }, 30000);
  });
  const onStore = f => { subs.add(f); if (store.ready) f(store); };
  // what an app sends to the hub right away when it is about to close
  const flushers = new Set(), onFlush = fn => flushers.add(fn);
  // what the app gives for an export: { app, name, ifc, elements: [{ id, psets: { name: { key: value } } }], building: { pset: {...} }, location, summary }
  let exporter = null;
  const onExport = fn => { exporter = fn; };
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : new Date(t).toLocaleDateString(); };
  // a small JPEG of a concept image, for the project
  const smallImage = src => new Promise(res => {
    if (!src) return res('');
    const im = new Image();
    im.onload = () => { const cv = document.createElement('canvas'); cv.width = 272; cv.height = 204; const x = cv.getContext('2d'); x.fillStyle = '#f1f1f6'; x.fillRect(0, 0, 272, 204); x.drawImage(im, 0, 0, 272, 204); try { res(cv.toDataURL('image/jpeg', 0.82)); } catch { res(''); } };
    im.onerror = () => res('');
    im.src = src;
  });

  // ---------------------------------------------------------------- labels: the badges of Model Labeling
  // badges in the view and the export (Canvas Path2D), so they always match.
  const C = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const ICONS = [
    { id: 'parking', name: 'Parking', d: ['M9 18V6h4.5a3.5 3.5 0 0 1 0 7H9'] },
    { id: 'restaurant', name: 'Restaurant', d: ['M7 3v8', 'M4.5 3v5a2.5 2.5 0 0 0 5 0V3', 'M7 11v10', 'M17 21V3c-2.2 1-3.5 3.5-3.5 7v3H17'] },
    { id: 'cafe', name: 'Café', d: ['M17 8h1a4 4 0 1 1 0 8h-1', 'M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z', 'M6 2v2', 'M10 2v2', 'M14 2v2'] },
    { id: 'culture', name: 'Culture', d: ['M4 4h10v6a5 5 0 0 1-10 0z', 'M7 8h.01', 'M11 8h.01', 'M7.5 12a2 2 0 0 0 3 0', 'M14 9h6v6a5 5 0 0 1-8.5 3.5', 'M15.5 13h.01', 'M18.5 13h.01', 'M15.5 17a2 2 0 0 1 3 0'] },
    { id: 'museum', name: 'Museum', d: ['M3 21h18', 'M5 18h14', 'M6 18v-7', 'M10 18v-7', 'M14 18v-7', 'M18 18v-7', 'M12 3l8 5H4z'] },
    { id: 'shop', name: 'Shop', d: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'] },
    { id: 'market', name: 'Market', d: ['M4 4h16l1 5H3z', 'M3 9a3 3 0 0 0 6 0a3 3 0 0 0 6 0a3 3 0 0 0 6 0', 'M5 12v9h14v-9', 'M10 21v-5h4v5'] },
    { id: 'home', name: 'Housing', d: ['M3 11 12 3l9 8', 'M5 9.5V21h14V9.5', 'M10 21v-6h4v6'] },
    { id: 'office', name: 'Office', d: ['M6 21V3h12v18', 'M3 21h18', 'M9 7h1', 'M14 7h1', 'M9 11h1', 'M14 11h1', 'M9 15h1', 'M14 15h1', 'M11 21v-3h2v3'] },
    { id: 'school', name: 'School', d: ['M22 9 12 4 2 9l10 5 10-5z', 'M6 11v5c3 2.5 9 2.5 12 0v-5', 'M22 9v6'] },
    { id: 'health', name: 'Health', d: ['M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'] },
    { id: 'sport', name: 'Sport', d: ['M6 7v10', 'M18 7v10', 'M3 10v4', 'M21 10v4', 'M6 12h12'] },
    { id: 'bus', name: 'Bus', d: ['M6 3h12a2 2 0 0 1 2 2v12H4V5a2 2 0 0 1 2-2z', 'M4 11h16', 'M7 17v3', 'M17 17v3', 'M7.5 14h.01', 'M16.5 14h.01', 'M2 7v3', 'M22 7v3'] },
    { id: 'train', name: 'Train', d: ['M8 3h8a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a4 4 0 0 1 4-4z', 'M4 11h16', 'M12 3v8', 'M8 14h.01', 'M16 14h.01', 'M8 17l-2 4', 'M16 17l2 4'] },
    { id: 'car', name: 'Car', d: ['M5 17H3v-5l2.5-5h13l2.5 5v5h-2', 'M3 12h18', 'M9.5 17h5', C(7.5, 17, 2), C(16.5, 17, 2)] },
    { id: 'bike', name: 'Bicycle', d: [C(5.5, 17, 3.5), C(18.5, 17, 3.5), 'M5.5 17 10 8h6', 'M5.5 17H12l4-9', 'M10 8l2 9', 'M16 8l2.5 9', 'M8.5 6h3', 'M15 6h2'] },
    { id: 'walk', name: 'Pedestrian', d: [C(13, 4, 2), 'M9 21l2.5-6.5', 'M11.5 14.5 14 17v4', 'M11.5 14.5 13 8', 'M8 12l2-3.5 3-.5 2.5 3 2.5 1'] },
    { id: 'access', name: 'Accessible', d: [C(10, 4, 1.8), 'M10 7v6h5l2 5', 'M7 10.5a5.5 5.5 0 1 0 7.5 7.5'] },
    { id: 'people', name: 'Community', d: [C(9, 7, 3), 'M3 21v-1a6 6 0 0 1 12 0v1', C(17, 8, 2.5), 'M16.5 13.2A5 5 0 0 1 21 18.5V21'] },
    { id: 'play', name: 'Play area', d: [C(12, 4, 2), 'M12 7v7', 'M8 9l4 2 4-2', 'M9 21l3-7 3 7'] },
    { id: 'tree', name: 'Park', d: [C(12, 9, 6), 'M12 15v7', 'M9 22h6'] },
    { id: 'water', name: 'Water', d: ['M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z'] },
    { id: 'sun', name: 'Sun', d: [C(12, 12, 4), 'M12 2v2', 'M12 20v2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M2 12h2', 'M20 12h2', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'] },
    { id: 'view', name: 'Viewpoint', d: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', C(12, 12, 3)] },
    { id: 'entrance', name: 'Entrance', d: ['M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5', 'M10 17l5-5-5-5', 'M15 12H3'] },
    { id: 'music', name: 'Events', d: ['M9 18V5l12-2v13', C(6, 18, 3), C(18, 16, 3)] },
    { id: 'noise', name: 'Noise', d: ['M11 5 6 9H2v6h4l5 4z', 'M15.5 8.5a5 5 0 0 1 0 7', 'M19 5a10 10 0 0 1 0 14'] },
    { id: 'info', name: 'Information', d: ['M12 11v7', 'M12 6.5h.01'] },
    { id: 'star', name: 'Highlight', d: ['M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z'] },
    { id: 'pin', name: 'Place', d: ['M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z', C(12, 10, 2.5)] },
    { id: 'text', name: 'Number or letter', d: [] },
  ];
  const ICON = Object.fromEntries(ICONS.map(i => [i.id, i]));
  
  const iconPaths = new Map();
  const iconPath = id => { if (!iconPaths.has(id)) iconPaths.set(id, new Path2D((ICON[id]?.d || []).join(' '))); return iconPaths.get(id); };
  const iconSvg = id => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${(ICON[id]?.d || []).map(d => `<path d="${d}"/>`).join('')}</svg>`;
  const TAG_FONT = '"Open Sans", "Segoe UI", system-ui, Arial, sans-serif';
  // The body of a label t ({type: 'badge' | 'label' | 'text', icon, text}) centred at x, y (CSS pixels), at scale k.
  // Returns its half height, so a leader can stop at its edge.
  function drawTag(ctx, t, x, y, k = 1, sel = false) {
    ctx.save();
    ctx.shadowColor = 'rgba(20,25,30,.35)'; ctx.shadowBlur = 6 * k; ctx.shadowOffsetY = 2 * k;
    let half;
    if (t.type === 'badge') {
      const r = 14 * k; half = r;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#0063a3'; ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2 * k; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r - 1 * k, 0, Math.PI * 2); ctx.stroke();
      if (t.icon === 'text' || !ICON[t.icon]?.d.length) {
        const s = String(t.text || '?').slice(0, 3), fs = r * (s.length > 2 ? 0.72 : s.length > 1 ? 0.88 : 1.05);
        ctx.font = `700 ${fs}px ${TAG_FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y + fs * 0.04);
      } else {
        const sc = r * 1.12 / 24;
        ctx.translate(x - 12 * sc, y - 12 * sc); ctx.scale(sc, sc);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(iconPath(t.icon));
        ctx.setTransform(ctx.getTransform().scale(1 / sc, 1 / sc));
      }
    } else {
      const fs = 12.5 * k, free = t.type === 'text';
      ctx.font = `${free ? 700 : 600} ${free ? fs * 1.1 : fs}px ${TAG_FONT}`;
      const lines = String(t.text || ' ').split('\n'), w = Math.max(...lines.map(l => ctx.measureText(l).width)), lh = fs * 1.3;
      const pw = free ? 2 : fs * 0.7, ph = free ? 1 : fs * 0.38, W = w + pw * 2, H = lines.length * lh + ph * 2;
      half = H / 2;
      if (!free) { ctx.beginPath(); ctx.roundRect(x - W / 2, y - H / 2, W, H, 4 * k); ctx.fillStyle = '#0063a3'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 1.5 * k; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      lines.forEach((l, i) => {
        const ty = y - H / 2 + ph + lh * (i + 0.5);
        if (free) { ctx.lineWidth = 3.5 * k; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.strokeText(l, x, ty); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#252a2e'; }
        else ctx.fillStyle = '#ffffff';
        ctx.fillText(l, x, ty);
      });
      if (sel) { ctx.shadowColor = 'transparent'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.strokeStyle = '#da212c'; ctx.strokeRect(x - W / 2 - 3, y - H / 2 - 3, W + 6, H + 6); }
    }
    if (sel && t.type === 'badge') { ctx.shadowColor = 'transparent'; ctx.lineWidth = 2; ctx.strokeStyle = '#da212c'; ctx.beginPath(); ctx.arc(x, y, half + 4, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    return half;
  }
  // A label standing on its spot (ax, ay): a dot, a short upright leader and the body above it
  function drawTagAt(ctx, t, ax, ay, k = 1, sel = false, lift = 26) {
    const by = ay - lift * k;
    ctx.save();
    ctx.strokeStyle = '#0e416c'; ctx.lineWidth = 1.5 * k; ctx.setLineDash([4 * k, 3 * k]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, by); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(ax, ay, 3.5 * k, 0, Math.PI * 2); ctx.fillStyle = '#0e416c'; ctx.fill(); ctx.lineWidth = 1.2 * k; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.restore();
    const cy = by - (t.type === 'badge' ? 14 * k : 12 * k), half = drawTag(ctx, t, ax, cy, k, sel);
    return { x: ax, y: cy, half };
  }

  // ---------------------------------------------------------------- locations
  // With no location from Site Context, the apps use this one.
  const DEFAULT_LOC = { id: 'default', name: 'Denver, Colorado', lat: 39.7392, lon: -104.9903, isDefault: true, address: 'Default location' };
  const locations = () => store.locations || [];
  const loc = id => locations().find(l => l.id === id) || DEFAULT_LOC;
  // a new concept takes the location of the model it comes from, else the newest location, else the default one
  const defaultLocId = () => [...locations()].sort((a, b) => b.updated - a.updated)[0]?.id || 'default';
  let pendingLoc = null, pendingNorth = 0, pendingSite = null;
  // Where a model stands on its site, as the design app placed it: a site point (E metres east, N north of the pin) is at
  // IFC (x, y) = Rcw(n)·(E − px, N − py) + (ox, oy), with n the model's true north (degrees clockwise). AI Builder moves
  // the building on the site (site.x, site.y); Space Planner puts the pin on its plan (site.at, plan y runs south).
  function siteXf(rec) {
    const s = rec?.site, n = +(rec?.north ?? rec?.state?.north ?? 0) || 0;
    if (rec?.state?.siteXf) return rec.state.siteXf;
    if (!s) return null;
    if (rec.source === 'AI Builder') return { px: +s.x || 0, py: +s.y || 0, ox: 0, oy: 0, n };
    if (rec.source === '3D Planner') return { px: 0, py: 0, ox: +(s.at?.[0] || 0), oy: +(s.at?.[1] || 0), n };
    if (rec.source === 'Space Planner') return { px: 0, py: 0, ox: +(s.at?.[0] || 0), oy: -(s.at?.[1] || 0), n };
    return null;
  }
  const takeSite = () => { const x = pendingSite; pendingSite = null; return x; };
  // The buildings around a location (from Site Context) as one THREE group in the model's IFC coordinates (metres, z up),
  // placed by xf as above. The app turns and moves the group into its own scene. Null when the location has none.
  async function contextGroup(THREE, locId, xf, merge) {
    if (!locId || locId === 'default') return null;
    const L = await fullLocation(locId), items = (L?.data?.items || []).filter(it => !it.site);
    if (!items.length) return null;
    const x = xf || { px: 0, py: 0, ox: 0, oy: 0, n: 0 }, t = (x.n || 0) * Math.PI / 180, cs = Math.cos(t), sn = Math.sin(t);
    const v2 = ([e, n]) => { const u = e - x.px, v = n - x.py; return new THREE.Vector2(u * cs + v * sn + x.ox, -u * sn + v * cs + x.oy); };
    const geos = [];
    for (const it of items) for (const so of it.solids || []) {
      try {
        const shape = new THREE.Shape(so.poly.outer.map(v2));
        for (const h of so.poly.holes || []) shape.holes.push(new THREE.Path(h.map(v2)));
        const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.5, so.h - (so.minH || 0)), bevelEnabled: false });
        geo.translate(0, 0, so.minH || 0); geo.deleteAttribute('uv'); geos.push(geo);
      } catch (e) { /* a bad footprint */ }
    }
    if (!geos.length) return null;
    const g = new THREE.Group(), list = merge ? [merge(geos)] : geos;
    if (merge) geos.forEach(q => q.dispose());
    const mat = new THREE.MeshLambertMaterial({ color: 0xdcdde3 }), edge = new THREE.LineBasicMaterial({ color: 0x6a6e79, transparent: true, opacity: 0.35 });
    for (const geo of list) {
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), edge));
    }
    g.name = 'Context buildings';
    g.userData.count = items.length;
    return g;
  }
  // the switch for a concept's context buildings, under its location
  const ctxRow = (c, n) => `<label class="ah-ctx" title="The buildings around the site, from Site Context"><input type="checkbox" class="switch" data-ah-ctx ${c.ctxOn !== false ? 'checked' : ''} ${n ? '' : 'disabled'}>Context buildings<small>${n ? `${n} around the site` : c.loc && c.loc !== 'default' ? 'None at this location' : 'Choose a location from Site Context'}</small></label>`;
  // true north of a model, degrees clockwise from the model's north (the site turned in Space Planner)
  const takeNorth = () => { const n = pendingNorth; pendingNorth = 0; return n; };
  const takeLoc = () => { const l = pendingLoc; pendingLoc = null; return l && locations().some(x => x.id === l) ? l : defaultLocId(); };
  const locOptions = c => {
    const cur = loc(c.loc).id;
    return locations().map(l => `<option value="${esc(l.id)}" ${l.id === cur ? 'selected' : ''}>${esc(l.name)}</option>`).join('') +
      `<option value="default" ${cur === 'default' ? 'selected' : ''}>${locations().length ? 'Default: ' : ''}${esc(DEFAULT_LOC.name)}</option>`;
  };
  // a location for an export (the model's geo-location in SketchUp)
  const locPayload = (id, north = 0) => { const l = loc(id); return { name: l.name, lat: l.lat, lon: l.lon, north: +north || 0, city: l.city || '', country: l.country || '', isDefault: !!l.isDefault }; };
  const fmtLL = l => `${Math.abs(l.lat).toFixed(3)}° ${l.lat >= 0 ? 'N' : 'S'}, ${Math.abs(l.lon).toFixed(3)}° ${l.lon >= 0 ? 'E' : 'W'}`;
  const locRow = c => `<div class="ah-loc"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
    <label>Location<select data-ah-loc title="${inHub ? 'Locations come from Site Context' : 'Open the app in the Architectural Hub to use locations from Site Context'}">${locOptions(c)}</select></label>
    <span class="ah-coord">${fmtLL(loc(c.loc))}</span></div>`;
  function bindLoc(c, onChange) {
    const sel = document.querySelector('.concept.active select[data-ah-loc]');
    if (!sel || !c) return;
    sel.onchange = () => { c.loc = sel.value; const l = loc(c.loc); sel.closest('.ah-loc').querySelector('.ah-coord').textContent = fmtLL(l); onChange?.(c, l); };
  }
  onStore(() => {
    for (const sel of document.querySelectorAll('select[data-ah-loc]')) {
      const id = sel.closest('.concept')?.dataset.id, c = window.__ahConcept?.(id);
      if (c) sel.innerHTML = locOptions(c);
    }
  });
  // A location with its context buildings and labels (cached until the location changes)
  const fullLocs = new Map();
  async function fullLocation(id) {
    const m = locations().find(l => l.id === id);
    if (!m) return null;
    const hit = fullLocs.get(id);
    if (hit && hit.updated === m.updated) return hit;
    const d = await ask('getLocation', { id });
    if (d.location) fullLocs.set(id, d.location);
    return d.location;
  }

  // ---------------------------------------------------------------- analysis concepts in the project
  // Every concept of an analysis app is kept in the project: its name, image, key results and what is needed to make it
  // again (the IFC model and the app's own settings). When the app opens in the hub with no concepts, they come back.
  function publishConcepts({ app, list, state, summary, ifc, every = 3000 }) {
    if (!inHub) return;
    const sigs = new WeakMap();
    const tick = async () => {
      for (const c of list()) {
        const text = c.__ifcSent ? null : ifc(c);
        if (!c.__ifcSent && !text) continue;
        let st, sm;
        try { st = state(c); sm = summary(c); } catch (e) { continue; }
        const sig = JSON.stringify([c.name, (c.thumb || '').length, st, sm]);
        if (sigs.get(c) === sig) continue;
        sigs.set(c, sig);
        c.hubId ||= uid('c-');
        const rec = { id: c.hubId, app, name: c.name, updated: Date.now(), state: st, summary: sm, thumb: await smallImage(c.thumb), from: c.fromName || '' };
        if (text) { rec.ifc = text; c.__ifcSent = true; }
        send('putConcept', { concept: rec });
      }
    };
    setInterval(tick, every);
    onFlush(tick);
  }
  const conceptGone = c => { if (c?.hubId) send('deleteConcept', { id: c.hubId }); };
  function restoreConcepts(app, hasConcepts, restoreOne, done) {
    if (!inHub) return;
    let started = false;
    onStore(async s => {
      if (started) return;
      started = true;
      if (hasConcepts()) return;
      const list = (s.concepts || []).filter(x => x.app === app);
      let n = 0;
      for (const m of list) {
        try {
          const d = await ask('getConcept', { id: m.id });
          if (d.concept?.ifc) { await restoreOne(d.concept); n++; }
        } catch (e) { console.warn('Could not bring back', m.name, e); }
      }
      done?.(n);
    });
  }

  // ---------------------------------------------------------------- model picker
  // Models made in Space Planner; for Cost Estimate also the concepts of Envelope and Energy, with their constructions.
  let dlg = null, pickCb = null, pickSources = ['plan'];
  const APP_NAME = { plan: 'the design apps', energy: 'Envelope and Energy' };
  function ensureDlg() {
    if (dlg) return dlg;
    const st = document.createElement('style');
    st.textContent = `
#ahPick{position:fixed;inset:0;background:rgba(37,42,46,.4);display:grid;place-items:center;z-index:60;padding:16px;font-family:var(--font,"Open Sans",sans-serif)}
#ahPick .ah-dlg{background:#fff;width:min(780px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;box-shadow:0 8px 32px rgba(0,0,0,.25);border-radius:4px}
#ahPick header{padding:16px 20px 12px;border-bottom:1px solid #e0e1e9}
#ahPick h2{font-size:18px;font-weight:600;margin:0;color:#252a2e}
#ahPick header p{margin:4px 0 0;font-size:13px;color:#6a6e79}
#ahPick .ah-body{padding:12px 20px 16px;overflow:auto;min-height:120px}
#ahPick h3{font-size:13px;font-weight:600;color:#353a40;margin:8px 0 8px}
#ahPick .ah-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;margin-bottom:8px}
#ahPick .ah-card{display:flex;flex-direction:column;text-align:left;padding:0;height:auto;background:#fff;border:1px solid #e0e1e9;border-radius:2px;cursor:pointer;color:#252a2e;font:inherit;font-weight:400;overflow:hidden}
#ahPick .ah-card:hover{border-color:#217cbb;box-shadow:0 2px 10px rgba(14,65,108,.18);background:#fff}
#ahPick .ah-card:disabled{cursor:default;opacity:.6;box-shadow:none;border-color:#e0e1e9}
#ahPick .ah-card .im{aspect-ratio:4/3;background:#f1f1f6 center/cover no-repeat;border-bottom:1px solid #e0e1e9}
#ahPick .ah-card b{display:block;font-size:14px;font-weight:600;padding:8px 10px 0}
#ahPick .ah-card span{display:block;font-size:12px;color:#6a6e79;padding:2px 10px 10px}
#ahPick .ah-card span.bad{color:#ab1f26}
#ahPick .ah-empty{text-align:center;color:#6a6e79;font-size:14px;padding:24px 8px}
#ahPick .ah-empty b{display:block;color:#252a2e;font-size:16px;margin-bottom:4px}
#ahPick footer{display:flex;align-items:center;gap:8px;padding:12px 20px;border-top:1px solid #e0e1e9}
#ahPick footer .sp{flex:1}
#ahPick .ah-msg{font-size:13px;color:#6a6e79}
.ah-loc{display:flex;align-items:center;gap:8px;margin:10px 0 0;font-size:12px;color:var(--gray-6,#6a6e79)}
.ah-loc svg{flex:none;color:var(--trimble-blue,#0063a3)}
.ah-loc label{display:flex;align-items:center;gap:8px;flex:1;min-width:0}
.ah-loc select{flex:1;min-width:0;width:auto;height:28px;font-size:13px}
.ah-coord{white-space:nowrap;font-variant-numeric:tabular-nums}
.ah-site{display:flex;flex-wrap:wrap;gap:6px 18px;margin:8px 0 0 24px;font-size:12px;color:var(--gray-9,#353a40)}
.ah-site label{display:flex;align-items:center;gap:8px;cursor:pointer}
.ah-rot{width:60px;height:26px;font-size:13px;margin-left:4px}
.ah-site button.text{font-size:12px}
.ah-note{font-size:12px;color:var(--gray-6,#6a6e79);margin:4px 0 0 24px}
.ah-note:empty{display:none}
.ah-ctx{display:flex;align-items:center;gap:8px;margin:8px 0 0 24px;font-size:12px;color:var(--gray-9,#353a40);cursor:pointer}
.ah-ctx small{color:var(--gray-6,#6a6e79);font-size:12px}
.ah-ctx small::before{content:"·";margin:0 6px 0 2px}`;
    document.head.append(st);
    dlg = document.createElement('div');
    dlg.id = 'ahPick'; dlg.hidden = true;
    dlg.innerHTML = `<div class="ah-dlg" role="dialog" aria-modal="true" aria-labelledby="ahPickT">
      <header><h2 id="ahPickT">Add model</h2><p id="ahPickP"></p></header>
      <div class="ah-body" id="ahPickList"></div>
      <footer><button class="outline" id="ahPickPlan">Open Space Planner</button><span class="ah-msg" id="ahPickMsg"></span><span class="sp"></span><button class="outline" id="ahPickCancel">Cancel</button></footer></div>`;
    document.body.append(dlg);
    const close = () => { dlg.hidden = true; pickCb = null; };
    dlg.querySelector('#ahPickCancel').onclick = close;
    dlg.querySelector('#ahPickPlan').onclick = () => { close(); send('openApp', { app: 'plan' }); };
    dlg.addEventListener('mousedown', e => { if (e.target === dlg) close(); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.hidden) { e.stopImmediatePropagation(); close(); } }, true);
    onStore(() => { if (!dlg.hidden) renderPick(); });
    return dlg;
  }
  function renderPick() {
    const list = dlg.querySelector('#ahPickList');
    if (!store.ready) { list.innerHTML = '<div class="ah-empty">Looking for models…</div>'; return; }
    const groups = [];
    if (pickSources.includes('plan')) groups.push(['plan', [...(store.models || [])].sort((a, b) => b.updated - a.updated).map(m => ({ kind: 'model', m, ok: m.hasIfc,
      sub: m.hasIfc ? `${m.source && m.source !== 'Space Planner' ? m.source + ' · ' : ''}${m.stats?.spaces ?? '?'} spaces · ${m.stats?.floors ?? 1} floor${(m.stats?.floors ?? 1) === 1 ? '' : 's'} · ${ago(m.updated)}` : (m.problem || 'Cannot be built yet') }))]);
    if (pickSources.includes('energy')) groups.push(['energy', (store.concepts || []).filter(c => c.app === 'energy' && c.hasIfc).sort((a, b) => b.updated - a.updated).map(m => ({ kind: 'concept', m, ok: true,
      sub: (n => `${n ? `${n} construction${n === 1 ? '' : 's'} chosen` : 'Default constructions'} · ${ago(m.updated)}`)(m.summary?.find(s => s[0] === 'Constructions')?.[1] || 0) }))]);
    const any = groups.some(([, items]) => items.length);
    if (!any) { list.innerHTML = '<div class="ah-empty"><b>No models yet</b>Plan a building in Space Planner or describe one to the AI Builder. Their concepts show up here as models.</div>'; return; }
    list.innerHTML = groups.filter(([, items]) => items.length).map(([src, items]) => `${groups.length > 1 ? `<h3>From ${APP_NAME[src]}${src === 'energy' ? ', with the constructions chosen there' : ''}</h3>` : ''}
      <div class="ah-list">${items.map(({ kind, m, ok, sub }) => `<button class="ah-card" data-kind="${kind}" data-id="${esc(m.id)}" ${ok ? '' : 'disabled'} title="${ok ? 'Add this model' : esc(sub)}">
      <div class="im" style="${m.thumb ? `background-image:url('${m.thumb}')` : ''}"></div><b>${esc(m.name)}</b><span class="${ok ? '' : 'bad'}">${esc(sub)}</span></button>`).join('')}</div>`).join('');
    for (const b of list.querySelectorAll('.ah-card')) b.onclick = async () => {
      const cb = pickCb, msg = dlg.querySelector('#ahPickMsg'), kind = b.dataset.kind;
      msg.textContent = 'Getting the model…';
      try {
        const d = kind === 'model' ? await ask('getModel', { id: b.dataset.id }) : await ask('getConcept', { id: b.dataset.id });
        const rec = d.model || d.concept;
        if (!rec?.ifc) throw new Error('the model has no geometry');
        dlg.hidden = true; pickCb = null; msg.textContent = '';
        pendingLoc = rec.loc || rec.state?.loc || null;
        pendingNorth = +(rec.north ?? rec.state?.north ?? 0) || 0;
        pendingSite = siteXf(rec);
        const name = rec.name.replace(/[\\/:*?"<>|]+/g, '_') + '.ifc';
        cb?.(new File([rec.ifc], name, { type: 'application/x-step' }), rec, kind);
      } catch (e) { msg.textContent = `Could not get the model: ${e.message}`; }
    };
  }
  function pickModel(onFile, opts = {}) {
    ensureDlg();
    pickCb = onFile;
    pickSources = opts.sources || ['plan'];
    dlg.querySelector('#ahPickP').textContent = pickSources.includes('energy')
      ? 'Models come from the design apps (Space Planner, AI Builder), or from Envelope and Energy with the constructions assigned there. Each one you add becomes a new concept.'
      : 'Models come from the design apps: Space Planner and AI Builder. Each one you add becomes a new concept.';
    dlg.querySelector('#ahPickMsg').textContent = '';
    dlg.hidden = false;
    renderPick();
  }
  if (inHub) send('hello', { app: document.title });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureDlg); else ensureDlg();
  return { inHub, send, ask, onStore, uid, smallImage, get store() { return store; }, DEFAULT_LOC, loc, locations, defaultLocId, takeLoc, takeNorth, takeSite, siteXf, contextGroup, ctxRow, locRow, bindLoc, fullLocation, pickModel, fmtLL,
    ICONS, ICON, iconSvg, drawTag, drawTagAt, publishConcepts, conceptGone, restoreConcepts, onFlush, onExport, locPayload };
})();
