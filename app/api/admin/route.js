import { db, json, bad, hashPin } from '@/lib/server';
export const dynamic = 'force-dynamic';

// Alta de restaurantes (solo Mauricio, con ADMIN_SECRET).
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  if (!process.env.ADMIN_SECRET || b.secret !== process.env.ADMIN_SECRET) return bad('No autorizado', 401);
  if (b.action === 'list') {
    const { data } = await db().from('restaurants').select('slug,name,tables,created_at').order('created_at', { ascending: false });
    return json({ restaurants: data || [] });
  }
  const slug = String(b.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
  if (!slug || !b.name || String(b.pin_staff || '').length < 4 || String(b.pin_owner || '').length < 4) return bad('Faltan datos: slug, nombre y PINs de 4+ dígitos');
  const { data: r, error } = await db().from('restaurants').insert({
    slug, name: String(b.name).slice(0, 60), info: String(b.info || '').slice(0, 3000), tables: Math.max(1, +b.tables || 12),
    color: /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#3d5a4c', offer: String(b.offer || 'Entrada gratis').slice(0, 40),
    pin_staff: hashPin(b.pin_staff), pin_owner: hashPin(b.pin_owner),
  }).select('id,slug').single();
  if (error) return bad(error.message.includes('duplicate') ? 'Ese slug ya existe' : error.message, 400);
  const menu = Array.isArray(b.menu) ? b.menu.slice(0, 400) : [];
  if (menu.length) {
    await db().from('menu_items').insert(menu.map((m, i) => { const { id, orden, ...data } = m; return { restaurant_id: r.id, id: String(id || 'x' + i).slice(0, 40), sort: i, data }; }));
  }
  return json({ ok: true, slug: r.slug });
}
