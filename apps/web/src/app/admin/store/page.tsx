import type { Metadata } from 'next';
import { AdminStore } from '@/components/admin-store';

export const metadata: Metadata = { title: 'مدیریت محصولات فروشگاه' };

/** Store products and inventory are managed separately from legacy businesses. */
export default function AdminStorePage() {
  return <AdminStore />;
}
