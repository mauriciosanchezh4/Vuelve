'use client';
import { useMemo } from 'react';
import Board from './Board';

// Pedidos de ejemplo para enseñar la cocina y los meseros sin base de datos.
export default function DemoBoard({ restaurant, mode }) {
  const demo = useMemo(() => {
    const ago = (m) => new Date(Date.now() - m * 60000).toISOString();
    const it = (n, q = 1, ok = false) => ({ n, q, ok });
    return {
      restaurant,
      tables: [{ table_no: 3, calling_at: ago(1) }, { table_no: 14, bill_at: ago(2), bill_total: 412 }],
      orders: [
        { id: 'd1', table_no: 5, status: 'nuevo', created_at: ago(0), times: {}, note: 'Una con queso', total: 125, items: [it('Quesadilla de tinga', 2), it('Agua de sabor')] },
        { id: 'd2', table_no: 9, status: 'nuevo', created_at: ago(1), times: {}, note: '', total: 210, items: [it('Huarache de asado'), it('Pozole'), it('Café de olla')] },
        { id: 'd3', table_no: 12, status: 'cocinando', created_at: ago(14), times: {}, note: 'Huevos a la mexicana', total: 300, items: [it('Desayuno de la Abuela de chicharrón rojo', 1, true), it('Sope de cochinita pibil'), it('Café de olla', 2)] },
        { id: 'd4', table_no: 2, status: 'cocinando', created_at: ago(6), times: {}, note: '', total: 175, items: [it('Tacontento de deshebrada', 1, true), it('Pan de elote')] },
        { id: 'd5', table_no: 7, status: 'cocinando', created_at: ago(22), times: {}, note: 'Sin cebolla', total: 135, items: [it('Tlacoyo de nopales', 3)] },
        { id: 'd6', table_no: 11, status: 'listo', created_at: ago(18), times: { listo: ago(3) }, note: '', total: 90, items: [it('Quesadilla de huitlacoche', 2, true)] },
        { id: 'd7', table_no: 4, status: 'listo', created_at: ago(10), times: { listo: ago(0) }, note: '', total: 165, items: [it('Gordita de picadillo', 2, true), it('Chocolate', 1, true)] },
      ],
    };
  }, [restaurant]);
  return <Board slug={restaurant.slug} mode={mode} demo={demo} />;
}
