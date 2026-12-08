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
