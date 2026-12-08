import qda from '@/seeds/quesadillas-de-la-abuela.json';
// Menús iniciales por slug: se cargan solos la primera vez que el dueño entra.
export const SEEDS = { 'quesadillas-de-la-abuela': qda };
// Datos para la vista de demostración /demo/{slug} (no usa la base de datos).
export const DEMO = { 'quesadillas-de-la-abuela': { slug: 'quesadillas-de-la-abuela', name: 'Quesadillas de la Abuela', color: '#1f4e8c', offer: 'Quesadilla gratis', tables: 20, info: '' } };
