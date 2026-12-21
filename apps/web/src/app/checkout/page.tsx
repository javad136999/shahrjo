import type { Metadata } from 'next';
import { CheckoutPage } from '@/components/storefront';
export const metadata: Metadata = { title: 'ثبت سفارش | فروشگاه شهرجو' };
export default function Page() { return <CheckoutPage />; }
