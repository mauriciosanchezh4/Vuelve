'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PIC, algName, money, tagsOf, fdate, api, itemOf, brandStyle } from '@/lib/shared';
import { makeDemoApi } from '@/lib/demoApi';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const EST = { nuevo: ['Recibido', 0], cocinando: ['En cocina', 1], listo: ['Listo, ya va a tu mesa', 2], entregado: ['Entregado', 3] };
const load = (k, d) => { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} };

export default function Cliente({ slug, mesa, restaurant: R, menu, demo = false }) {
  const K = `v_${demo ? 'demo_' : ''}${slug}_${mesa}`;
  const call = useMemo(() => (demo ? makeDemoApi(menu) : api), [demo, menu]);
  const [step, setStep] = useState('oferta'); // oferta | registro | codigo | menu | revisar | pedidos | cuenta | gracias
  const [me, setMe] = useState(null);
  const [cart, setCart] = useState([]);
  const [note, setNote] = useState('');
  const [mine, setMine] = useState([]);
  const [orders, setOrders] = useState([]);
  const [table, setTable] = useState(null);
  const [chat, setChat] = useState([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const [pick, setPick] = useState(null);
  const [toast, setToast] = useState('');
  const [stars, setStars] = useState(0);
  const [google, setGoogle] = useState('');
  const [catOn, setCatOn] = useState(0);
  const qRef = useRef(null), chatRef = useRef(null);

  useEffect(() => { const s = load(K, null); if (s) { setStep(s.step === 'revisar' ? 'menu' : s.step || 'oferta'); setMe(s.me); setCart(s.cart || []); setMine(s.mine || []); setChat(s.chat || []); } }, [K]);
  useEffect(() => { if (demo) return; try { const k = `v_scan_${slug}_${mesa}`; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch {} api(slug, 'escaneo', { mesa }).catch(() => {}); }, [slug, mesa, demo]);
  useEffect(() => { keep(K, { step, me, cart, mine, chat: chat.slice(-12) }); }, [K, step, me, cart, mine, chat]);
  const say = (t) => { setToast(t); setTimeout(() => setToast(''), 2600); };

  const visible = useMemo(() => menu.filter((m) => m.disp !== false), [menu]);
  const cats = useMemo(() => [...new Set(visible.map((m) => m.cat))], [visible]);
  const total = cart.reduce((a, k) => a + (itemOf(menu, k)?.p || 0), 0);
  const groups = useMemo(() => [...new Set(cart)].map((k) => [itemOf(menu, k), cart.filter((x) => x === k).length]).filter((x) => x[0]), [cart, menu]);

  // Estado de pedidos y mesa (cada 5 s)
  useEffect(() => {
    if (!['pedidos', 'cuenta', 'menu', 'revisar'].includes(step)) return;
    let alive = true;
    const tick = () => call(slug, `mis-pedidos?mesa=${mesa}&ids=${mine.join(',')}`).then((d) => { if (alive) { setOrders(d.orders); setTable(d.table); } }).catch(() => {});
    tick(); const t = setInterval(tick, 5000); return () => { alive = false; clearInterval(t); };
  }, [step, mine, slug, mesa, call]);

  // Categoría activa al hacer scroll
  useEffect(() => {
    if (step !== 'menu') return;
    const on = () => { let i = 0; cats.forEach((_, j) => { const el = document.getElementById('cat' + j); if (el && el.getBoundingClientRect().top < 140) i = j; }); setCatOn(i); };
    window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on);
  }, [step, cats]);

  const add = (m) => { if (m.elige && visible.some((x) => x.guisado)) return setPick(m); setCart((c) => [...c, m.id]); };
  const dec = (k) => setCart((c) => { const i = c.lastIndexOf(k) >= 0 ? c.lastIndexOf(k) : c.findLastIndex((x) => x.split('|')[0] === k); if (i < 0) return c; const n = c.slice(); n.splice(i, 1); return n; });
  const countOf = (m) => cart.filter((x) => x.split('|')[0] === m.id).length;

  async function ask(q) {
    if (!q || busy) return;
    const hist = chat.slice(-6);
    setChat((c) => [...c, { r: 'u', t: q }]); setBusy(true);
    setTimeout(() => chatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    try {
      const d = await call(slug, 'preguntar', { q, history: hist, cart: groups.map(([m, n]) => ({ nombre: m.n, cantidad: n, subtotal_mxn: m.p * n })) });
      setChat((c) => [...c, { r: 'a', t: d.t, ids: d.ids }]);
    } catch (e) { setChat((c) => [...c, { r: 'a', t: e.message || 'No pude contestar, intenta de nuevo.', ids: [] }]); }
    setBusy(false);
  }

  async function registrar(e) {
    e.preventDefault();
    const f = new FormData(e.target), dd = +f.get('d'), mm = +f.get('m'), yy = +f.get('y');
    const err = (t) => { e.target.querySelector('.err').textContent = t; };
    const name = String(f.get('name')).trim(), phone = String(f.get('phone')).replace(/\D/g, '');
    if (name.length < 2) return err('Escribe tu nombre.');
    if (phone.length !== 10) return err('El WhatsApp debe tener 10 dígitos.');
    if ((dd || mm || yy) && !(dd && mm && yy)) return err('Completa día, mes y año, o déjalo vacío.');
    if (dd && new Date(yy, mm - 1, dd).getMonth() !== mm - 1) return err('Esa fecha no existe.');
    if (!f.get('ok')) return err('Necesitamos tu permiso para mandarte el regalo.');
    const birthday = dd ? `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}` : null;
    try { const d = await call(slug, 'registro', { name, phone, birthday, consent: true }); setMe(d.customer); setStep('codigo'); window.scrollTo(0, 0); }
    catch (x) { err(x.message); }
  }

  async function confirmar() {
    try {
      const d = await call(slug, 'pedido', { mesa, items: cart, note, code: me?.code });
      setMine((m) => [...m, d.id]); setCart([]); setNote(''); setStep('pedidos'); window.scrollTo(0, 0);
    } catch (e) { say(e.message); }
  }
  async function mesaAccion(action, extra = {}) { try { await call(slug, 'mesa', { mesa, action, ...extra }); setTable((t) => ({ ...(t || {}), calling_at: action === 'llamar' ? new Date().toISOString() : action === 'cancelar' ? null : t?.calling_at, bill_at: action === 'cuenta' ? new Date().toISOString() : t?.bill_at, bill_total: extra.total ?? t?.bill_total })); } catch (e) { say(e.message); } }
  async function resena() {
    if (!stars) return say('Elige de 1 a 5 estrellas');
    try { const d = await call(slug, 'resena', { stars, text: document.getElementById('rv')?.value || '', mesa, code: me?.code }); setGoogle(d.google); setStep('gracias'); } catch (e) { say(e.message); }
  }

  const calling = !!table?.calling_at;
  const myOrders = orders.filter((o) => mine.includes(o.id)).sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  const myTotal = myOrders.reduce((a, o) => a + o.total, 0);
  const first = me?.name?.split(' ')[0];

  const stepper = (m) => { if (m.guisado) return null; const q = countOf(m); return q ? (
    <div className="qty"><button className="add minus" onClick={() => dec(m.id)} aria-label={`Quitar uno de ${m.n}`}>−</button><b>{q}</b><button className="add" onClick={() => add(m)} aria-label={`Agregar otro ${m.n}`}>+</button></div>
  ) : <button className="add" onClick={() => add(m)} aria-label={`Agregar ${m.n}`}>+</button>; };

  const ficha = (m) => (
    <div className="fi">
      {m.ing && <span><b>Lleva:</b> {m.ing}</span>}
      {m.prep && <span><b>Cómo se hace:</b> {m.prep}</span>}
      <span><b>Alérgenos:</b> {(m.alg || []).length ? m.alg.map(algName).join(', ') : 'ninguno declarado'} · {PIC[m.pic || 0]}</span>
      {m.por && <span><b>Porción:</b> {m.por}</span>}
      {m.notas && <span>{m.notas}</span>}
    </div>
  );

  return (
    <main className="cli" style={brandStyle(R.color)}>
      <header className="top">
        <div className="topbar">
          <span className="brand"><b>{R.name}</b><small>Mesa {mesa}</small></span>
          {['menu', 'revisar', 'pedidos', 'cuenta'].includes(step) && (
            <button className={'call' + (calling ? ' on' : '')} onClick={() => { mesaAccion(calling ? 'cancelar' : 'llamar'); say(calling ? 'Llamada cancelada' : 'Listo, tu mesero ya viene'); }}>{calling ? 'Mesero en camino' : 'Llamar mesero'}</button>
          )}
        </div>
        {(step === 'menu' || step === 'oferta') && (
          <nav className="catnav" aria-label="Categorías">
            {cats.map((c, i) => <button key={c} className={i === catOn ? 'on' : ''} onClick={() => { const el = document.getElementById('cat' + i); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' }); }}>{c}</button>)}
          </nav>
        )}
      </header>

      <div className="body" inert={step === 'oferta' ? true : undefined}>
        {step === 'registro' && (
          <form onSubmit={registrar} style={{ display: 'grid', gap: 12, paddingTop: 12 }} noValidate>
            <h2 style={{ fontSize: 26 }}>Reclama tu regalo</h2>
            <p className="mut" style={{ margin: 0 }}>Cuéntanos poquito de ti.</p>
            <div><label className="lbl" htmlFor="n">Nombre</label><input id="n" name="name" autoComplete="name" maxLength={60} /></div>
            <div><label className="lbl" htmlFor="t">WhatsApp (10 dígitos)</label><input id="t" name="phone" inputMode="tel" autoComplete="tel" /></div>
            <div><span className="lbl">Cumpleaños</span><div className="bday">
              <select name="d" aria-label="Día"><option value="">Día</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
              <select name="m" aria-label="Mes"><option value="">Mes</option>{MESES.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}</select>
              <select name="y" aria-label="Año"><option value="">Año</option>{Array.from({ length: 90 }, (_, i) => new Date().getFullYear() - 10 - i).map((y) => <option key={y} value={y}>{y}</option>)}</select>
            </div></div>
            <label className="chk"><input type="checkbox" name="ok" /> Acepto recibir mensajes de {R.name} por WhatsApp y su <a href={`/${demo ? 'demo/' : ''}${slug}/privacidad`} target="_blank" rel="noopener">aviso de privacidad</a>.</label>
            <p className="err"></p>
            <button className="pri">Obtener mi código</button>
          </form>
        )}

        {step === 'codigo' && me && (
          <div className="center">
            <h2 style={{ fontSize: 24 }}>Tu regalo está listo, {first}</h2>
            <div className="coupon">
              <div className="cp-top"><span>{R.name}</span><span>Cupón</span></div>
              <b style={{ fontSize: 22 }}>{R.offer}</b><div className="mut small">en tu próxima visita</div>
              <div className="mut small" style={{ marginTop: 12 }}>Tu código</div><div className="code">{me.code}</div>
              <b>Válido hasta el {fdate(me.expires_at)}</b>
            </div>
            <p className="mut small" style={{ margin: 0 }}>Guárdalo con una captura de pantalla. También te lo mandamos por WhatsApp.</p>
            <button className="pri" onClick={() => setStep('menu')}>Ver el menú</button>
          </div>
        )}

        {(step === 'menu' || step === 'oferta') && (<>
          {chat.length ? (
            <div className="chat" ref={chatRef}>
              {chat.map((m, i) => m.r === 'u' ? <div key={i} className="bub u">{m.t}</div> : (
                <div key={i} className="bub a">{m.t}{(m.ids || []).map((id) => menu.find((x) => x.id === id)).filter(Boolean).map((it) => (
                  <div key={it.id} className="it rec"><div className="info"><div className="line"><b>{it.n}</b><span className="lead" /><span className="pr">{money(it.p)}</span></div></div>{stepper(it)}</div>
                ))}</div>))}
              {busy && <div className="bub a">Revisando el menú…</div>}
            </div>
          ) : (
            <div className="hint">
              <p>Toca el nombre de un platillo para ver qué lleva, o pregúntale al mesero digital abajo.</p>
              <div className="sugs">{['¿Qué me recomiendas?', '¿Qué no tiene gluten?', 'Algo para compartir', '¿Qué pica?'].map((s) => <button key={s} onClick={() => ask(s)}>{s}</button>)}</div>
            </div>
          )}
          {cats.map((c, ci) => (
            <section key={c}>
              <h3 className="cat" id={'cat' + ci}><span>{c}</span></h3>{visible.find((m) => m.cat === c)?.guisado && <p className="catnote">Para elegir dentro de tu quesadilla, taco, sope o gordita.</p>}
              {visible.filter((m) => m.cat === c).map((m) => (
                <div key={m.id} className="it">
                  <div className="info">
                    <div className="line"><button className="lnk" onClick={() => setOpen(open === m.id ? null : m.id)} aria-expanded={open === m.id}><b>{m.n}</b></button>{!m.guisado && <><span className="lead" /><span className="pr">{money(m.p)}</span></>}</div>
                    {m.d && <span className="d">{m.d}</span>}
                    {tagsOf(m).length > 0 && <span className="tg">{tagsOf(m).join(' · ')}</span>}
                  </div>
                  {stepper(m)}
                  {open === m.id && ficha(m)}
                </div>
              ))}
            </section>
          ))}
          {mine.length > 0 && <button className="sec" onClick={() => setStep('pedidos')}>Ver mis pedidos enviados</button>}
        </>)}

        {step === 'revisar' && (
          <div style={{ display: 'grid', gap: 10, paddingTop: 12 }}>
            <h2 style={{ fontSize: 24 }}>Revisa tu pedido</h2>
            <p className="mut small" style={{ margin: 0 }}>Mesa {mesa} · confirma que todo esté bien antes de mandarlo a cocina.</p>
            {groups.map(([m, q]) => (
              <div key={m.id} className="it"><div className="info"><b>{m.n}</b><span className="d">{money(m.p)} c/u</span></div>
                <div className="qty"><button className="add minus" onClick={() => dec(m.id)} aria-label="Quitar uno">−</button><b>{q}</b><button className="add" onClick={() => setCart((c) => [...c, m.id])} aria-label="Agregar otro">+</button></div>
                <span className="pr" style={{ minWidth: 64, textAlign: 'right' }}>{money(m.p * q)}</span></div>
            ))}
            <div className="it" style={{ border: 0, fontSize: 18 }}><b className="info">Total</b><b className="pr">{money(total)}</b></div>
            {(() => { const al = [...new Set(groups.flatMap(([m]) => m.alg || []))].map((k) => algName(k).toLowerCase()); return al.length > 0 && <p className="card small" style={{ margin: 0 }}><b>Tu pedido contiene:</b> {al.join(', ')}. Si tienes alguna alergia, avísale a tu mesero.</p>; })()}
            <div><label className="lbl" htmlFor="nota">Indicaciones para cocina (opcional)</label><textarea id="nota" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. sin cebolla, término medio" /></div>
          </div>
        )}

        {step === 'pedidos' && (
          <div style={{ display: 'grid', gap: 12, paddingTop: 12 }}>
            <h2 style={{ fontSize: 26 }}>Tus pedidos</h2>
            <p className="mut small" style={{ margin: 0 }}>Mesa {mesa} · se actualiza solo. Total {money(myTotal)}.</p>
            {myOrders.map((o, i) => { const [lab, k] = EST[o.status] || ['', 0]; return (
              <div key={o.id} className="ticket" style={{ display: 'grid', gap: 8, fontSize: 14 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><b>Pedido {i + 1}</b><span className={'st ' + (k >= 2 ? 'ok' : k === 1 ? 'act' : '')}>{lab}</span></div>
                <div className="prog">{[0, 1, 2, 3].map((j) => <i key={j} className={j <= k ? 'on' : ''} />)}</div>
                {o.items.map((it, j) => <div key={j} style={it.ok ? { color: 'var(--grn)', fontWeight: 600 } : {}}>{it.q} × {it.n}{it.ok ? ' · listo' : ''}</div>)}
                {o.note && <div className="mut">Indicaciones: {o.note}</div>}
              </div>); })}
            {!myOrders.length && <p className="mut">Cargando…</p>}
            <button className="sec" onClick={() => setStep('menu')}>Pedir algo más</button>
            <button className="pri" onClick={() => { mesaAccion('cuenta', { total: myTotal }); setStep('cuenta'); window.scrollTo(0, 0); }}>Pedir la cuenta</button>
          </div>
        )}

        {step === 'cuenta' && (
          <div className="center">
            <div className="ticket" style={{ textAlign: 'center' }}><b>Tu cuenta va en camino</b><div className="mut small">Mesa {mesa} · Total {money(table?.bill_total ?? myTotal)}</div></div>
            <p style={{ margin: 0 }}>Mientras llega{first ? ', ' + first : ''}, ¿cómo estuvo todo?</p>
            <h2 style={{ fontSize: 26 }}>Califica tu visita</h2>
            <div className="stars">{[1, 2, 3, 4, 5].map((i) => <button key={i} className={i <= stars ? 'on' : ''} onClick={() => setStars(i)} aria-label={`${i} estrellas`}>★</button>)}</div>
            <textarea id="rv" rows={3} maxLength={500} placeholder="Cuéntanos (opcional)" />
            <button className="pri" onClick={resena}>Enviar calificación</button>
            <button className="lnk mut" style={{ margin: '0 auto', minHeight: 44 }} onClick={() => setStep('gracias')}>Ahora no</button>
          </div>
        )}

        {step === 'gracias' && (
          <div className="center">
            {stars >= 4 ? (<><h2>¡Nos alegra mucho!</h2>{google ? <><p className="mut" style={{ margin: 0 }}>¿Nos ayudas compartiéndolo en Google? Son 20 segundos.</p><a className="pri" style={{ display: 'grid', placeItems: 'center', textDecoration: 'none', fontWeight: 600 }} href={google} target="_blank" rel="noopener">Publicar en Google</a></> : null}</>)
              : stars ? <><h2>Gracias por decirnos</h2><p className="mut" style={{ margin: 0 }}>El gerente ya recibió tu comentario.</p></> : <h2>¡Gracias por venir!</h2>}
            {me && <div className="ticket" style={{ textAlign: 'center' }}><div className="mut small">Tu {String(R.offer).toLowerCase()} te espera</div><div className="code" style={{ fontSize: 30 }}>{me.code}</div></div>}
          </div>
        )}
      </div>

      {step === 'menu' && (
        <div className="foot">
          <form className="ask" onSubmit={(e) => { e.preventDefault(); const q = qRef.current.value.trim(); qRef.current.value = ''; ask(q); }}>
            <input ref={qRef} placeholder="Pregúntale al menú…" aria-label="Pregunta al menú" autoComplete="off" />
            <button disabled={busy} aria-label="Enviar pregunta"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg></button>
          </form>
          {cart.length > 0 && <button className="cart" onClick={() => { setStep('revisar'); window.scrollTo(0, 0); }}><span>Ver mi pedido · {cart.length}</span><em>{money(total)}</em></button>}
        </div>
      )}
      {step === 'revisar' && (
        <div className="foot">
          <button className="pri" disabled={!cart.length} onClick={confirmar}>Confirmar y enviar · {money(total)}</button>
          <button className="sec" onClick={() => setStep('menu')}>Seguir pidiendo</button>
        </div>
      )}

      {step === 'oferta' && (
        <div className="offer" role="dialog" aria-modal="true" aria-label="Cupón de bienvenida">
          <div>
            <div className="coupon">
              <div className="cp-top"><span>{R.name}</span><span>Cupón de bienvenida</span></div>
              <h2>{R.offer || 'Entrada gratis'}</h2>
              <p>en tu próxima visita</p>
              <div className="cp-foot">Déjanos tu nombre y WhatsApp y te lo guardamos.</div>
            </div>
            <button className="pri" onClick={() => setStep('registro')}>Quiero mi cupón</button>
            <button className="lnk mut" style={{ margin: '0 auto', minHeight: 44, fontWeight: 500 }} onClick={() => setStep('menu')}>Ahora no, ver el menú</button>
          </div>
        </div>
      )}
      {pick && (
        <div className="sheet" onClick={(e) => e.target === e.currentTarget && setPick(null)}>
          <div>
            <b>{pick.n}: elige tu guisado</b>
            <div className="picks">{visible.filter((x) => x.guisado).map((g) => <button key={g.id} onClick={() => { setCart((c) => [...c, pick.id + '|' + g.id]); setPick(null); }}>{g.n}</button>)}</div>
            <button className="lnk mut" style={{ margin: '0 auto', minHeight: 44 }} onClick={() => setPick(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}
