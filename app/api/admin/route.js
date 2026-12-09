import { db, json, bad, hashPin, setSession } from '@/lib/server';
export const dynamic = 'force-dynamic';

// Alta de restaurantes (solo Mauricio, con ADMIN_SECRET).
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  if (!process.env.ADMIN_SECRET || b.secret !== process.env.ADMIN_SECRET) return bad('No autorizado', 401);
  if (b.action === 'list') {
    const { data } = await db().from('restaurants').select('slug,name,tables,created_at,pin_owner').order('created_at', { ascending: false });
    return json({ restaurants: (data || []).map(({ pin_owner, ...x }) => ({ ...x, pins: !!pin_owner })) });
  }
  if (b.action === 'entrar') {
    // Abre el panel de un restaurante como dueño (para cargar menú y revisar fichas antes de la instalación).
    const s = String(b.slug || '');
    const { data } = await db().from('restaurants').select('slug').eq('slug', s).maybeSingle();
    if (!data) return bad('No existe ese restaurante', 404);
    await setSession(s, 'owner');
    return json({ ok: true, slug: s });
  }
  const slug = String(b.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 40);
  const ps = String(b.pin_staff || ''), po = String(b.pin_owner || '');
  if (!slug || !b.name) return bad('Faltan datos: nombre y link');
  if ((ps || po) && (!/^\d{4,8}$/.test(ps) || !/^\d{4,8}$/.test(po) || ps === po)) return bad('Si pones PIN, que sean los dos, de 4 a 8 números y distintos. Lo normal es dejarlos vacíos para que el dueño los cree.');
  const { data: r, error } = await db().from('restaurants').insert({
    slug, name: String(b.name).slice(0, 60), info: String(b.info || '').slice(0, 3000), tables: Math.max(1, +b.tables || 12),
    color: /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#3d5a4c', offer: String(b.offer || 'Entrada gratis').slice(0, 40), coupon_days: Math.min(90, Math.max(1, +b.coupon_days || 14)),
    pin_staff: ps ? hashPin(ps) : null, pin_owner: po ? hashPin(po) : null,
  }).select('id,slug').single();
  if (error) return bad(error.message.includes('duplicate') ? 'Ese slug ya existe' : error.message, 400);
  const menu = Array.isArray(b.menu) ? b.menu.slice(0, 400) : [];
  if (!menu.length && b.copy_from) {
    // Sucursal: copia el menú de otro restaurante.
    const { data: src } = await db().from('restaurants').select('id').eq('slug', String(b.copy_from)).maybeSingle();
    if (src) {
      const { data: items } = await db().from('menu_items').select('id,sort,data').eq('restaurant_id', src.id).order('sort');
      if (items?.length) await db().from('menu_items').insert(items.map((m) => ({ ...m, restaurant_id: r.id })));
    }
  }
  if (menu.length) {
    await db().from('menu_items').insert(menu.map((m, i) => { const { id, orden, ...data } = m; return { restaurant_id: r.id, id: String(id || 'x' + i).slice(0, 40), sort: i, data }; }));
  }
  return json({ ok: true, slug: r.slug });
}
