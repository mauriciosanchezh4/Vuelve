import { notFound } from 'next/navigation';
import { getRestaurant } from '@/lib/server';
import Staff from '@/components/Staff';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Vuelve · admin' };
export default async function Page({ params }) {
  const { slug } = await params;
  const r = await getRestaurant(slug); if (!r) notFound();
  return <Staff slug={slug} name={r.name} role="owner" mode="admin" />;
}
