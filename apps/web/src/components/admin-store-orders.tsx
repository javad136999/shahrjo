'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, api, getProfile, getTokens } from '@/lib/api';
import type { MeResponse } from '@/lib/types';
import styles from './admin-store-orders.module.css';

type OrderItem = { id?: number | string; name?: string; productName?: string; quantity?: number; size?: string; color?: string; variant?: { size?: string; color?: string }; product?: { name?: string } };
type Order = { id: number | string; invoiceNumber?: string; status?: string; paymentStatus?: string; fulfillmentStatus?: string; customer?: { name?: string; fullName?: string; phone?: string; mobile?: string }; customerName?: string; customerMobile?: string; mobile?: string; phone?: string; deliveryAddress?: string | { address?: string; province?: string; city?: string; postalCode?: string }; address?: string; postalCode?: string; items?: OrderItem[]; amount?: number; total?: number; createdAt?: string; trackingCode?: string | null };
const ordersFrom = (value: unknown): Order[] => Array.isArray(value) ? value as Order[] : value && typeof value === 'object' && 'items' in value && Array.isArray((value as { items: unknown }).items) ? (value as { items: Order[] }).items : [];
const money = (n: unknown) => typeof n === 'number' ? `${n.toLocaleString('fa-IR')} ریال` : '—';
const paymentText: Record<string, string> = { PAID: 'پرداخت‌شده', PENDING_PAYMENT: 'در انتظار پرداخت', PENDING: 'در انتظار پرداخت', FAILED: 'ناموفق', CANCELLED: 'لغوشده' };
const fulfillmentText: Record<string, string> = { PENDING: 'در انتظار ارسال', SHIPPED: 'ارسال‌شده', DELIVERED: 'تحویل‌شده' };

