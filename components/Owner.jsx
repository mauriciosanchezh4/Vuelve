'use client';
import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { ALG, PIC, api, money, fdate, brandStyle } from '@/lib/shared';

const DAY = 864e5;
const PRESETS = [['Salvia', '#3d5a4c'], ['Grafito', '#2a2a2e'], ['Talavera', '#1f4e8c'], ['Olivo', '#5b6b2f'], ['Cacao', '#5a3b2e'], ['Berenjena', '#5b3a63'], ['Mostaza', '#d9a521'], ['Coral', '#e26d5a']];
const RULES = [
  ['bien', 'Bienvenida', 'Al registrarse', 'Hola {nombre}, gracias por visitar {restaurante}. Tu {regalo} para la próxima visita es el código {codigo}. Vale {dias} días.'],
  ['d7', 'Recordatorio', 'Día 7 si no ha regresado', '{nombre}, todavía te debemos tu {regalo}. Tu código {codigo} vence en {dias} días. ¿Te apartamos mesa?'],
  ['d12', 'Último aviso', 'Día 12 si no ha regresado', 'Último aviso, {nombre}: tu {regalo} en {restaurante} vence en {dias} días. Código {codigo}.'],
  ['cumple', 'Cumpleaños', '7 días antes de su cumpleaños', '¡Se viene tu cumpleaños, {nombre}! Ven a festejar a {restaurante}: el postre va por nuestra cuenta.'],
  ['amigo', 'Trae a un amigo', '1 día después de canjear', 'Gracias por regresar, {nombre}. Si traes a un amigo esta semana, los dos tienen 15% de descuento.'],
  ['react', 'Reactivación', '45 días sin venir', '{nombre}, te extrañamos en {restaurante}. Esta semana tienes bebida gratis con tu comida.'],
];
const blank = () => ({ id: 'x' + Date.now().toString(36), cat: 'Platillos', n: 'Nuevo platillo', d: '', p: 0, ing: '', prep: '', alg: [], pic: 0, veg: false, por: '', mar: '', notas: '', disp: true, guisado: false, elige: false });

