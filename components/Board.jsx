'use client';
import { useEffect, useRef, useState } from 'react';
import { api, money, ago, mins, beep, brandStyle } from '@/lib/shared';

const LABEL = { nuevo: 'Nuevos', cocinando: 'En cocina', listo: 'Para entregar' };
const NEXTL = { nuevo: 'Aceptar', listo: 'Entregado' };
const parseZone = (z) => { const s = new Set(); String(z || '').split(',').forEach((p) => { const [a, b] = p.split('-').map((x) => +x.trim()); if (a && b) for (let i = Math.min(a, b); i <= Math.max(a, b); i++) s.add(i); else if (a) s.add(a); }); return s; };

export default function Board({ slug, mode, onAuthLost, demo }) {
  // mode: 'cocina' | 'mesero'
  const [data, setData] = useState(null);
  const [kf, setKf] = useState(mode === 'mesero' ? 'listo' : 'todos');
  const [sub, setSub] = useState('pedidos');
  const [mesaF, setMesaF] = useState(null);
  const [zone, setZone] = useState('');
  const [sound, setSound] = useState(false);
  const [undo, setUndo] = useState(null);
  const [cj, setCj] = useState('');
  const [cjMsg, setCjMsg] = useState('');
  const [, tick] = useState(0);
  const seen = useRef(null);

  useEffect(() => { try { setZone(localStorage.getItem(`v_${slug}_zona`) || ''); } catch {} }, [slug]);
  useEffect(() => {
    let alive = true;
    if (demo) { setData(demo); const t2 = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(t2); }
    const load = () => api(slug, 'tablero').then((d) => { if (alive) setData(d); }).catch((e) => { if (e.status === 401) onAuthLost?.(); });
    load(); const t = setInterval(load, 3000); const t2 = setInterval(() => tick((x) => x + 1), 15000);
    return () => { alive = false; clearInterval(t); clearInterval(t2); };
  }, [slug, onAuthLost, demo]);

  const zset = parseZone(zone);
  async function canjear(e) {
    e.preventDefault(); if (!cj.trim()) return;
    if (demo) { setCjMsg('Listo: el cliente canjeó su regalo (demo)'); setCj(''); return; }
    try { const r = await api(slug, 'canjear', { code: cj }); setCjMsg(`Listo: ${r.name.split(' ')[0]} canjeó su regalo`); setCj(''); } catch (x) { setCjMsg(x.message); }
    setTimeout(() => setCjMsg(''), 6000);
  }
  const inZone = (n) => mode !== 'mesero' || !zset.size || zset.has(n);
  const orders = (data?.orders || []).filter((o) => inZone(o.table_no) && (!mesaF || o.table_no === mesaF));
  const tables = (data?.tables || []).filter((t) => inZone(t.table_no));

  // Sonidos: cocina con pedidos nuevos; mesero con listos, llamadas o cuentas.
  useEffect(() => {
    if (!data) return;
    const keyOf = (o) => o.id + o.status;
    const now = new Set([...data.orders.filter((o) => inZone(o.table_no)).map(keyOf), ...data.tables.filter((t) => inZone(t.table_no)).flatMap((t) => [t.calling_at && 'c' + t.table_no + t.calling_at, t.bill_at && 'b' + t.table_no + t.bill_at]).filter(Boolean)]);
    if (seen.current && sound) {
      const fresh = [...now].filter((k) => !seen.current.has(k));
      const hit = fresh.some((k) => mode === 'cocina' ? k.endsWith('nuevo') : (k.endsWith('listo') || k[0] === 'c' || k[0] === 'b'));
      if (hit) beep(mode === 'cocina' ? 880 : 660, 3);
    }
    seen.current = now;
  }, [data, sound, mode]); // eslint-disable-line

  async function act(o, body, undoable) {
    setData((d) => ({ ...d, orders: d.orders.map((x) => x.id === o.id ? { ...x, ...optimistic(x, body) } : x) }));
    try { if (!demo) await api(slug, 'pedido-accion', { id: o.id, ...body }); if (undoable) { setUndo({ o, t: `Mesa ${o.table_no}: ${undoable}` }); setTimeout(() => setUndo((u) => (u?.o.id === o.id ? null : u)), 6000); } } catch (e) { if (e.status === 401) onAuthLost?.(); }
  }
  function optimistic(o, b) {
    const N = { nuevo: 'cocinando', cocinando: 'listo', listo: 'entregado' };
    if (b.action === 'avanzar') { const s = N[o.status]; return { status: s, items: s === 'listo' ? o.items.map((i) => ({ ...i, ok: true })) : o.items, times: { ...o.times, [s]: new Date().toISOString() } }; }
    if (b.action === 'tachar') return { status: o.status === 'nuevo' ? 'cocinando' : o.status, items: o.items.map((it, i) => i === b.i ? { ...it, ok: !it.ok } : it) };
    if (b.action === 'regresar') return { status: 'listo' };
    if (b.action === 'restaurar') return { status: b.prev.status, items: b.prev.items };
    return {};
  }
  const atender = async (mesa, what) => { setData((d) => ({ ...d, tables: d.tables.map((t) => t.table_no === mesa ? { ...t, ...(what === 'cuenta' ? { bill_at: null } : { calling_at: null }) } : t) })); if (!demo) await api(slug, 'mesa-atender', { mesa, what }).catch(() => {}); };

  if (!data) return <p className="wrap mut">Cargando…</p>;
  const R = data.restaurant;
  const by = (s) => orders.filter((o) => o.status === s).sort((a, b) => s === 'listo' ? new Date(a.times?.listo || a.created_at) - new Date(b.times?.listo || b.created_at) : new Date(a.created_at) - new Date(b.created_at));
  const cols = mode === 'cocina' ? ['nuevo', 'cocinando'] : ['listo'];
  const cnt = (s) => by(s).length;
  const todo = {}; orders.filter((o) => o.status === 'nuevo' || o.status === 'cocinando').forEach((o) => o.items.forEach((it) => { if (!it.ok) todo[it.n] = (todo[it.n] || 0) + it.q; }));
  const calls = tables.filter((t) => t.calling_at).sort((a, b) => new Date(a.calling_at) - new Date(b.calling_at));
  const bills = tables.filter((t) => t.bill_at).sort((a, b) => new Date(a.bill_at) - new Date(b.bill_at));
  const mesaEst = (n) => { const t = data.tables.find((x) => x.table_no === n); if (t?.calling_at) return ['llama', 'Llama']; if (t?.bill_at) return ['cuenta', 'Pide cuenta']; const ps = data.orders.filter((o) => o.table_no === n && o.status !== 'entregado'); if (ps.some((o) => o.status === 'listo')) return ['listo', 'Listo']; if (ps.some((o) => o.status === 'nuevo')) return ['nuevo', 'Nuevo']; if (ps.length) return ['cocina', 'En cocina']; return ['', 'Libre']; };

  const card = (o) => {
    const done = o.items.filter((i) => i.ok).length, all = done === o.items.length;
    const ref = o.status === 'listo' ? (o.times?.listo || o.created_at) : o.created_at, m = mins(ref);
    const age = o.status === 'listo' ? (m >= 5 ? 2 : m >= 2 ? 1 : 0) : (m >= 20 ? 2 : m >= 10 ? 1 : 0);
    const lab = o.status === 'cocinando' ? (all ? 'Listo para servir' : `Todo listo (${done}/${o.items.length})`) : NEXTL[o.status];
    const canTick = mode === 'cocina' && o.status !== 'listo';
    return (
      <article className={`tk ${o.status} age${age}`}>
        <header><b>Mesa {o.table_no}</b><span className="tm">{o.status === 'listo' ? 'listo ' : ''}{m < 1 ? 'ahora' : m + ' min'}</span></header>
        <ul>{o.items.map((it, i) => (
          <li key={i}><button className={it.ok ? 'ok' : ''} disabled={!canTick} aria-pressed={!!it.ok} onClick={() => act(o, { action: 'tachar', i })}><span className="ck" /><span className="tx">{it.q}× {it.n}</span></button></li>
        ))}</ul>
        {o.note && <p className="nt">{o.note}</p>}
        <button className={'go' + (o.status === 'cocinando' && all ? ' all' : '')} onClick={() => act(o, { action: 'avanzar' }, o.status === 'nuevo' ? 'en cocina' : o.status === 'cocinando' ? 'listo' : 'entregado')}>{lab}</button>
      </article>
    );
  };

  const delivered = orders.filter((o) => o.status === 'entregado').sort((a, b) => new Date(b.times?.entregado || 0) - new Date(a.times?.entregado || 0));

  return (
    <div className="staff" style={brandStyle(R.color)}>
      <div className="shead">
        <h1>{R.name} · {mode === 'cocina' ? 'Cocina' : 'Meseros'}</h1>
        <button onClick={() => { setSound((s) => !s); beep(880, 1); }}>{sound ? 'Sonido: sí' : 'Activar sonido'}</button>
        {mode === 'cocina' && <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>Pantalla completa</button>}
      </div>
      <div className="wrap">
        {mode === 'mesero' && (
          <div className="row" style={{ marginBottom: 8 }}>
            <div className="chips" style={{ margin: 0 }}><button className={sub === 'pedidos' ? 'on' : ''} onClick={() => setSub('pedidos')}>Pedidos</button><button className={sub === 'mesas' ? 'on' : ''} onClick={() => setSub('mesas')}>Mesas</button></div>
            <label className="row small" style={{ marginLeft: 'auto' }}>Mis mesas <input style={{ width: 120 }} value={zone} placeholder="Ej. 1-10" onChange={(e) => { setZone(e.target.value); try { localStorage.setItem(`v_${slug}_zona`, e.target.value); } catch {} }} /></label>
          </div>
        )}
        {mode === 'mesero' && <form className="row" style={{ marginBottom: 8 }} onSubmit={canjear}>
          <input style={{ flex: '1 1 160px' }} value={cj} onChange={(e) => setCj(e.target.value.toUpperCase())} placeholder="Código de regalo, ej. MJ-7K2G" aria-label="Código de regalo del cliente" />
          <button style={{ width: 'auto' }}>Canjear regalo</button>
          {cjMsg && <span className="small" role="status" style={{ flexBasis: '100%' }}>{cjMsg}</span>}
        </form>}
        {mode === 'mesero' && <>
          {bills.map((t) => <div key={'b' + t.table_no} className="callrow bill">Mesa {t.table_no} pide la cuenta · {money(t.bill_total)} · {ago(t.bill_at)}<button onClick={() => atender(t.table_no, 'cuenta')}>Entregada</button></div>)}
          {calls.map((t) => <div key={'c' + t.table_no} className="callrow">Mesa {t.table_no} te llama · {ago(t.calling_at)}<button onClick={() => atender(t.table_no, 'llamada')}>Atendido</button></div>)}
        </>}

        {sub === 'mesas' && mode === 'mesero' ? (
          <div className="floor">{Array.from({ length: R.tables }, (_, i) => i + 1).map((n) => { const [k, l] = mesaEst(n); return <button key={n} className={`mesa ${k}${inZone(n) ? '' : ' off'}`} onClick={() => { setMesaF(n); setSub('pedidos'); setKf('todos'); }}><b>{n}</b><span>{l}</span></button>; })}</div>
        ) : (<>
          <div className="chips">
            {mode === 'cocina'
              ? [['todos', 'Todos', cnt('nuevo') + cnt('cocinando')], ['nuevo', 'Nuevos', cnt('nuevo')], ['cocinando', 'En cocina', cnt('cocinando')]].map(([k, l, n]) => <button key={k} className={kf === k ? 'on' : ''} onClick={() => setKf(k)}>{l} · {n}</button>)
              : [['listo', 'Para entregar', cnt('listo')], ['todos', 'Todo', cnt('nuevo') + cnt('cocinando') + cnt('listo')]].map(([k, l, n]) => <button key={k} className={kf === k ? 'on' : ''} onClick={() => setKf(k)}>{l} · {n}</button>)}
            {mesaF && <button className="on" onClick={() => setMesaF(null)}>Mesa {mesaF} ✕</button>}
          </div>
          {mode === 'cocina' && Object.keys(todo).length > 0 && <div className="prep"><b>Por preparar:</b>{Object.entries(todo).sort((a, b) => b[1] - a[1]).map(([n, q]) => <span key={n}>{q}× {n}</span>)}</div>}
          {kf === 'todos' && (mode === 'cocina' || mesaF || true) ? (
            <div className="board" style={{ '--cols': mode === 'cocina' ? 2 : 3 }}>
              {(mode === 'cocina' ? cols : ['nuevo', 'cocinando', 'listo']).map((s) => <section key={s} className={'col ' + s}><h3>{LABEL[s]}<span>{cnt(s)}</span></h3><div className="cards">{by(s).map((o) => <div key={o.id}>{card(o)}</div>)}{!cnt(s) && <div className="empty">Nada aquí</div>}</div></section>)}
            </div>
          ) : (
            <div className="flat"><div className="cards">{by(kf).map((o) => <div key={o.id}>{card(o)}</div>)}{!cnt(kf) && <div className="empty">Nada aquí</div>}</div></div>
          )}
          <details style={{ marginTop: 18 }}>
            <summary className="mut small" style={{ cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>Entregados hoy: {delivered.length} · {money(delivered.reduce((a, o) => a + o.total, 0))}</summary>
            {delivered.slice(0, 40).map((o) => <div key={o.id} className="row small" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}><b>Mesa {o.table_no}</b><span>{o.items.length} platillos · {ago(o.times?.entregado || o.created_at)}</span><button className="sec" style={{ width: 'auto', marginLeft: 'auto', minHeight: 40 }} onClick={() => act(o, { action: 'regresar' })}>Regresar a listos</button></div>)}
          </details>
        </>)}
      </div>
      {undo && <div className="undo"><span>{undo.t}</span><button onClick={() => { act(undo.o, { action: 'restaurar', prev: { status: undo.o.status, items: undo.o.items } }); setUndo(null); }}>Deshacer</button></div>}
    </div>
  );
}
