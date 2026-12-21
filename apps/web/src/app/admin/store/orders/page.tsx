import type { Metadata } from 'next';
import { AdminStoreOrders } from '@/components/admin-store-orders';

export const metadata: Metadata = { title: 'مدیریت سفارش‌های فروشگاه' };

export default function AdminStoreOrdersPage() {
  return <AdminStoreOrders />;
}