export default function Owner({ slug, onAuthLost, demoBase = '' }) {
  const [d, setD] = useState(null);
  const [tab, setTab] = useState('clientes');
  const [msg, setMsg] = useState('');
  const say = (t) => { setMsg(t); setTimeout(() => setMsg(''), 3000); };
  const load = () => api(slug, 'dueno').then(setD).catch((e) => e.status === 401 && onAuthLost?.());
  useEffect(() => { load(); }, []); // eslint-disable-line
  if (!d) return <p className="wrap mut">Cargando…</p>;
  const R = d.restaurant;
  return (
    <div className="staff owner" style={brandStyle(R.color)}>
      <div className="shead noprint"><h1>{R.name} · Panel</h1><a href={`${demoBase}/${slug}/cocina`}>Cocina</a><a href={`${demoBase}/${slug}/mesero`}>Meseros</a></div>
      <div className="wrap">
        <div className="tabs noprint">{[['clientes', 'Clientes'], ['resultados', 'Resultados'], ['resenas', 'Reseñas'], ['preguntas', 'Preguntas'], ['menu', 'Menú y fichas'], ['whatsapp', 'WhatsApp'], ['qr', 'QR de mesas'], ['ajustes', 'Ajustes']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'clientes' && <Clientes slug={slug} d={d} reload={load} say={say} />}
        {tab === 'resultados' && <Resultados slug={slug} R={R} />}
        {tab === 'resenas' && <Resenas d={d} />}
        {tab === 'preguntas' && <Preguntas d={d} />}
        {tab === 'menu' && <Menu slug={slug} d={d} reload={load} say={say} />}
        {tab === 'whatsapp' && <WhatsApp slug={slug} d={d} say={say} />}
        {tab === 'qr' && <Qrs slug={slug} R={R} />}
        {tab === 'ajustes' && <Ajustes slug={slug} R={R} reload={load} say={say} />}
      </div>
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}

function estado(c) { if (c.redeemed_at) return ['ok', 'Regresó']; if (new Date(c.expires_at) < new Date()) return ['', 'Venció']; return ['act', `Activo · ${Math.ceil((new Date(c.expires_at) - Date.now()) / DAY)} d`]; }

function Clientes({ slug, d, reload, say }) {
  const [q, setQ] = useState(''); const [code, setCode] = useState('');
  const cs = d.customers, now = Date.now();
  const reg = cs.filter((c) => c.redeemed_at).length, act = cs.filter((c) => !c.redeemed_at && new Date(c.expires_at) > now).length;
  const avg = d.reviews.length ? (d.reviews.reduce((a, r) => a + r.stars, 0) / d.reviews.length).toFixed(1) : '—';
  const list = cs.filter((c) => !q || [c.name, c.phone, c.code].join(' ').toLowerCase().includes(q.toLowerCase()));
  async function canjear() { try { const r = await api(slug, 'canjear', { code }); say(`Listo: ${r.name.split(' ')[0]} canjeó su regalo · +50 puntos`); setCode(''); reload(); } catch (e) { say(e.message); } }
  async function csv() {
    const rows = [['nombre', 'whatsapp', 'cumpleanos', 'codigo', 'estado', 'visitas', 'puntos', 'gasto']].concat(cs.map((c) => [c.name, c.phone, c.birthday || '', c.code, estado(c)[1], c.visits, c.points, c.spent]));
    try { await navigator.clipboard.writeText(rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')); say('CSV copiado: pégalo en Excel o Sheets'); } catch { say('No se pudo copiar'); }
  }
  return (<>
    <div className="kpis">{[[cs.length, 'Clientes captados'], [reg, `Regresaron · ${cs.length ? Math.round(reg / cs.length * 100) : 0}%`], [act, 'Cupones activos'], [avg, `Calificación · ${d.reviews.length} reseñas`], [money(cs.reduce((a, c) => a + c.spent, 0)), 'Venta de clientes registrados']].map(([v, l]) => <div key={l} className="kpi"><b>{v}</b><span>{l}</span></div>)}</div>
    <div className="row" style={{ marginBottom: 12 }}><div style={{ flex: '1 1 220px' }}><label className="lbl" htmlFor="cj">Canjear código del cliente</label><input id="cj" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Ej. MJ-7K2G" /></div><button className="pri" style={{ width: 'auto', alignSelf: 'end' }} onClick={canjear}>Canjear</button></div>
    <div className="row" style={{ marginBottom: 12 }}><input style={{ flex: '1 1 220px', width: 'auto' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nombre, teléfono o código" aria-label="Buscar" /><button className="sec" style={{ width: 'auto' }} onClick={csv}>Copiar CSV</button></div>
    {!cs.length ? <div className="empty">Aún no hay clientes. Aparecen aquí cuando se registran desde el QR de la mesa.</div> : (
      <div className="scroll"><table><thead><tr><th>Cliente</th><th>Código</th><th>Estado</th><th>Visitas</th><th>Puntos</th><th>Gasto</th><th>Cumpleaños</th></tr></thead>
        <tbody>{list.map((c) => { const [k, l] = estado(c); return <tr key={c.id}><td><b>{c.name}</b><br /><span className="mut">{c.phone}</span></td><td><b>{c.code}</b></td><td><span className={'st ' + k}>{l}</span></td><td>{c.visits}</td><td>{c.points}</td><td>{money(c.spent)}</td><td>{c.birthday ? fdate(c.birthday + 'T12:00') : ''}</td></tr>; })}</tbody></table></div>
    )}
  </>);
}

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
function Bars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return <div className="bars">{rows.map(([l, v]) => <div key={l} className="barrow"><span>{l}</span><i style={{ width: `${(v / max) * 100}%` }} /><b>{v}</b></div>)}</div>;
}
function Resultados({ slug, R }) {
  const [dias, setDias] = useState(30);
  const [x, setX] = useState(null);
  useEffect(() => { setX(null); api(slug, `reporte?dias=${dias}`).then(setX).catch(() => setX({ error: true })); }, [slug, dias]);
  const horas = x && !x.error ? x.horas.map((v, h) => [`${h}:00`, v]).filter((_, h) => x.horas.slice(h).some(Boolean) && x.horas.slice(0, h + 1).some(Boolean)) : [];
  return (<>
    <div className="row noprint" style={{ marginBottom: 14 }}>
      <div className="chips" style={{ margin: 0 }}>{[7, 30, 90].map((n) => <button key={n} className={dias === n ? 'on' : ''} onClick={() => setDias(n)}>{n} días</button>)}</div>
      <button className="sec" style={{ width: 'auto', marginLeft: 'auto' }} onClick={() => window.print()}>Imprimir reporte</button>
    </div>
    <h2 className="printonly" style={{ fontSize: 24 }}>{R.name} · Resultados de los últimos {dias} días</h2>
    {!x ? <p className="mut">Cargando…</p> : x.error ? <div className="empty">No se pudo cargar el reporte.</div> : (<>
      <div className="kpis">{[[x.escaneos, 'Escaneos del QR'], [x.conversion == null ? '—' : `${x.conversion}%`, 'De los escaneos se registraron'], [x.registrados, 'Clientes nuevos registrados'], [x.regresaron, 'Regresaron con su regalo'], [`${x.tasa}%`, 'De los nuevos ya regresaron'], [x.promedio ?? '—', `Calificación · ${x.resenas} reseñas`]].map(([v, l]) => <div key={l} className="kpi"><b>{v}</b><span>{l}</span></div>)}</div>
      <div className="kpis">{[[x.pedidos, 'Pedidos desde la mesa'], [money(x.venta), 'Venta por la app'], [money(x.ticket), 'Ticket promedio'], [`${x.conCliente}%`, 'Pedidos de clientes registrados'], [x.prep ? `${x.prep} min` : '—', 'Tiempo promedio a "Listo"']].map(([v, l]) => <div key={l} className="kpi"><b>{v}</b><span>{l}</span></div>)}</div>
      <div className="grid2" style={{ gap: 28 }}>
        <div><h3 className="lbl">Platillos más pedidos</h3>{x.top.length ? <Bars rows={x.top} /> : <p className="mut small">Sin pedidos en este periodo.</p>}</div>
        <div><h3 className="lbl">Pedidos por día</h3><Bars rows={x.dias7.map((v, i) => [DIAS[i], v])} /></div>
        <div><h3 className="lbl">Pedidos por hora</h3>{horas.length ? <Bars rows={horas} /> : <p className="mut small">Sin pedidos en este periodo.</p>}</div>
        <div><h3 className="lbl">Calificaciones</h3><Bars rows={[5, 4, 3, 2, 1].map((n) => [`${n} ★`, x.estrellas[n - 1]])} /></div>
      </div>
    </>)}
  </>);
}

function Preguntas({ d }) {
  const all = d.questions || [];
  const [f, setF] = useState('duda');
  const list = f === 'duda' ? all.filter((x) => x.unsure || !x.matched) : all;
  return (<>
    <p className="mut" style={{ marginTop: 0 }}>Lo que tus clientes le preguntan al menú. Si algo se repite o el menú no supo contestar, agrégalo a la ficha del platillo o a la información general en Ajustes.</p>
    <div className="chips"><button className={f === 'duda' ? 'on' : ''} onClick={() => setF('duda')}>Sin respuesta clara · {all.filter((x) => x.unsure || !x.matched).length}</button><button className={f === 'todas' ? 'on' : ''} onClick={() => setF('todas')}>Todas · {all.length}</button></div>
    {!list.length ? <div className="empty">{all.length ? 'Todas las preguntas recientes tuvieron respuesta.' : 'Todavía no hay preguntas. Aparecen aquí cuando los clientes usan el menú.'}</div> : (
      <div style={{ display: 'grid', gap: 10 }}>{list.map((x, i) => <div key={i} className="card"><b>“{x.q}”</b> <span className="mut small">{new Date(x.created_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</span>{x.unsure && <span className="st" style={{ marginLeft: 8 }}>No supo</span>}<p className="mut small" style={{ margin: '6px 0 0' }}>{x.answer}</p></div>)}</div>
    )}
  </>);
}

function Resenas({ d }) {
  if (!d.reviews.length) return <div className="empty">Todavía no hay reseñas.</div>;
  return <div style={{ display: 'grid', gap: 10 }}>{d.reviews.map((r) => <div key={r.id} className="card"><b style={{ color: 'var(--mus)', fontSize: 20 }}>{'★'.repeat(r.stars)}<span style={{ color: 'var(--line)' }}>{'★'.repeat(5 - r.stars)}</span></b> <span className="mut small">Mesa {r.table_no || '—'} · {fdate(r.created_at)}</span>{r.text && <p style={{ margin: '6px 0 0' }}>{r.text}</p>}</div>)}</div>;
}

function Menu({ slug, d, reload, say }) {
  const [menu, setMenu] = useState(d.menu);
  const [sel, setSel] = useState(d.menu[0]?.id);
  const [dirty, setDirty] = useState(false);
  const [foto, setFoto] = useState('');
  const m = menu.find((x) => x.id === sel);
  const set = (k, v) => { setMenu((all) => all.map((x) => (x.id === sel ? { ...x, [k]: v } : x))); setDirty(true); };
  async function guardar(list = menu) { try { await api(slug, 'menu', { menu: list }); setDirty(false); say('Menú guardado. La IA ya usa estas fichas.'); reload(); } catch (e) { say(e.message); } }
  async function fromPhoto(file) {
    if (!file) return; setFoto('Leyendo el menú… puede tardar unos segundos.');
    const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(file); });
    try {
      const { platillos } = await api(slug, 'menu-foto', { type: file.type, data });
      const okA = ALG.map((a) => a[0]);
      const nuevos = platillos.map((x, i) => ({ ...blank(), id: 'x' + Date.now().toString(36) + i, cat: String(x.cat || 'Otros').slice(0, 40), n: String(x.n || 'Platillo').slice(0, 80), d: String(x.d || '').slice(0, 120), p: Math.max(0, Math.round(+x.p || 0)), ing: String(x.ing || ''), alg: (x.alg || []).filter((a) => okA.includes(a)), pic: Math.min(3, Math.max(0, +x.pic || 0)), veg: !!x.veg }));
      const all = [...menu, ...nuevos]; setMenu(all); setSel(nuevos[0]?.id); await guardar(all);
      setFoto(`Listo: ${nuevos.length} platillos agregados. Revisa precios, ingredientes y alérgenos.`);
    } catch (e) { setFoto(e.message); }
  }
  const cats = [...new Set(menu.map((x) => x.cat))];
  return (
    <div className="med">
      <div>
        <div className="card" style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
          <b>Cargar menú desde una foto</b><span className="mut small">La IA crea las fichas; después revisa cada una.</span>
          <label className="pri" style={{ display: 'grid', placeItems: 'center', cursor: 'pointer', fontWeight: 600 }}>Subir foto<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => fromPhoto(e.target.files[0])} /></label>
          {foto && <span className="small">{foto}</span>}
        </div>
        <nav className="mlist">{cats.map((c) => <div key={c}><div className="small" style={{ fontWeight: 800, color: 'var(--grn)', margin: '8px 0 2px' }}>{c}</div>{menu.filter((x) => x.cat === c).map((x) => <button key={x.id} className={x.id === sel ? 'on' : ''} onClick={() => setSel(x.id)}><span>{x.n}</span><span className="small mut">{x.disp === false ? 'Oculto' : (x.ing || '').length > 20 ? 'Ficha lista' : 'Falta detalle'}</span></button>)}</div>)}</nav>
        <button className="sec" style={{ marginTop: 10 }} onClick={() => { const b = blank(); b.cat = m?.cat || 'Platillos'; setMenu((a) => [...a, b]); setSel(b.id); setDirty(true); }}>+ Agregar platillo</button>
      </div>
      {m ? (
        <div className="card" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ fontSize: 22 }}>{m.n}</h2>
          <div className="grid2">
            <div><label className="lbl">Nombre</label><input value={m.n} onChange={(e) => set('n', e.target.value)} /></div>
            <div><label className="lbl">Categoría</label><input value={m.cat} list="cats" onChange={(e) => set('cat', e.target.value)} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></div>
            <div><label className="lbl">Precio (MXN)</label><input type="number" min="0" value={m.p} onChange={(e) => set('p', Math.max(0, Math.round(+e.target.value || 0)))} /></div>
          </div>
          <div><label className="lbl">Descripción corta</label><input value={m.d} onChange={(e) => set('d', e.target.value)} /></div>
          <div><label className="lbl">Ingredientes a detalle</label><textarea rows={4} value={m.ing} onChange={(e) => set('ing', e.target.value)} placeholder="Incluye salsas y guarniciones con lo que llevan" /></div>
          <div><label className="lbl">Cómo se prepara</label><textarea rows={2} value={m.prep} onChange={(e) => set('prep', e.target.value)} /></div>
          <div><span className="lbl">Alérgenos</span><div className="algs">{ALG.map(([k, l]) => <label key={k}><input type="checkbox" checked={(m.alg || []).includes(k)} onChange={(e) => set('alg', e.target.checked ? [...(m.alg || []), k] : (m.alg || []).filter((x) => x !== k))} /> {l}</label>)}</div></div>
          <div className="grid2">
            <div><label className="lbl">Picor</label><select value={m.pic || 0} onChange={(e) => set('pic', +e.target.value)}>{PIC.map((l, i) => <option key={i} value={i}>{l}</option>)}</select></div>
            <div><label className="lbl">Porción</label><input value={m.por} onChange={(e) => set('por', e.target.value)} /></div>
            <div><label className="lbl">Va bien con</label><input value={m.mar} onChange={(e) => set('mar', e.target.value)} /></div>
          </div>
          <div><label className="lbl">Notas para la IA</label><textarea rows={2} value={m.notas} onChange={(e) => set('notas', e.target.value)} placeholder="Cambios posibles, advertencias, recomendaciones" /></div>
          <div className="algs">
            <label><input type="checkbox" checked={!!m.guisado} onChange={(e) => set('guisado', e.target.checked)} /> Es un guisado para elegir</label>
            <label><input type="checkbox" checked={!!m.elige} onChange={(e) => set('elige', e.target.checked)} /> Se pide eligiendo guisado</label>
            <label><input type="checkbox" checked={!!m.veg} onChange={(e) => set('veg', e.target.checked)} /> Vegetariano</label>
            <label><input type="checkbox" checked={m.disp !== false} onChange={(e) => set('disp', e.target.checked)} /> Disponible hoy</label>
          </div>
          <div className="row"><button className="pri" style={{ width: 'auto' }} disabled={!dirty} onClick={() => guardar()}>Guardar menú</button><button className="sec" style={{ width: 'auto' }} onClick={() => { const all = menu.filter((x) => x.id !== sel); setMenu(all); setSel(all[0]?.id); setDirty(true); }}>Eliminar platillo</button>{dirty && <span className="small mut">Cambios sin guardar</span>}</div>
        </div>
      ) : <div className="empty">Agrega tu primer platillo o sube una foto del menú.</div>}
    </div>
  );
}

function WhatsApp({ slug, d, say }) {
  const R = d.restaurant;
  const [tpl, setTpl] = useState({ ...Object.fromEntries(RULES.map((r) => [r[0], r[3]])), ...(R.templates || {}) });
  const fill = (id, c, when) => tpl[id].replace(/\{nombre\}/g, c.name.split(' ')[0]).replace(/\{codigo\}/g, c.code).replace(/\{dias\}/g, Math.max(0, Math.ceil((new Date(c.expires_at) - when) / DAY))).replace(/\{restaurante\}/g, R.name).replace(/\{regalo\}/g, String(R.offer).toLowerCase());
  const queue = useMemo(() => {
    const now = Date.now(), q = [];
    for (const c of d.customers) {
      const add = (id, t) => { if (t >= now - DAY && t <= now + 30 * DAY) q.push({ id, t, c }); };
      const cr = new Date(c.created_at).getTime();
      add('bien', cr);
      if (!c.redeemed_at) { if (now < new Date(c.expires_at)) { add('d7', cr + 7 * DAY); add('d12', cr + 12 * DAY); } } else add('amigo', new Date(c.redeemed_at).getTime() + DAY);
      if (c.birthday) { const [, mm, dd] = c.birthday.split('-').map(Number); const y = new Date().getFullYear(); let b = new Date(y, mm - 1, dd).getTime(); if (b < now - DAY) b = new Date(y + 1, mm - 1, dd).getTime(); add('cumple', b - 7 * DAY); }
      add('react', new Date(c.last_at).getTime() + 45 * DAY);
    }
    return q.sort((a, b) => a.t - b.t).slice(0, 60);
  }, [d.customers]);
  async function save() { try { await api(slug, 'ajustes', { templates: tpl }); say('Mensajes guardados'); } catch (e) { say(e.message); } }
  return (
    <div className="med" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
      <div style={{ display: 'grid', gap: 12 }}>
        <p className="mut small" style={{ margin: 0 }}>Usa {'{nombre}'}, {'{codigo}'}, {'{dias}'}, {'{regalo}'} y {'{restaurante}'}.</p>
        {RULES.map(([id, n, w]) => <div key={id}><label className="lbl">{n} <span className="mut">· {w}</span></label><textarea rows={3} value={tpl[id]} onChange={(e) => setTpl({ ...tpl, [id]: e.target.value })} /></div>)}
        <button className="pri" style={{ width: 'auto' }} onClick={save}>Guardar mensajes</button>
      </div>
      <div>
        <h3 style={{ marginBottom: 8 }}>Próximos envíos</h3>
        <p className="mut small">El botón abre WhatsApp con el mensaje listo. Cuando conectemos la API de WhatsApp Business saldrán solos.</p>
        {!queue.length ? <div className="empty">Cuando haya clientes, aquí salen los mensajes de los próximos 30 días.</div> : queue.map((x, i) => (
          <div key={i} className="row" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
            <b style={{ width: 70 }}>{x.t < Date.now() ? 'Hoy' : fdate(x.t)}</b><span style={{ flex: 1 }}><b>{x.c.name}</b><br /><span className="small mut">{RULES.find((r) => r[0] === x.id)[1]}</span></span>
            <a className="pri" style={{ width: 'auto', display: 'inline-grid', placeItems: 'center', padding: '0 14px', minHeight: 40, textDecoration: 'none', fontWeight: 600 }} href={`https://wa.me/52${x.c.phone}?text=${encodeURIComponent(fill(x.id, x.c, x.t))}`} target="_blank" rel="noopener">WhatsApp</a>
          </div>
        ))}
      </div>
    </div>
  );
}

function Qrs({ slug, R }) {
  const [imgs, setImgs] = useState([]);
  const [fmt, setFmt] = useState('hoja');
  useEffect(() => { const base = window.location.origin; Promise.all(Array.from({ length: R.tables }, (_, i) => QRCode.toDataURL(`${base}/${slug}/mesa/${i + 1}`, { margin: 1, width: 800, errorCorrectionLevel: 'M' }))).then(setImgs); }, [slug, R.tables]);
  return (<>
    {fmt === 'acrilico' && <style>{'@media print{@page{size:100mm 150mm;margin:0}.wrap{padding:0!important;max-width:none!important}}'}</style>}
    <div className="row noprint" style={{ marginBottom: 12, alignItems: 'center' }}>
      <div className="chips" style={{ margin: 0 }}><button className={fmt === 'hoja' ? 'on' : ''} onClick={() => setFmt('hoja')}>Hoja para imprimir</button><button className={fmt === 'acrilico' ? 'on' : ''} onClick={() => setFmt('acrilico')}>Archivo para acrílico</button></div>
      <button className="pri" style={{ width: 'auto', marginLeft: 'auto' }} onClick={() => window.print()}>{fmt === 'acrilico' ? 'Guardar PDF para imprenta' : 'Imprimir'}</button>
    </div>
    <p className="mut noprint" style={{ marginTop: 0 }}>{fmt === 'acrilico'
      ? 'Una tarjeta de 10 × 15 cm por página, lista para impresión UV en acrílico. En la ventana de impresión elige "Guardar como PDF" y mándalo a la imprenta. Pide fondo blanco detrás del QR y acabado mate.'
      : 'Imprime esta hoja y pon cada QR en su mesa. Cada uno abre el menú con su número de mesa.'}</p>
    {fmt === 'hoja'
      ? <div className="qrs">{imgs.map((src, i) => <div key={i} className="qrc"><b style={{ fontSize: 18 }}>{R.name}</b><img src={src} alt={`QR mesa ${i + 1}`} /><div style={{ fontWeight: 800, fontSize: 22 }}>Mesa {i + 1}</div><div className="small mut">Escanea para ver el menú</div></div>)}</div>
      : <div className="acr-list">{imgs.map((src, i) => (
        <div key={i} className="acr" style={{ '--b': R.color }}>
          <div className="acr-name">{R.name}</div>
          <div className="acr-qr"><img src={src} alt={`QR mesa ${i + 1}`} /></div>
          <div className="acr-cta">Escanea, ve el menú<br />y llévate un regalo</div>
          <div className="acr-mesa">Mesa {i + 1}</div>
        </div>))}</div>}
  </>);
}

function Ajustes({ slug, R, reload, say }) {
  const av0 = R.templates?._aviso || {};
  const [f, setF] = useState({ name: R.name, info: R.info || '', tables: R.tables, color: R.color, offer: R.offer, coupon_days: R.coupon_days, google_review_url: R.google_review_url || '', pin_staff: '', pin_owner: '' });
  const [av, setAv] = useState({ razon: av0.razon || '', domicilio: av0.domicilio || '', contacto: av0.contacto || '' });
  const sa = (k) => (e) => setAv({ ...av, [k]: e.target.value });
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function save() { try { await api(slug, 'ajustes', { ...f, aviso: av }); say('Guardado'); setF({ ...f, pin_staff: '', pin_owner: '' }); reload(); } catch (e) { say(e.message); } }
  return (
    <div className="card" style={{ display: 'grid', gap: 12, maxWidth: 760 }}>
      <div className="grid2">
        <div><label className="lbl">Nombre</label><input value={f.name} onChange={s('name')} /></div>
        <div><label className="lbl">Número de mesas</label><input type="number" min="1" value={f.tables} onChange={s('tables')} /></div>
        <div><label className="lbl">Regalo de bienvenida</label><input value={f.offer} onChange={s('offer')} placeholder="Entrada gratis" /></div>
        <div><label className="lbl">Días de vigencia del regalo</label><input type="number" min="1" value={f.coupon_days} onChange={s('coupon_days')} /></div>
      </div>
      <div><span className="lbl">Color de la marca</span><div className="sw">{PRESETS.map(([n, c]) => <button key={c} title={n} aria-label={n} style={{ background: c }} className={f.color.toLowerCase() === c ? 'on' : ''} onClick={() => setF({ ...f, color: c })} />)}<label className="row small"><input type="color" value={f.color} onChange={s('color')} style={{ width: 44, height: 44, padding: 0, borderRadius: '50%' }} /> Otro</label></div></div>
      <div><label className="lbl">Información general para la IA</label><textarea rows={4} value={f.info} onChange={s('info')} placeholder="Horario, dirección, estacionamiento, reservaciones, pagos…" /></div>
      <div><label className="lbl">Link de reseñas de Google</label><input value={f.google_review_url} onChange={s('google_review_url')} placeholder="https://g.page/r/..." /></div>
      <fieldset style={{ border: '1px solid var(--rule)', borderRadius: 6, padding: 12, display: 'grid', gap: 10 }}>
        <legend className="lbl" style={{ padding: '0 6px' }}>Aviso de privacidad (lo ven tus clientes al registrarse)</legend>
        <div className="grid2">
          <div><label className="lbl">Nombre o razón social del responsable</label><input value={av.razon} onChange={sa('razon')} placeholder={R.name} /></div>
          <div><label className="lbl">Correo o teléfono para dudas de datos</label><input value={av.contacto} onChange={sa('contacto')} placeholder="privacidad@turestaurante.mx" /></div>
        </div>
        <div><label className="lbl">Domicilio</label><input value={av.domicilio} onChange={sa('domicilio')} placeholder="Calle, número, colonia, ciudad" /></div>
        <a className="small" href={`/${slug}/privacidad`} target="_blank" rel="noopener">Ver aviso de privacidad</a>
      </fieldset>
      <div className="grid2">
        <div><label className="lbl">Nuevo PIN del personal</label><input type="password" inputMode="numeric" value={f.pin_staff} onChange={s('pin_staff')} placeholder="Déjalo vacío para no cambiar" /></div>
        <div><label className="lbl">Nuevo PIN del dueño</label><input type="password" inputMode="numeric" value={f.pin_owner} onChange={s('pin_owner')} placeholder="Déjalo vacío para no cambiar" /></div>
      </div>
      <div className="small mut">Links: menú <b>/{slug}/mesa/1</b> · cocina <b>/{slug}/cocina</b> · meseros <b>/{slug}/mesero</b> · panel <b>/{slug}/admin</b></div>
      <button className="pri" style={{ width: 'auto' }} onClick={save}>Guardar ajustes</button>
    </div>
  );
}
