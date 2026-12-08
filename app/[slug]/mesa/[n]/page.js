import { notFound } from 'next/navigation';
import { getRestaurant, getMenu, publicRestaurant, ensureSeed } from '@/lib/server';
import Cliente from '@/components/Cliente';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) { const { slug } = await params; const r = await getRestaurant(slug); return { title: r ? `${r.name} · Menú` : 'Menú' }; }
export default async function Page({ params }) {
  const { slug, n } = await params;
  const r = await getRestaurant(slug); const mesa = Math.round(+n);
  if (!r || !(mesa >= 1 && mesa <= r.tables)) notFound();
  await ensureSeed(r);
  return <Cliente slug={slug} mesa={mesa} restaurant={publicRestaurant(r)} menu={await getMenu(r.id)} />;
}
