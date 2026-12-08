# Vuelve

Menú digital con IA, pedidos a cocina, meseros y clientes que regresan, para restaurantes.

## Links de cada restaurante
- Cliente (QR de cada mesa): `/{slug}/mesa/{n}`
- Cocina (iPad): `/{slug}/cocina` — PIN del personal
- Meseros (celular): `/{slug}/mesero` — PIN del personal
- Dueño: `/{slug}/admin` — PIN del dueño
- Alta de restaurantes (Mauricio): `/admin` — `ADMIN_SECRET`

## Puesta en marcha
1. Base de datos: correr `supabase/schema.sql` en Supabase (SQL editor o Vercel → Storage → Query).
2. Variables en Vercel: `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` (las pone la integración), `SESSION_SECRET`, `ADMIN_SECRET`, `ANTHROPIC_API_KEY`.
3. Entrar a `/admin`, crear el restaurante (menú opcional en JSON; ejemplo en `seeds/`).
4. Imprimir los QR desde el panel del dueño → "QR de mesas".

## iPad de cocina
Abrir `/{slug}/cocina`, agregar a pantalla de inicio, bloqueo automático en "Nunca", Acceso guiado activado, tocar "Activar sonido".
