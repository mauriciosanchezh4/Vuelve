'use client';
import { useRef } from 'react';
import Owner from './Owner';

// Panel del dueño con datos inventados, para enseñarlo en una venta sin tocar la base de datos.
const NOMBRES = ['María González', 'José Hernández', 'Ana Martínez', 'Luis García', 'Sofía López', 'Carlos Rodríguez', 'Valeria Pérez', 'Jorge Sánchez', 'Daniela Ramírez', 'Miguel Torres', 'Fernanda Flores', 'Ricardo Rivera', 'Paola Gómez', 'Andrés Díaz', 'Mariana Cruz', 'Diego Morales', 'Regina Reyes', 'Alejandro Ortiz', 'Camila Gutiérrez', 'Eduardo Chávez', 'Ximena Ruiz', 'Fernando Mendoza', 'Lucía Aguilar', 'Roberto Castillo', 'Natalia Vargas', 'Héctor Romero', 'Andrea Herrera', 'Pablo Medina', 'Renata Silva', 'Arturo Castro', 'Isabel Jiménez', 'Sergio Moreno', 'Gabriela Rojas', 'Raúl Vázquez', 'Carolina Ramos', 'Emilio Navarro'];
const COMENT = ['Las quesadillas de chicharrón, increíbles', 'Muy rápido el servicio', '', 'El café de olla como el de mi abuela', 'Tardó un poco la comida', '', 'Todo muy rico, volveremos', 'Me encantó poder preguntar qué picaba', '', 'Excelente atención de los meseros'];

