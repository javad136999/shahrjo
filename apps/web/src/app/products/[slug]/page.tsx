import type { Metadata } from 'next';
import { ProductDetail, type ApiProduct } from '@/components/storefront';
import { absoluteUrl, openGraphFor } from '@/lib/site';
import { serverApi } from '@/lib/server-data';

async function readProduct(slug: string) {
  return serverApi<ApiProduct>(`/store/products/${encodeURIComponent(slug)}`, 0);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await readProduct(slug);
  const title = product ? `${product.name} | فروشگاه شهرجو` : 'جزئیات کفش | فروشگاه شهرجو';
  const description = product?.description || 'جزئیات و انتخاب سایز کفش در فروشگاه شهرجو.';
  const image = product?.imageUrl || product?.images?.[0];
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(`/products/${encodeURIComponent(slug)}`) },
    openGraph: openGraphFor({ url: absoluteUrl(`/products/${encodeURIComponent(slug)}`), title, description, imageUrl: image }),
    robots: product ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await readProduct(slug);
  const activeVariants = product?.variants?.filter((variant) => variant.stock > 0) ?? [];
  const prices = activeVariants.map((variant) => variant.price).filter((price) => Number.isFinite(price));
  const image = product?.imageUrl || product?.images?.[0];
  const structuredData = product ? {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || undefined,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    category: product.category,
    sku: activeVariants[0]?.sku || String(product.id),
    image: (product.images?.length ? product.images : image ? [image] : []).map((url) => absoluteUrl(url)),
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'IRR',
      lowPrice: prices.length ? Math.min(...prices) : undefined,
      highPrice: prices.length ? Math.max(...prices) : undefined,
      offerCount: activeVariants.length,
      availability: activeVariants.length ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: absoluteUrl(`/products/${encodeURIComponent(slug)}`),
    },
  } : null;
  return <>
    {structuredData && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />}
    <ProductDetail slug={slug} initialProduct={product} />
  </>;
}
