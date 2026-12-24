import type { Metadata } from 'next';
import { AdminStore } from '@/components/admin-store';

export const metadata: Metadata = {
  title: 'پنل مدیریت',
};

/** The store back office — products, inventory, orders and finance. */
export default function AdminPage() {
  return <AdminStore />;
}
