import { notFound } from 'next/navigation';
import DemoNav from '@/components/DemoNav';
import DemoBoard from '@/components/DemoBoard';
import { DEMO } from '@/lib/seeds';
export const metadata = { title: 'Demo · mesero' };
export default async function Page({ params }) {
  const { slug } = await params;
  if (!DEMO[slug]) notFound();
  return <><DemoNav slug={slug} on="Meseros" /><DemoBoard restaurant={DEMO[slug]} mode="mesero" /></>;
}