export function AdminStoreOrders() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [fulfillmentOverrides, setFulfillmentOverrides] = useState<Record<string, string>>({});
  const [trackingOverrides, setTrackingOverrides] = useState<Record<string, string>>({});
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setOrders(ordersFrom(await api.get<unknown>('/store/admin/orders'))); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'دریافت سفارش‌ها ناموفق بود'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    if (!getTokens()) { router.replace('/login?next=/admin/store/orders'); return; }
    let active = true;
    getProfile().then((me: MeResponse) => { if (!active) return; if (!me.roles.some((r) => r !== 'USER')) { router.replace('/'); return; } setAllowed(true); void load(); })
      .catch((e: unknown) => { if (active) { setError(e instanceof ApiError ? e.message : 'بررسی دسترسی ممکن نشد'); setLoading(false); } });
    return () => { active = false; };
  }, [router, load]);

  const updateShipment = async (order: Order, status: 'SHIPPED' | 'DELIVERED') => {
    const id = String(order.id);
    const trackingCode = codes[id]?.trim() || order.trackingCode || '';
    if (status === 'SHIPPED' && !trackingCode) { setError('کد رهگیری را وارد کنید.'); return; }
    setBusy((v) => ({ ...v, [id]: true })); setError(''); setNotice('');
    try {
      const updated = await api.patch<Order>(`/store/admin/orders/${encodeURIComponent(id)}/shipment`, { fulfillmentStatus: status, trackingCode });
      setOrders((current) => current.map((item) => String(item.id) === id ? { ...item, ...updated, fulfillmentStatus: updated?.fulfillmentStatus || status, trackingCode: updated?.trackingCode ?? trackingCode } : item));
      setFulfillmentOverrides((current) => ({ ...current, [id]: updated?.fulfillmentStatus || status }));
      setTrackingOverrides((current) => ({ ...current, [id]: updated?.trackingCode ?? trackingCode }));
      setNotice('وضعیت ارسال سفارش به‌روزرسانی شد.');
    } catch (e) { setError(e instanceof ApiError ? e.message : 'به‌روزرسانی ارسال ناموفق بود'); }
    finally { setBusy((v) => ({ ...v, [id]: false })); }
  };
  if (!allowed && !error) return <main className={styles.page} dir="rtl" aria-busy="true"><p className={styles.state}>در حال بررسی دسترسی…</p></main>;
  return <main className={styles.page} dir="rtl">
    <header className={styles.header}><div><p className={styles.eyebrow}>مدیریت فروشگاه</p><h1>سفارش‌ها و ارسال</h1><p>جزئیات پرداخت، بسته‌بندی و پیگیری سفارش‌ها</p></div><nav><Link href="/admin/store">مدیریت محصولات</Link><Link href="/admin">پنل مدیریت</Link></nav></header>
    {error && <div className={styles.error} role="alert">{error}</div>}{notice && <div className={styles.notice} role="status">{notice}</div>}
    <section className={styles.panel} aria-label="فهرست سفارش‌ها"><div className={styles.sectionHead}><h2>فهرست سفارش‌ها</h2><span>{orders.length.toLocaleString('fa-IR')} سفارش</span></div>
      {loading ? <p className={styles.state} aria-busy="true">در حال دریافت سفارش‌ها…</p> : orders.length === 0 ? <p className={styles.state}>سفارشی برای نمایش وجود ندارد.</p> : <div className={styles.list}>{orders.map((o) => {
        const customer = o.customer?.fullName ?? o.customer?.name ?? o.customerName ?? '—';
        const mobile = o.customer?.mobile ?? o.customer?.phone ?? o.customerMobile ?? o.mobile ?? o.phone ?? '—';
        const address = typeof o.deliveryAddress === 'string' ? o.deliveryAddress : [o.deliveryAddress?.province, o.deliveryAddress?.city, o.deliveryAddress?.address].filter(Boolean).join('، ');
        const postal = typeof o.deliveryAddress === 'object' && o.deliveryAddress ? o.deliveryAddress.postalCode : o.postalCode;
        const payment = o.paymentStatus ?? o.status ?? '—'; const id = String(o.id); const fulfillment = fulfillmentOverrides[id] ?? o.fulfillmentStatus ?? 'PENDING';
        return <article className={styles.order} key={id}><div className={styles.top}><div><small>فاکتور</small><strong dir="ltr">{o.invoiceNumber ?? id}</strong></div><div><small>زمان ثبت</small><strong>{o.createdAt ? new Date(o.createdAt).toLocaleString('fa-IR') : '—'}</strong></div><div className={styles.badges}><span className={styles.badge}>{paymentText[payment] ?? payment}</span><span className={`${styles.badge} ${fulfillment === 'DELIVERED' ? styles.done : ''}`}>{fulfillmentText[fulfillment] ?? fulfillment}</span></div></div>
          <div className={styles.details}><div><small>مشتری</small><strong>{customer}</strong><span dir="ltr">{mobile}</span></div><div><small>نشانی تحویل</small><strong>{address || '—'}</strong><span>کد پستی: {postal || '—'}</span></div></div>
          <div className={styles.items}><strong>اقلام سفارش</strong>{o.items?.length ? o.items.map((item, i) => <span key={item.id ?? i}>{item.name ?? item.productName ?? item.product?.name ?? 'محصول'} · {Number(item.quantity ?? 1).toLocaleString('fa-IR')} عدد · سایز {item.size ?? item.variant?.size ?? '—'} · رنگ {item.color ?? item.variant?.color ?? '—'}</span>) : <span>جزئیات اقلام در دسترس نیست.</span>}</div>
          <div className={styles.bottom}><strong className={styles.total}>مبلغ کل: {money(o.total ?? o.amount)}</strong>{(trackingOverrides[id] ?? o.trackingCode) && <span>کد رهگیری: <b dir="ltr">{trackingOverrides[id] ?? o.trackingCode}</b></span>}
            {payment === 'PAID' && fulfillment === 'PENDING' && <div className={styles.ship}><label>کد رهگیری<input dir="ltr" value={codes[id] ?? ''} onChange={(e) => setCodes((v) => ({ ...v, [id]: e.target.value }))} placeholder="کد مرسوله" /></label><button disabled={!!busy[id]} onClick={() => void updateShipment(o, 'SHIPPED')}>{busy[id] ? 'در حال ثبت…' : 'ثبت ارسال'}</button></div>}
            {fulfillment === 'SHIPPED' && <button className={styles.deliver} disabled={!!busy[id]} onClick={() => void updateShipment(o, 'DELIVERED')}>{busy[id] ? 'در حال ثبت…' : 'علامت‌گذاری تحویل‌شده'}</button>}
          </div>
        </article>;
      })}</div>}
    </section>
  </main>;
}
