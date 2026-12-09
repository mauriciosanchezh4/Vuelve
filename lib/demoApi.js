import { api, itemOf } from './shared';

// En la demo nada se guarda: registro, pedidos, mesa y reseñas se simulan en el navegador.
// Solo las preguntas al menú van al servidor (marcadas como demo para no registrarlas).
export function makeDemoApi(menu) {
  const orders = []; let table = null;
  const uuid = () => crypto.randomUUID();
  const statusOf = (o) => { const s = (Date.now() - o.t0) / 1000; return s < 15 ? 'nuevo' : s < 45 ? 'cocinando' : s < 120 ? 'listo' : 'entregado'; };
  return async (slug, path, body) => {
    if (path === 'preguntar') return api(slug, 'preguntar', { ...body, demo: true });
    if (path === 'registro') {
      const ini = String(body.name || 'D').split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase().padEnd(2, 'X');
      return { customer: { code: `${ini}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`, name: body.name, expires_at: new Date(Date.now() + 14 * 864e5).toISOString() } };
    }
    if (path === 'pedido') {
      const counts = {}; for (const k of body.items || []) counts[k] = (counts[k] || 0) + 1;
      const items = Object.entries(counts).map(([k, q]) => { const m = itemOf(menu, k); return m && { n: m.n, p: m.p || 0, q, ok: false }; }).filter(Boolean);
      const o = { id: uuid(), items, note: body.note || '', total: items.reduce((a, i) => a + i.p * i.q, 0), created_at: new Date().toISOString(), t0: Date.now() };
      orders.push(o); return { id: o.id, total: o.total };
    }
    if (path.startsWith('mis-pedidos')) return { orders: orders.map(({ t0, ...o }) => { const status = statusOf({ t0 }); return { ...o, status, items: o.items.map((i) => ({ ...i, ok: status !== 'nuevo' && (status !== 'cocinando' || Date.now() - t0 > 30000) })) }; }), table };
    if (path === 'mesa') {
      const now = new Date().toISOString();
      if (body.action === 'llamar') table = { ...(table || {}), calling_at: now };
      else if (body.action === 'cancelar') table = { ...(table || {}), calling_at: null };
      else table = { ...(table || {}), bill_at: now, bill_total: Math.round(+body.total || orders.reduce((a, o) => a + o.total, 0)) };
      return { ok: true };
    }
    if (path === 'resena') return { google: '' };
    return { ok: true };
  };
}
