import type { Metadata } from 'next';
import { HomeStore } from '@/components/storefront';
import { absoluteUrl, openGraphFor } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'شهرجو | فروشگاه تخصصی کفش' },
  description: 'کفش‌هایی برای زندگی واقعی؛ طراحی ماندگار، کیفیت خوب و خرید امن از شهرجو.',
  alternates: { canonical: absoluteUrl('/') },
  openGraph: openGraphFor({ url: absoluteUrl('/'), title: 'شهرجو | فروشگاه تخصصی کفش', description: 'کالکشن کفش‌های روزمره، رسمی و ورزشی شهرجو.' }),
};

export default function HomePage() {
  return <HomeStore />;
}
