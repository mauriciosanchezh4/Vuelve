import { db, json, bad, getRestaurant, publicRestaurant, getMenu, resolveItem, genCode, hasSession, setSession, hashPin, rateLimit } from '@/lib/server';
import { askMenu, menuFromPhoto } from '@/lib/ai';
import { localAnswer } from '@/lib/shared';
import { SEEDS } from '@/lib/seeds';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ACTIVE_HOURS = 16;
const since = () => new Date(Date.now() - ACTIVE_HOURS * 3600e3).toISOString();
const NEXT = { nuevo: 'cocinando', cocinando: 'listo', listo: 'entregado' };
const clean = (s, n) => String(s ?? '').trim().slice(0, n);

async function ctx(params) {
  const { slug, path } = await params;
  const r = await getRestaurant(slug);
  return { slug, path: path.join('/'), r };
}

export async function GET(req, { params }) {
  const { slug, path, r } = await ctx(params);
  if (!r) return bad('Restaurante no encontrado', 404);
  const url = new URL(req.url);

  if (path === 'menu') return json({ restaurant: publicRestaurant(r), menu: await getMenu(r.id) });
  if (path === 'pin-estado') return json({ ownerSet: !!r.pin_owner, staffSet: !!r.pin_staff });

  if (path === 'mis-pedidos') {
    const ids = (url.searchParams.get('ids') || '').split(',').filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 30);
    const table = +url.searchParams.get('mesa') || 0;
    const [{ data: orders }, { data: ts }] = await Promise.all([
      ids.length ? db().from('orders').select('id,items,note,total,status,created_at').eq('restaurant_id', r.id).in('id', ids) : { data: [] },
      db().from('table_state').select('*').eq('restaurant_id', r.id).eq('table_no', table).maybeSingle(),
    ]);
    return json({ orders: orders || [], table: ts || null });
  }

  if (path === 'tablero') {
    if (!(await hasSession(slug, 'staff'))) return bad('Sin sesión', 401);
    const [{ data: orders }, { data: tables }] = await Promise.all([
      db().from('orders').select('*').eq('restaurant_id', r.id).gte('created_at', since()).order('created_at'),
      db().from('table_state').select('*').eq('restaurant_id', r.id),
    ]);
    return json({ orders: orders || [], tables: tables || [], restaurant: publicRestaurant(r) });
  }

  if (path === 'dueno') {
    if (!(await hasSession(slug, 'owner'))) return bad('Sin sesión', 401);
    const [{ data: customers }, { data: reviews }, menu, qs] = await Promise.all([
      db().from('customers').select('*').eq('restaurant_id', r.id).order('created_at', { ascending: false }).limit(2000),
      db().from('reviews').select('*').eq('restaurant_id', r.id).order('created_at', { ascending: false }).limit(500),
      getMenu(r.id),
      db().from('questions').select('q,answer,matched,unsure,created_at').eq('restaurant_id', r.id).order('created_at', { ascending: false }).limit(150),
    ]);
    return json({ restaurant: { ...publicRestaurant(r), templates: r.templates }, customers: customers || [], reviews: reviews || [], menu, questions: qs?.data || [] });
  }
  if (path === 'reporte') {
    if (!(await hasSession(slug, 'owner'))) return bad('Sin sesión', 401);
    const dias = [7, 30, 90].includes(+url.searchParams.get('dias')) ? +url.searchParams.get('dias') : 30;
    const desde = new Date(Date.now() - dias * 864e5).toISOString();
    const [{ data: cs }, { data: rv }, { data: os }, sc] = await Promise.all([
      db().from('customers').select('created_at,redeemed_at,code').eq('restaurant_id', r.id).or(`created_at.gte."${desde}",redeemed_at.gte."${desde}"`).limit(5000),
      db().from('reviews').select('stars,created_at').eq('restaurant_id', r.id).gte('created_at', desde).limit(5000),
      db().from('orders').select('items,total,created_at,times,customer_code,table_no').eq('restaurant_id', r.id).gte('created_at', desde).limit(5000),
      db().from('scans').select('id', { count: 'exact', head: true }).eq('restaurant_id', r.id).gte('created_at', desde),
    ]);
    const escaneos = sc?.count || 0;
    const C = cs || [], V = rv || [], O = os || [];
    const nuevos = C.filter((c) => c.created_at >= desde);
    const regresaron = C.filter((c) => c.redeemed_at && c.redeemed_at >= desde).length;
    const deNuevos = nuevos.filter((c) => c.redeemed_at).length;
    const platillos = {}, horas = Array(24).fill(0), dias7 = Array(7).fill(0);
    const tz = { timeZone: 'America/Monterrey' };
    let prepN = 0, prepMin = 0;
    for (const o of O) {
      for (const it of o.items || []) platillos[it.n] = (platillos[it.n] || 0) + (it.q || 1);
      const d = new Date(o.created_at);
      horas[+d.toLocaleString('en-US', { ...tz, hour: 'numeric', hourCycle: 'h23' })] += 1;
      dias7[['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(d.toLocaleString('en-US', { ...tz, weekday: 'short' }))] += 1;
      if (o.times?.listo) { const m = (new Date(o.times.listo) - d) / 6e4; if (m > 0 && m < 180) { prepN++; prepMin += m; } }
    }
    const venta = O.reduce((a, o) => a + (o.total || 0), 0);
    return json({
      dias, escaneos, conversion: escaneos ? Math.min(100, Math.round(nuevos.length / escaneos * 100)) : null, registrados: nuevos.length, regresaron, tasa: nuevos.length ? Math.round(deNuevos / nuevos.length * 100) : 0,
      resenas: V.length, promedio: V.length ? +(V.reduce((a, x) => a + x.stars, 0) / V.length).toFixed(1) : null,
      estrellas: [1, 2, 3, 4, 5].map((n) => V.filter((x) => x.stars === n).length),
      pedidos: O.length, venta, ticket: O.length ? Math.round(venta / O.length) : 0,
      conCliente: O.length ? Math.round(O.filter((o) => o.customer_code).length / O.length * 100) : 0,
      mesas: new Set(O.map((o) => o.table_no)).size, prep: prepN ? Math.round(prepMin / prepN) : null,
      top: Object.entries(platillos).sort((a, b) => b[1] - a[1]).slice(0, 8), horas, dias7,
    });
  }
  return bad('Ruta no encontrada', 404);
}

export async function POST(req, { params }) {
  const { slug, path, r } = await ctx(params);
  if (!r) return bad('Restaurante no encontrado', 404);
  let b = {};
  try { b = await req.json(); } catch {}

  // ---------- Públicas (cliente en la mesa) ----------
  if (path === 'configurar') {
    // Primera vez: el dueño crea sus PIN (solo si aún no existen).
    if (r.pin_owner) return bad('Los PIN ya están configurados', 409);
    const po = String(b.pin_owner || ''), ps = String(b.pin_staff || '');
    if (!/^\d{4,8}$/.test(po) || !/^\d{4,8}$/.test(ps) || po === ps) return bad('Usa PIN de 4 a 8 números, distintos entre sí');
    await db().from('restaurants').update({ pin_owner: hashPin(po), pin_staff: hashPin(ps) }).eq('id', r.id).is('pin_owner', null);
    const seed = SEEDS[slug];
    if (seed) {
      const { count } = await db().from('menu_items').select('id', { count: 'exact', head: true }).eq('restaurant_id', r.id);
      if (!count) await db().from('menu_items').insert(seed.map((m, i) => { const { id, orden, ...data } = m; return { restaurant_id: r.id, id, sort: i, data }; }));
    }
    await setSession(slug, 'owner');
    return json({ ok: true });
  }

  if (path === 'login') {
    if (!rateLimit(req, 'login', 8)) return bad('Demasiados intentos, espera un minuto', 429);
    const role = b.role === 'owner' ? 'owner' : 'staff';
    if (!r.pin_owner) return bad('El dueño todavía no crea los PIN', 409);
    const ok = hashPin(b.pin) === (role === 'owner' ? r.pin_owner : r.pin_staff) || (role === 'staff' && hashPin(b.pin) === r.pin_owner);
    if (!ok) return bad('PIN incorrecto', 401);
    await setSession(slug, role);
    return json({ ok: true });
  }

  if (path === 'registro') {
    if (!rateLimit(req, 'reg', 10)) return bad('Espera un momento', 429);
    const name = clean(b.name, 60), phone = String(b.phone || '').replace(/\D/g, '');
    if (name.length < 2 || phone.length !== 10 || !b.consent) return bad('Datos incompletos');
    const birthday = /^\d{4}-\d{2}-\d{2}$/.test(b.birthday || '') ? b.birthday : null;
    const { data: prev } = await db().from('customers').select('*').eq('restaurant_id', r.id).eq('phone', phone)
      .is('redeemed_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (prev) return json({ customer: { code: prev.code, name: prev.name, expires_at: prev.expires_at }, existing: true });
    for (let i = 0; i < 5; i++) {
      const code = genCode(name);
      const { data, error } = await db().from('customers').insert({
        restaurant_id: r.id, code, name, phone, birthday, consent: true,
        expires_at: new Date(Date.now() + (r.coupon_days || 14) * 864e5).toISOString(),
      }).select('code,name,expires_at').single();
      if (!error) return json({ customer: data });
    }
    return bad('No se pudo registrar', 500);
  }

  if (path === 'escaneo') {
    // Una vez por sesión del navegador: cuenta cuántas mesas abren el QR.
    if (!rateLimit(req, 'scan', 30)) return json({ ok: true });
    const table = Math.round(+b.mesa);
    if (table >= 1 && table <= r.tables) await db().from('scans').insert({ restaurant_id: r.id, table_no: table }).then(() => {}, () => {});
    return json({ ok: true });
  }

  if (path === 'pedido') {
    if (!rateLimit(req, 'order', 15)) return bad('Espera un momento', 429);
    const table = Math.round(+b.mesa);
    if (!(table >= 1 && table <= r.tables)) return bad('Mesa inválida');
    const menu = await getMenu(r.id);
    const counts = {};
    for (const k of (b.items || []).slice(0, 80)) counts[k] = (counts[k] || 0) + 1;
    const items = Object.entries(counts).map(([k, q]) => { const it = resolveItem(menu, k); return it && { ...it, q: Math.min(q, 30), ok: false }; }).filter(Boolean);
    if (!items.length) return bad('Pedido vacío');
    const total = items.reduce((a, i) => a + i.p * i.q, 0);
    const code = clean(b.code, 12) || null;
    const { data, error } = await db().from('orders').insert({ restaurant_id: r.id, table_no: table, items, note: clean(b.note, 300), total, customer_code: code }).select('id').single();
    if (error) return bad('No se pudo enviar el pedido', 500);
    if (code) {
      const { data: c } = await db().from('customers').select('id,spent,points').eq('restaurant_id', r.id).eq('code', code).maybeSingle();
      if (c) await db().from('customers').update({ spent: c.spent + total, points: c.points + Math.floor(total / 10), last_at: new Date().toISOString() }).eq('id', c.id);
    }
    return json({ id: data.id, total });
  }

  if (path === 'mesa') {
    const table = Math.round(+b.mesa);
    if (!(table >= 1 && table <= r.tables)) return bad('Mesa inválida');
    const patch = { restaurant_id: r.id, table_no: table };
    if (b.action === 'llamar') patch.calling_at = new Date().toISOString();
    else if (b.action === 'cancelar') patch.calling_at = null;
    else if (b.action === 'cuenta') { patch.bill_at = new Date().toISOString(); patch.bill_total = Math.max(0, Math.round(+b.total || 0)); }
    else return bad('Acción inválida');
    await db().from('table_state').upsert(patch);
    return json({ ok: true });
  }

  if (path === 'resena') {
    const stars = Math.round(+b.stars);
    if (!(stars >= 1 && stars <= 5)) return bad('Calificación inválida');
    await db().from('reviews').insert({ restaurant_id: r.id, stars, text: clean(b.text, 500), table_no: +b.mesa || null, customer_code: clean(b.code, 12) || null });
    return json({ ok: true, google: stars >= 4 ? r.google_review_url || '' : '' });
  }

  if (path === 'preguntar') {
    if (!rateLimit(req, 'ask', 12)) return bad('Muchas preguntas seguidas, espera un momento', 429);
    const menu = await getMenu(r.id);
    const cart = Array.isArray(b.cart) ? b.cart.slice(0, 30) : [];
    const q = clean(b.q, 500);
    let res;
    if (!process.env.ANTHROPIC_API_KEY) res = localAnswer(menu, q, cart, r.info);
    else {
      try { res = await askMenu({ restaurant: r, menu, question: q, history: Array.isArray(b.history) ? b.history : [], cart }); }
      catch (e) { res = localAnswer(menu, q, cart, r.info); }
    }
    // Registro de preguntas para que el dueño vea qué le falta a sus fichas (si la tabla no existe, se ignora).
    const duda = !!res?.unsure || /no (lo )?s[eé]|no tengo (esa )?informaci|no aparece|confirm(a|ar|e) con (el|tu|su) mesero|pregunt(a|ar|e) (al|a tu|a su) mesero/i.test(res?.t || '');
    if (q && !b.demo) await db().from('questions').insert({ restaurant_id: r.id, q, answer: String(res?.t || '').slice(0, 1000), matched: (res?.ids || []).length, unsure: duda }).then(() => {}, () => {});
    const { unsure, ...out } = res || {};
    return json(out);
  }

  // ---------- Personal (cocina / meseros) ----------
  if (path === 'pedido-accion') {
    if (!(await hasSession(slug, 'staff'))) return bad('Sin sesión', 401);
    const { data: o } = await db().from('orders').select('*').eq('restaurant_id', r.id).eq('id', b.id).maybeSingle();
    if (!o) return bad('Pedido no encontrado', 404);
    const times = { ...(o.times || {}) };
    let { status, items } = o;
    if (b.action === 'avanzar' && NEXT[status]) { status = NEXT[status]; times[status] = new Date().toISOString(); if (status === 'listo') items = items.map((i) => ({ ...i, ok: true })); }
    else if (b.action === 'tachar') { items = items.map((it, i) => (i === +b.i ? { ...it, ok: !it.ok } : it)); if (status === 'nuevo') { status = 'cocinando'; times.cocinando = new Date().toISOString(); } }
    else if (b.action === 'restaurar' && b.prev) { status = b.prev.status; items = b.prev.items; }
    else if (b.action === 'regresar') status = 'listo';
    else return bad('Acción inválida');
    const { data } = await db().from('orders').update({ status, items, times }).eq('id', o.id).select('*').single();
    return json({ order: data });
  }

  if (path === 'mesa-atender') {
    if (!(await hasSession(slug, 'staff'))) return bad('Sin sesión', 401);
    const patch = b.what === 'cuenta' ? { bill_at: null, bill_total: null } : { calling_at: null };
    await db().from('table_state').update(patch).eq('restaurant_id', r.id).eq('table_no', +b.mesa);
    return json({ ok: true });
  }

  if (path === 'canjear') {
    // Lo puede hacer el mesero en la mesa o el dueño.
    if (!(await hasSession(slug, 'staff'))) return bad('Sin sesión', 401);
    if (!rateLimit(req, 'canje', 20)) return bad('Espera un momento', 429);
    const code = clean(b.code, 12).toUpperCase();
    const { data: c } = await db().from('customers').select('*').eq('restaurant_id', r.id).eq('code', code).maybeSingle();
    if (!c) return bad('No existe ese código', 404);
    if (c.redeemed_at) return bad('Ese código ya se canjeó');
    if (new Date(c.expires_at) < new Date()) return bad('Ese código ya venció');
    await db().from('customers').update({ redeemed_at: new Date().toISOString(), visits: c.visits + 1, points: c.points + 50, last_at: new Date().toISOString() }).eq('id', c.id);
    return json({ ok: true, name: c.name });
  }

  // ---------- Dueño ----------
  if (!(await hasSession(slug, 'owner'))) return bad('Sin sesión', 401);

  if (path === 'menu') {
    const items = (b.menu || []).slice(0, 400);
    await db().from('menu_items').delete().eq('restaurant_id', r.id);
    if (items.length) {
      const rows = items.map((m, i) => { const { id, orden, ...data } = m; return { restaurant_id: r.id, id: clean(id, 40) || 'x' + i, sort: i, data }; });
      const { error } = await db().from('menu_items').insert(rows);
      if (error) return bad('No se pudo guardar el menú: ' + error.message, 500);
    }
    return json({ ok: true });
  }

  if (path === 'ajustes') {
    const patch = {};
    if (b.name) patch.name = clean(b.name, 60);
    if (b.info !== undefined) patch.info = clean(b.info, 3000);
    if (b.tables) patch.tables = Math.min(200, Math.max(1, Math.round(+b.tables)));
    if (/^#[0-9a-f]{6}$/i.test(b.color || '')) patch.color = b.color;
    if (b.offer) patch.offer = clean(b.offer, 40);
    if (b.coupon_days) patch.coupon_days = Math.min(90, Math.max(1, Math.round(+b.coupon_days)));
    if (b.google_review_url !== undefined) patch.google_review_url = /^https:\/\//.test(b.google_review_url) ? clean(b.google_review_url, 300) : '';
    const tpl = { ...(r.templates || {}) };
    if (b.templates && typeof b.templates === 'object') for (const [k, v] of Object.entries(b.templates)) if (!k.startsWith('_')) tpl[clean(k, 30)] = clean(v, 1000);
    if (b.aviso && typeof b.aviso === 'object') tpl._aviso = { razon: clean(b.aviso.razon, 120), domicilio: clean(b.aviso.domicilio, 300), contacto: clean(b.aviso.contacto, 120) };
    if (b.templates || b.aviso) patch.templates = tpl;
    const okPin = (x) => /^\d{4,8}$/.test(String(x || ''));
    if (b.pin_staff && !okPin(b.pin_staff)) return bad('El PIN debe tener de 4 a 8 números');
    if (b.pin_owner && !okPin(b.pin_owner)) return bad('El PIN debe tener de 4 a 8 números');
    if (b.pin_staff && b.pin_owner && b.pin_staff === b.pin_owner) return bad('Los dos PIN deben ser distintos');
    if (b.pin_staff) patch.pin_staff = hashPin(b.pin_staff);
    if (b.pin_owner) patch.pin_owner = hashPin(b.pin_owner);
    await db().from('restaurants').update(patch).eq('id', r.id);
    return json({ ok: true });
  }

  if (path === 'menu-foto') {
    if (!process.env.ANTHROPIC_API_KEY) return bad('IA no configurada', 503);
    if (!/^image\/(png|jpeg|webp|gif)$/.test(b.type || '') || !b.data || b.data.length > 7_000_000) return bad('Imagen inválida o muy grande');
    try { return json({ platillos: await menuFromPhoto(b.data, b.type) }); }
    catch { return bad('No se pudo leer la foto', 502); }
  }

  return bad('Ruta no encontrada', 404);
}
