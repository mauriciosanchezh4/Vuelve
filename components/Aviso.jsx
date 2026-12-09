// Aviso de privacidad integral para los clientes de un restaurante (texto base; el restaurante debe revisarlo con su abogado).
export default function Aviso({ r }) {
  const a = r.templates?._aviso || {};
  const resp = a.razon || r.name;
  const contacto = a.contacto || 'directamente con el personal del restaurante';
  return (
    <main className="wrap legal" style={{ maxWidth: 720, padding: '32px 20px 64px' }}>
      <p className="eyebrow">{r.name}</p>
      <h1 style={{ fontSize: 32, margin: '4px 0 20px' }}>Aviso de privacidad</h1>
      <h2>Quién es responsable de tus datos</h2>
      <p><b>{resp}</b>{a.domicilio ? `, con domicilio en ${a.domicilio}` : ''}, es responsable del tratamiento de los datos personales que nos das al registrarte desde el código QR de tu mesa.</p>
      <h2>Qué datos usamos</h2>
      <p>Nombre, número de teléfono (WhatsApp) y fecha de cumpleaños. También guardamos tus visitas, los pedidos que haces desde la mesa, tus puntos y las calificaciones que dejas. No pedimos datos financieros ni datos sensibles.</p>
      <h2>Para qué los usamos</h2>
      <p><b>Necesarias:</b> generar tu cupón de bienvenida y validarlo cuando regreses; identificar tus visitas, pedidos y puntos; atender tu mesa y tu cuenta.</p>
      <p><b>Adicionales:</b> enviarte por WhatsApp promociones, recordatorios de tu cupón y felicitaciones de cumpleaños. Puedes pedir en cualquier momento que dejemos de enviarte mensajes con los datos de contacto de abajo, sin perder tu cupón.</p>
      <h2>Con quién se comparten</h2>
      <p>No vendemos ni rentamos tus datos. Los guarda y procesa por cuenta nuestra Vuelve, la plataforma que usamos para el menú digital y el programa de clientes, en servidores de proveedores de nube ubicados en Estados Unidos, solo para las finalidades de este aviso. Los mensajes se envían a través de WhatsApp Business de Meta.</p>
      <h2>Cuánto tiempo los guardamos</h2>
      <p>Mientras seas cliente registrado. Si pides que los eliminemos, o si dejamos de usar la plataforma, se borran.</p>
      <h2>Tus derechos</h2>
      <p>Puedes acceder a tus datos, rectificarlos, cancelarlos u oponerte a su uso (derechos ARCO), así como revocar tu consentimiento, comunicándote {a.contacto ? <>a <b>{contacto}</b></> : contacto}. Te responderemos en los plazos que marca la ley.</p>
      <h2>Cambios a este aviso</h2>
      <p>Cualquier cambio se publicará en esta misma página.</p>
      <p className="mut small" style={{ marginTop: 32 }}>Última actualización: {new Date(r.created_at || Date.now()).toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
    </main>
  );
}
