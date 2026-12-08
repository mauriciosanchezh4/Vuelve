import { notFound } from 'next/navigation';
import DemoBoard from '@/components/DemoBoard';
import { DEMO } from '@/lib/seeds';
export const metadata = { title: 'Demo · cocina' };
export default async function Page({ params }) {
  const { slug } = await params;
  if (!DEMO[slug]) notFound();
  return <DemoBoard restaurant={DEMO[slug]} mode="cocina" />;
}
