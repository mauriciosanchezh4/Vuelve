'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/shared';
import Board from './Board';
import Owner from './Owner';

export default function Staff({ slug, name, role, mode }) {
  const [ok, setOk] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { api(slug, role === 'owner' ? 'dueno' : 'tablero').then(() => setOk(true)).catch(() => setOk(false)); }, [slug, role]);
  const lost = useCallback(() => setOk(false), []);
  async function login(e) {
    e.preventDefault(); setErr('');
    try { await api(slug, 'login', { pin: new FormData(e.target).get('pin'), role }); setOk(true); } catch (x) { setErr(x.message); }
  }
  if (ok === null) return <p className="wrap mut">Cargando…</p>;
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
