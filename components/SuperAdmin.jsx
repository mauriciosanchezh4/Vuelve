'use client';
import { useState } from 'react';

export default function SuperAdmin() {
  const [secret, setSecret] = useState('');
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState('');
  const post = async (body) => { const r = await fetch('/api/admin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secret, ...body }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); return d; };
  async function entrar(e) { e.preventDefault(); try { setList((await post({ action: 'list' })).restaurants); } catch (x) { setMsg(x.message); } }
  async function crear(e) {
    e.preventDefault(); setMsg('');
    const f = Object.fromEntries(new FormData(e.target));
    let menu = [];
    if (f.menu) { try { menu = JSON.parse(f.menu); } catch { return setMsg('El menú debe ser JSON válido (una lista de platillos)'); } }
    try { const d = await post({ ...f, tables: +f.tables, menu }); setMsg(`Listo. Abre su panel para cargar el menú; el dueño creará sus PIN al entrar a /${d.slug}/admin`); setList((await post({ action: 'list' })).restaurants); e.target.reset(); } catch (x) { setMsg(x.message); }
  }
  async function abrir(slug) { try { await post({ action: 'entrar', slug }); window.location.href = `/${slug}/admin`; } catch (x) { setMsg(x.message); } }
  if (!list) return (
    <form className="pin" onSubmit={entrar}><h1 style={{ fontSize: 24 }}>Vuelve · Administrador</h1><input type="password" value={secret} onChange={(e) => setSecret(e.target.value)} aria-label="Clave de administrador" autoFocus /><button className="pri">Entrar</button>{msg && <p className="err">{msg}</p>}</form>
  );
  return (
    <main className="wrap" style={{ maxWidth: 820, display: 'grid', gap: 20 }}>
      <h1>Restaurantes</h1>
      <div style={{ display: 'grid', gap: 8 }}>{list.map((r) => <div key={r.slug} className="card row"><b style={{ flex: 1 }}>{r.name}</b><span className="mut small">{r.tables} mesas</span>{!r.pins && <span className="small" style={{ color: '#9a6b00' }}>Sin PIN aún</span>}<button onClick={() => abrir(r.slug)}>Abrir panel</button><a href={`/${r.slug}/cocina`}>Cocina</a><a href={`/${r.slug}/mesa/1`}>Mesa 1</a></div>)}{!list.length && <div className="empty">Todavía no hay restaurantes.</div>}</div>
      <form onSubmit={crear} className="card" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ fontSize: 22 }}>Nuevo restaurante</h2>
        <div className="grid2">
          <div><label className="lbl">Nombre</label><input name="name" required /></div>
          <div><label className="lbl">Link (minúsculas y guiones)</label><input name="slug" required placeholder="tacos-el-guero" pattern="[a-z0-9-]+" /></div>
          <div><label className="lbl">Mesas</label><input name="tables" type="number" defaultValue={12} min={1} /></div>
          <div><label className="lbl">Color</label><input name="color" type="color" defaultValue="#3d5a4c" /></div>
          <div><label className="lbl">Regalo</label><input name="offer" defaultValue="Entrada gratis" /></div>
          <div><label className="lbl">Copiar menú de (sucursal)</label><select name="copy_from" defaultValue=""><option value="">— Ninguno —</option>{list.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}</select></div>
          <div><label className="lbl">Días para usar el regalo</label><input name="coupon_days" type="number" defaultValue={14} min={1} max={90} /></div>
        </div>
        <div><label className="lbl">Información general (horario, estacionamiento, pagos, para el mesero digital)</label><textarea name="info" rows={3} /></div>
        <div><label className="lbl">Menú en JSON (opcional)</label><textarea name="menu" rows={4} placeholder='[{"id":"q1","cat":"Platillos","n":"Quesadilla","p":45, ...}]' /></div>
        <button className="pri">Crear restaurante</button>
        {msg && <p className="small">{msg}</p>}
      </form>
    </main>
  );
}
