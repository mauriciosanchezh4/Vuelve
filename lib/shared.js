export const ALG = [['gluten', 'Gluten'], ['lacteos', 'Lácteos'], ['huevo', 'Huevo'], ['nueces', 'Nueces'], ['cacahuate', 'Cacahuate'], ['mariscos', 'Mariscos'], ['pescado', 'Pescado'], ['soya', 'Soya'], ['cerdo', 'Cerdo']];
export const PIC = ['No pica', 'Pica poco', 'Pica medio', 'Pica mucho'];
export const algName = (k) => (ALG.find((a) => a[0] === k) || [k, k])[1];
export const money = (n) => '$' + Math.round(n || 0).toLocaleString('es-MX');
export const tagsOf = (m) => [...((m.alg || []).includes('gluten') ? [] : ['sin gluten']), ...(m.veg ? ['vegetariano'] : []), ...((m.pic || 0) >= 2 ? ['picante'] : [])];
export const fdate = (t) => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
export const ago = (t) => { const m = Math.floor((Date.now() - new Date(t)) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : `hace ${Math.floor(m / 60)} h`; };
export const mins = (t) => Math.max(0, Math.floor((Date.now() - new Date(t)) / 60000));
export function lum(h) { const n = parseInt(h.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
export const brandStyle = (c = '#3d5a4c') => ({ '--acc': c, '--onacc': lum(c) > 0.33 ? '#1b1512' : '#fff' });
export const api = async (slug, path, body) => {
  const r = await fetch(`/api/r/${slug}/${path}`, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Error'), { status: r.status });
  return d;
};
export function itemOf(menu, k) {
  const [id, g] = String(k).split('|');
  const m = menu.find((x) => x.id === id); if (!m) return null; if (!g) return m;
  const gu = menu.find((x) => x.id === g);
  return { ...m, id: k, n: m.n + ' de ' + (gu ? gu.n.toLowerCase() : g), alg: [...new Set([...(m.alg || []), ...(gu?.alg || [])])], veg: !!(m.veg && (gu ? gu.veg : true)), pic: Math.max(m.pic || 0, gu?.pic || 0) };
}
export function beep(freq = 880, times = 2) {
  try {
    const C = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
    for (let i = 0; i < times; i++) {
      const o = C.createOscillator(), g = C.createGain(); o.frequency.value = freq; o.connect(g); g.connect(C.destination);
      const t = C.currentTime + i * 0.25; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.4, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.start(t); o.stop(t + 0.22);
    }
  } catch {}
}

// Respuesta sin IA: busca en las fichas (se usa si no hay llave de Anthropic).
export function localAnswer(menu, q, cart = [], info = '') {
  const nz = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const l = nz(q), vis0 = menu.filter((m) => m.disp !== false), sell = vis0.filter((m) => !m.guisado);
  const vis = /guisad|relleno/.test(l) && vis0.some((m) => m.guisado) ? vis0.filter((m) => m.guisado) : vis0;
  if (/cuanto llevo|mi pedido|carrito|total/.test(l)) return cart.length ? { t: `Llevas ${cart.map((c) => `${c.cantidad} ${c.nombre}`).join(', ')}. Total ${money(cart.reduce((a, c) => a + (c.subtotal_mxn || 0), 0))}.`, ids: [] } : { t: 'Todavía no tienes nada en tu pedido.', ids: [] };
  const hit = vis.map((m) => [m, nz(m.n).split(/\s+/).filter((x) => x.length > 3 && l.includes(x)).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1])[0];
  if (hit) { const m = hit[0], al = (m.alg || []).map((k) => algName(k).toLowerCase()); return { t: `${m.n}: ${String(m.ing || m.d || '').replace(/\.\s*$/, '')}. ${al.length ? 'Contiene ' + al.join(', ') + '.' : 'No tiene alérgenos declarados.'} ${PIC[m.pic || 0]}.${m.notas ? ' ' + m.notas : ''}`, ids: m.guisado ? sell.filter((x) => x.elige).slice(0, 2).map((x) => x.id) : [m.id] }; }
  const TOP = [['estacionamiento|parking|estacion|valet', 'estacion|parking|valet'], ['horario|abren|cierran|hora', 'horario|abr|cierr|hrs|:00'], ['tarjeta|pago|pagar|efectivo|transferencia|amex', 'tarjeta|pago|efectivo|transfer|amex'], ['reserva', 'reserv'], ['wifi|internet', 'wifi|internet'], ['direccion|ubicacion|donde estan|sucursal', 'direcc|ubica|calle|av\\.|col\\.'], ['factura', 'factur'], ['mascota|perro', 'mascota|perro|pet'], ['terraza|aire libre', 'terraza']];
  const topic = TOP.find(([k]) => new RegExp(k).test(l));
  if (topic) {
    const line = String(info || '').split(/[\n.]+/).map((x) => x.trim()).find((x) => new RegExp(topic[1]).test(nz(x)));
    return line ? { t: line + '.', ids: [] } : { t: 'No tengo esa información; pregúntale a tu mesero, con gusto te ayuda.', ids: [], unsure: true };
  }
  const fx = [['gluten', (m) => !(m.alg || []).includes('gluten'), 'Sin gluten:'], ['vegetar', (m) => m.veg, 'Opciones vegetarianas:'], ['lact', (m) => !(m.alg || []).includes('lacteos'), 'Sin lácteos:'], ['cerdo', (m) => !(m.alg || []).includes('cerdo'), 'Sin cerdo:'], ['pica', (m) => (m.pic || 0) >= 2, 'Los que pican:'], ['postre', (m) => /postre/i.test(m.cat), 'De postre:'], ['bebid', (m) => /bebida/i.test(m.cat), 'Para tomar:']].find((f) => l.includes(f[0]));
  if (fx) { const list = vis.filter(fx[1]); return { t: fx[2] + ' ' + list.slice(0, 8).map((m) => m.n).join(', ') + '.', ids: list.filter((m) => !m.guisado).slice(0, 3).map((m) => m.id) }; }
  return { t: 'No estoy seguro de haber entendido. Estos son de los favoritos de la casa; toca cualquier platillo para ver qué lleva, o pregúntale a tu mesero.', ids: sell.slice(0, 3).map((m) => m.id), unsure: true };
}
