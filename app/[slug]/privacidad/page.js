import { notFound } from 'next/navigation';
import { getRestaurant } from '@/lib/server';
import Aviso from '@/components/Aviso';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) { const { slug } = await params; const r = await getRestaurant(slug); return { title: r ? `${r.name} · Aviso de privacidad` : 'Aviso de privacidad' }; }
export default async function Page({ params }) {
  const { slug } = await params;
  const r = await getRestaurant(slug);
  if (!r) notFound();
  return <Aviso r={r} />;
}
