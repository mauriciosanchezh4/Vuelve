import './globals.css';
export const metadata = { title: 'Vuelve', description: 'Menú digital con IA, pedidos y clientes que regresan.' };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };
export default function Layout({ children }) {
  return (
    <html lang="es-MX">
      <head><link rel="preconnect" href="https://fonts.googleapis.com" /><link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;800&display=swap" rel="stylesheet" /></head>
      <body>{children}</body>
    </html>
  );
}
