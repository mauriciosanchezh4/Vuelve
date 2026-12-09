import { notFound } from 'next/navigation';
import DemoNav from '@/components/DemoNav';
import DemoOwner from '@/components/DemoOwner';
import { DEMO, SEEDS } from '@/lib/seeds';
export const metadata = { title: 'Demo · panel del dueño' };
export default async function Page({ params }) {
  const { slug } = await params;
  if (!DEMO[slug]) notFound();
  return <><DemoNav slug={slug} on="Dueño" /><DemoOwner restaurant={DEMO[slug]} menu={SEEDS[slug] || []} /></>;
}