function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function build(restaurant, menu) {
  const r = rng(42), now = Date.now(), day = 864e5;
  const iso = (t) => new Date(t).toISOString();
  const customers = NOMBRES.map((name, i) => {
    const created = now - Math.floor(r() * 55 * day) - 3600e3;
    const back = r() < 0.32 && now - created > 4 * day;
    const redeemed = back ? created + (3 + Math.floor(r() * 10)) * day : null;
    const visits = back ? 2 + Math.floor(r() * 3) : 1;
    return {
      id: 'c' + i, name, phone: '81' + String(10000000 + Math.floor(r() * 89999999)).slice(0, 8), code: `${name[0]}${name.split(' ')[1][0]}-${Math.floor(r() * 36 ** 4).toString(36).toUpperCase().padStart(4, '0')}`,
      birthday: `${1970 + Math.floor(r() * 35)}-${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-${String(1 + Math.floor(r() * 28)).padStart(2, '0')}`,
      created_at: iso(created), expires_at: iso(created + 14 * day), redeemed_at: redeemed && redeemed < now ? iso(redeemed) : null,
      visits, points: visits * 50 + Math.floor(r() * 80), spent: Math.round((150 + r() * 350) * visits), last_at: iso(redeemed || created),
    };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const reviews = Array.from({ length: 24 }, (_, i) => {
    const x = r(); const stars = x < 0.62 ? 5 : x < 0.86 ? 4 : x < 0.95 ? 3 : 2;
    return { id: 'r' + i, stars, text: COMENT[i % COMENT.length], table_no: 1 + Math.floor(r() * restaurant.tables), created_at: iso(now - Math.floor(r() * 30 * day)) };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const platos = menu.length ? menu : [{ n: 'Quesadilla', p: 60 }];
  const orders = Array.from({ length: 260 }, () => {
    const d = new Date(now - Math.floor(r() * 90 * day)); d.setHours(8 + Math.floor(r() * r() * 9 + r() * 4), Math.floor(r() * 60));
    const items = Array.from({ length: 1 + Math.floor(r() * 3) }, () => { const m = platos[Math.floor(r() * r() * platos.length)]; return { n: m.n, p: m.p, q: 1 + (r() < 0.25 ? 1 : 0) }; });
    return { created_at: d.toISOString(), items, total: items.reduce((a, it) => a + it.p * it.q, 0), customer_code: r() < 0.55 ? 'x' : null, table_no: 1 + Math.floor(r() * restaurant.tables), prep: 8 + Math.floor(r() * 14) };
  });
  const ago = (h) => iso(now - h * 3600e3);
  const questions = [
    { q: '¿Qué no pica?', answer: 'Las quesadillas de queso, de papa y de champiñones no pican. Las salsas vienen aparte.', matched: 3, unsure: false, created_at: ago(2) },
    { q: '¿Tienen estacionamiento?', answer: 'No tengo esa información; confirma con tu mesero, por favor.', matched: 0, unsure: true, created_at: ago(5) },
    { q: '¿La tinga lleva cerdo?', answer: 'No, la tinga es de pollo deshebrado con jitomate, cebolla y chipotle.', matched: 1, unsure: false, created_at: ago(9) },
    { q: '¿Aceptan tarjeta?', answer: 'No tengo esa información; pregunta a tu mesero.', matched: 0, unsure: true, created_at: ago(26) },
    { q: '¿Qué me recomiendas para dos personas?', answer: 'La Comida de la Abuela para compartir y dos aguas de sabor.', matched: 2, unsure: false, created_at: ago(30) },
    { q: '¿Hay opciones sin gluten?', answer: 'Las quesadillas son de masa de maíz; confirma con tu mesero si hay contacto con harina en la cocina.', matched: 2, unsure: true, created_at: ago(50) },
  ];
  return { d: { restaurant: { ...restaurant, coupon_days: 14, templates: {} }, customers, reviews, menu, questions }, orders, customers, reviews };
}

function report(D, dias) {
  const desde = new Date(Date.now() - dias * 864e5).toISOString();
  const O = D.orders.filter((o) => o.created_at >= desde), V = D.reviews.filter((x) => x.created_at >= desde);
  const nuevos = D.customers.filter((c) => c.created_at >= desde);
  const platillos = {}, horas = Array(24).fill(0), dias7 = Array(7).fill(0);
  for (const o of O) { for (const it of o.items) platillos[it.n] = (platillos[it.n] || 0) + it.q; const d = new Date(o.created_at); horas[d.getHours()]++; dias7[(d.getDay() + 6) % 7]++; }
  const venta = O.reduce((a, o) => a + o.total, 0);
  return {
    dias, escaneos: Math.round(nuevos.length * 2.1), conversion: nuevos.length ? 48 : null, registrados: nuevos.length, regresaron: D.customers.filter((c) => c.redeemed_at && c.redeemed_at >= desde).length,
    tasa: nuevos.length ? Math.round(nuevos.filter((c) => c.redeemed_at).length / nuevos.length * 100) : 0,
    resenas: V.length, promedio: V.length ? +(V.reduce((a, x) => a + x.stars, 0) / V.length).toFixed(1) : null, estrellas: [1, 2, 3, 4, 5].map((n) => V.filter((x) => x.stars === n).length),
    pedidos: O.length, venta, ticket: O.length ? Math.round(venta / O.length) : 0, conCliente: O.length ? Math.round(O.filter((o) => o.customer_code).length / O.length * 100) : 0,
    mesas: new Set(O.map((o) => o.table_no)).size, prep: O.length ? Math.round(O.reduce((a, o) => a + o.prep, 0) / O.length) : null,
    top: Object.entries(platillos).sort((a, b) => b[1] - a[1]).slice(0, 8), horas, dias7,
  };
}

export default function DemoOwner({ restaurant, menu }) {
  const ready = useRef(false);
  if (typeof window !== 'undefined' && !ready.current) {
    ready.current = true;
    const D = build(restaurant, menu);
    const real = window.fetch.bind(window);
    const ok = (data) => Promise.resolve(new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } }));
    window.fetch = (url, opts) => {
      const u = String(url);
      if (!u.startsWith(`/api/r/${restaurant.slug}/`)) return real(url, opts);
      const path = u.split(`/api/r/${restaurant.slug}/`)[1];
      if (path === 'dueno') return ok(D.d);
      if (path.startsWith('reporte')) return ok(report(D, +new URLSearchParams(path.split('?')[1]).get('dias') || 30));
      if (path === 'canjear') return Promise.resolve(new Response(JSON.stringify({ error: 'En la demo no se canjean códigos' }), { status: 400 }));
      if (path === 'menu-foto') return Promise.resolve(new Response(JSON.stringify({ error: 'En la demo no se suben fotos' }), { status: 400 }));
      return ok({ ok: true });
    };
  }
  return <Owner slug={restaurant.slug} demoBase="/demo" />;
}
