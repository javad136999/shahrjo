import { PaymentResult } from '@/components/storefront';

export default async function OrderResultPage({ searchParams }: { searchParams: Promise<{ state?: string; invoiceNumber?: string }> }) {
  const params = await searchParams;
  return <PaymentResult state={params.state} invoiceNumber={params.invoiceNumber} />;
}
