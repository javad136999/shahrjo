import type { Metadata } from 'next';
import { ProductDetail } from '@/components/storefront';

export const metadata: Metadata = { title: 'جزئیات کفش | فروشگاه شهرجو', description: 'جزئیات و انتخاب سایز کفش در فروشگاه شهرجو.' };
export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ProductDetail slug={slug} />;
}
