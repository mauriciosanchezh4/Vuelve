import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import { cookies } from 'next/headers';

let _db;
export function db() {
  if (!_db) {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY');
    _db = createClient(url, key, { auth: { persistSession: false } });
  }
  return _db;
}

export const json = (data, status = 200) => Response.json(data, { status });
export const bad = (msg, status = 400) => Response.json({ error: msg }, { status });

const SECRET = () => process.env.SESSION_SECRET || process.env.SUPABASE_JWT_SECRET || process.env.POSTGRES_PASSWORD || 'cambia-esto';
export function hashPin(pin) {
  return crypto.createHash('sha256').update(String(pin) + ':' + SECRET()).digest('hex');
}
function sign(v) {
  return crypto.createHmac('sha256', SECRET()).update(v).digest('hex').slice(0, 32);
}
const cookieName = (slug, role) => `v_${slug}_${role}`;

export async function setSession(slug, role) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 60; // 60 días
  const v = `${slug}.${role}.${exp}`;
  (await cookies()).set(cookieName(slug, role), `${v}.${sign(v)}`, {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 60,
  });
}
export async function hasSession(slug, role) {
  const roles = role === 'staff' ? ['staff', 'owner'] : [role];
  const jar = await cookies();
  for (const r of roles) {
    const c = jar.get(cookieName(slug, r))?.value;
    if (!c) continue;
    const i = c.lastIndexOf('.');
    const v = c.slice(0, i), sig = c.slice(i + 1);
    const exp = +v.split('.').pop();
    if (sig === sign(v) && exp > Date.now()) return true;
  }
  return false;
}

export async function getRestaurant(slug) {
  const { data } = await db().from('restaurants').select('*').eq('slug', slug).maybeSingle();
  return data;
}
export function publicRestaurant(r) {
  if (!r) return null;
  const { pin_staff, pin_owner, templates, ...rest } = r;
  return rest;
}
export async function getMenu(rid) {
  const { data } = await db().from('menu_items').select('id,sort,data').eq('restaurant_id', rid).order('sort');
  return (data || []).map((x) => ({ ...x.data, id: x.id, orden: x.sort }));
}

// Resuelve "id" o "id|guisado" contra el menú. El precio siempre sale del servidor.
export function resolveItem(menu, key) {
  const [id, g] = String(key).split('|');
  const m = menu.find((x) => x.id === id && x.disp !== false && !x.guisado);
  if (!m) return null;
  if (!g) return { key, id, n: m.n, p: m.p || 0 };
  const gu = menu.find((x) => x.id === g && x.guisado);
  if (!gu || !m.elige) return null;
  return { key, id, n: `${m.n} de ${gu.n.toLowerCase()}`, p: m.p || 0 };
}

export function genCode(name) {
  const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const ini = name.trim().split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2)
    .normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase() || 'VU';
  let c = ini + '-';
  for (let i = 0; i < 4; i++) c += a[crypto.randomInt(a.length)];
  return c;
}

// Límite simple por IP (por instancia del servidor).
const hits = new Map();
export function rateLimit(req, key, max = 20, windowMs = 60000) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 'x';
  const k = key + ':' + ip, now = Date.now();
  const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(k, arr);
  return arr.length <= max;
}

import { SEEDS } from './seeds';
// Si el restaurante no tiene menú y existe uno inicial para su slug, lo carga.
export async function ensureSeed(r) {
  const seed = SEEDS[r.slug]; if (!seed) return;
  const { count } = await db().from('menu_items').select('id', { count: 'exact', head: true }).eq('restaurant_id', r.id);
  if (!count) await db().from('menu_items').insert(seed.map((m, i) => { const { id, orden, ...data } = m; return { restaurant_id: r.id, id, sort: i, data }; }));
}
