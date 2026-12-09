import { notFound } from 'next/navigation';
import Aviso from '@/components/Aviso';
import { DEMO } from '@/lib/seeds';
export const metadata = { title: 'Demo · Aviso de privacidad' };
export default async function Page({ params }) {
  const { slug } = await params;
  if (!DEMO[slug]) notFound();
  return <Aviso r={DEMO[slug]} />;
}
