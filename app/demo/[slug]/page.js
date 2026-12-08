import { notFound } from 'next/navigation';
import Cliente from '@/components/Cliente';
import { SEEDS, DEMO } from '@/lib/seeds';
export const metadata = { title: 'Demo · Menú' };
export default async function Page({ params }) {
  const { slug } = await params;
  if (!DEMO[slug]) notFound();
  return <Cliente slug={slug} mesa={7} restaurant={DEMO[slug]} menu={SEEDS[slug].map((m, i) => ({ ...m, orden: i }))} />;
}
