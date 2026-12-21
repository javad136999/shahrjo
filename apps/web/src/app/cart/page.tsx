import type { Metadata } from 'next';
import { CartPage } from '@/components/storefront';
export const metadata: Metadata = { title: 'سبد خرید | فروشگاه شهرجو' };
export default function Page() { return <CartPage />; }
