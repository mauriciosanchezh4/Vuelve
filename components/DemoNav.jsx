// Barra delgada para moverse entre las vistas de la demo durante una venta.
export default function DemoNav({ slug, on }) {
  const L = [['', 'Cliente'], ['/cocina', 'Cocina'], ['/mesero', 'Meseros'], ['/admin', 'Dueño']];
  return (
    <nav className="demo-bar noprint" aria-label="Vistas de la demo">
      <span>Demo · nada se guarda</span>
      {L.map(([p, l]) => <a key={l} href={`/demo/${slug}${p}`} aria-current={on === l ? 'page' : undefined}>{l}</a>)}
    </nav>
  );
}
