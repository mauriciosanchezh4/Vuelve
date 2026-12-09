'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/shared';
import Board from './Board';
import Owner from './Owner';

export default function Staff({ slug, name, role, mode }) {
  const [ok, setOk] = useState(null);
  const [err, setErr] = useState('');
  const [setup, setSetup] = useState(false);
  useEffect(() => {
    // Si ya hay sesión (por ejemplo, Vuelve entró desde la consola de administrador), entra directo.
    api(slug, 'pin-estado').then((p) => api(slug, role === 'owner' ? 'dueno' : 'tablero').then(() => setOk(true))
      .catch(() => { if (!p.ownerSet) setSetup(true); setOk(false); })).catch(() => setOk(false));
  }, [slug, role]);
  async function configurar(e) {
    e.preventDefault(); setErr('');
    const f = new FormData(e.target);
    if (f.get('po') !== f.get('po2')) return setErr('Los PIN del dueño no coinciden');
    try { await api(slug, 'configurar', { pin_owner: f.get('po'), pin_staff: f.get('ps') }); setSetup(false); setOk(true); } catch (x) { setErr(x.message); }
  }
  const lost = useCallback(() => setOk(false), []);
  async function login(e) {
    e.preventDefault(); setErr('');
    try { await api(slug, 'login', { pin: new FormData(e.target).get('pin'), role }); setOk(true); } catch (x) { setErr(x.message); }
  }
  if (ok === null) return <p className="wrap mut">Cargando…</p>;
  if (setup && role !== 'owner') return <div className="pin"><h1 style={{ fontSize: 24 }}>{name}</h1><p className="mut">El dueño todavía no crea los PIN. Pídele que entre a <b>/{slug}/admin</b>.</p></div>;
  if (setup) return (
    <form className="pin" onSubmit={configurar}>
      <h1 style={{ fontSize: 24 }}>Bienvenido a Vuelve</h1>
      <p className="mut" style={{ margin: 0 }}>Crea los PIN de {name}. Solo números, de 4 a 8.</p>
      <label className="lbl" style={{ textAlign: 'left' }}>PIN del dueño (panel, clientes, menú)<input name="po" type="password" inputMode="numeric" autoComplete="new-password" required /></label>
      <label className="lbl" style={{ textAlign: 'left' }}>Repite el PIN del dueño<input name="po2" type="password" inputMode="numeric" autoComplete="new-password" required /></label>
      <label className="lbl" style={{ textAlign: 'left' }}>PIN del personal (cocina y meseros)<input name="ps" type="password" inputMode="numeric" autoComplete="new-password" required /></label>
      {err && <p className="err">{err}</p>}
      <button className="pri">Guardar y entrar</button>
    </form>
  );
  if (!ok) return (
    <form className="pin" onSubmit={login}>
      <h1 style={{ fontSize: 24 }}>{name}</h1>
      <p className="mut" style={{ margin: 0 }}>{role === 'owner' ? 'PIN del dueño' : 'PIN del personal'}</p>
      <input name="pin" type="password" inputMode="numeric" autoComplete="current-password" autoFocus aria-label="PIN" />
      {err && <p className="err">{err}</p>}
      <button className="pri">Entrar</button>
    </form>
  );
  return role === 'owner' ? <Owner slug={slug} onAuthLost={lost} /> : <Board slug={slug} mode={mode} onAuthLost={lost} />;
}
