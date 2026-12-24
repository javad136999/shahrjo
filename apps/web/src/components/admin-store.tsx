'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, api, getProfile, getStoreFinance, getTokens, uploadBusinessImage, type StoreFinance } from '@/lib/api';
import type { MeResponse } from '@/lib/types';
import styles from './admin-store.module.css';

type Variant = { size: string; color: string; sku: string; stock: number; price?: number };
type Product = { id: number; name: string; slug: string; brand: string; category: string; description: string; price: number; imageUrl?: string | null; images: string[]; variants: Variant[]; published: boolean };
type Draft = Omit<Product, 'id'> & { id?: number };
type Tab = 'products' | 'finance' | 'torob';

const blank = (): Draft => ({ name: '', slug: '', brand: '', category: '', description: '', price: 0, images: [], variants: [{ size: '', color: '', sku: '', stock: 0 }], published: false });
const asArray = (value: unknown): Product[] => Array.isArray(value) ? value : value && typeof value === 'object' && 'items' in value && Array.isArray((value as { items: unknown }).items) ? (value as { items: Product[] }).items : [];
const toman = (rial: number) => `${Math.round(rial / 10).toLocaleString('fa-IR')} تومان`;
const statusLabel: Record<string, string> = { PAID: 'پرداخت‌شده', PENDING_PAYMENT: 'در انتظار پرداخت', CANCELLED: 'لغوشده', FAILED: 'ناموفق' };

export function AdminStore() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [tab, setTab] = useState<Tab>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [finance, setFinance] = useState<StoreFinance | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setProducts(asArray(await api.get<unknown>('/store/admin/products'))); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'دریافت محصولات ناموفق بود'); }
    finally { setLoading(false); }
  }, []);

  const loadFinance = useCallback(async () => {
    setFinanceLoading(true); setError('');
    try { setFinance(await getStoreFinance()); }
    catch (err) { setError(err instanceof ApiError ? err.message : 'دریافت گزارش مالی ناموفق بود'); }
    finally { setFinanceLoading(false); }
  }, []);

  useEffect(() => {
    if (!getTokens()) { router.replace('/admin/login?next=/admin/store'); return; }
    let active = true;
    getProfile().then((me: MeResponse) => {
      if (!active) return;
      if (!me.roles.some((role) => role !== 'USER')) { router.replace('/'); return; }
      setAllowed(true); void load(); void loadFinance();
    }).catch((err: unknown) => { if (active) { setError(err instanceof ApiError ? err.message : 'بررسی دسترسی ممکن نشد'); setLoading(false); } });
    return () => { active = false; };
  }, [router, load, loadFinance]);

  const change = (patch: Partial<Draft>) => setDraft((current) => current ? { ...current, ...patch } : null);
  const updateVariant = (index: number, patch: Partial<Variant>) => setDraft((current) => current ? { ...current, variants: current.variants.map((variant, n) => n === index ? { ...variant, ...patch } : variant) } : null);
  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim() || !draft.slug.trim() || !draft.brand.trim() || !draft.category.trim()) { setError('نام، شناسهٔ یکتا، برند و دسته‌بندی را تکمیل کنید.'); return; }
    setSaving(true); setError(''); setNotice('');
    const body = { ...draft, name: draft.name.trim(), slug: draft.slug.trim(), brand: draft.brand.trim(), category: draft.category.trim(), description: draft.description.trim() };
    try {
      const payload = { ...body, imageUrl: body.images[0] ?? null, variants: body.variants.map((variant) => ({ ...variant, price: body.price })) };
      if (draft.id) await api.patch(`/store/admin/products/${draft.id}`, payload);
      else await api.post('/store/admin/products', payload);
      setNotice(draft.id ? 'محصول ویرایش شد.' : 'محصول جدید با موفقیت ثبت شد.'); setDraft(null); await load();
    } catch (err) { setError(err instanceof ApiError ? err.message : 'ذخیرهٔ محصول ناموفق بود'); }
    finally { setSaving(false); }
  };
  const upload = async (files: FileList | null) => {
    if (!draft || !files?.length) return;
    setUploading(true); setError('');
    try {
      const remaining = Math.max(0, 8 - draft.images.length);
      if (files.length > remaining) throw new Error(`حداکثر ۸ تصویر برای هر محصول مجاز است؛ ${remaining} جای خالی باقی مانده.`);
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 10 * 1024 * 1024) throw new Error('حجم هر تصویر ورودی حداکثر ۱۰ مگابایت است. تصویر در سرور به WebP کم‌حجم تبدیل می‌شود.');
        urls.push((await uploadBusinessImage(file)).url);
      }
      change({ images: [...draft.images, ...urls] });
    } catch (err) { setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'بارگذاری تصویر ناموفق بود'); }
    finally { setUploading(false); }
  };
  const edit = (product: Product) => setDraft({ ...product, images: product.images?.length ? product.images : product.imageUrl ? [product.imageUrl] : [], variants: product.variants?.length ? product.variants : [{ size: '', color: '', sku: '', stock: 0 }] });
  if (!allowed && !error) return <main className={styles.page} aria-busy="true"><p>در حال بررسی دسترسی…</p></main>;

  return <main className={styles.page} dir="rtl" data-testid="admin-store">
    <header className={styles.header}><div><p className={styles.eyebrow}>داشبورد فروشگاه</p><h1>مدیریت حرفه‌ای شهرجو</h1><p>محصولات، موجودی، تصاویر و وضعیت فروش را از یکجا کنترل کنید.</p></div><Link className={styles.back} href="/admin">← پنل اصلی</Link></header>
    <nav className={styles.tabs} aria-label="بخش‌های مدیریت فروشگاه">
      <button type="button" className={tab === 'products' ? styles.activeTab : styles.tab} onClick={() => setTab('products')}>👟 محصولات و موجودی</button>
      <button type="button" className={tab === 'finance' ? styles.activeTab : styles.tab} onClick={() => { setTab('finance'); if (!finance) void loadFinance(); }}>💳 امور مالی</button>
      <button type="button" className={tab === 'torob' ? styles.activeTab : styles.tab} onClick={() => setTab('torob')}>اتصال به ترب</button>
    </nav>
    {error && <div role="alert" className={styles.error}>{error}</div>}{notice && <div role="status" className={styles.notice}>{notice}</div>}
    {tab === 'torob' ? <section className={styles.finance} aria-label="اتصال فروشگاه به ترب">
      <div className={styles.sectionHead}><div><h2>آمادگی اتصال به ترب</h2><span>ترب محصولات فروشگاه‌های اینترنتی دارای اینماد را از صفحات عمومی سایت می‌خواند.</span></div><a className={styles.secondary} href="/sitemap.xml" target="_blank" rel="noreferrer">مشاهده sitemap</a></div>
      <div className={styles.metrics}><div className={styles.metric}><span>محصولات قابل معرفی</span><strong>{products.filter((product) => product.published && product.variants.some((variant) => variant.stock > 0)).length.toLocaleString('fa-IR')}</strong><small>منتشرشده و دارای موجودی</small></div><div className={styles.metric}><span>صفحه محصول</span><strong>فعال</strong><small>SSR و قابل خزش</small></div><div className={styles.metric}><span>داده ساختاریافته</span><strong>فعال</strong><small>Product و Offer</small></div><div className={styles.metric}><span>sitemap</span><strong>فعال</strong><small>به‌روزرسانی از API واقعی</small></div></div>
      <div className={styles.notice}>برای شروع همکاری، فروشگاه را در <a href="https://torob.com/sell/" target="_blank" rel="noreferrer">صفحه رسمی ثبت فروشگاه ترب</a> ثبت کنید. تأیید اینماد، بررسی کارشناسان و شارژ حساب ترب خارج از کد سایت انجام می‌شود و تا تأیید ترب، اتصال موفق اعلام نمی‌شود.</div>
    </section> : tab === 'finance' ? <section className={styles.finance} aria-label="امور مالی فروشگاه">
      <div className={styles.sectionHead}><div><h2>امور مالی فروشگاه</h2><span>گزارش سفارش‌ها و پرداخت‌های واقعی سپال</span></div><button type="button" className={styles.secondary} onClick={() => void loadFinance()} disabled={financeLoading}>↻ بروزرسانی</button></div>
      {financeLoading && !finance ? <p className={styles.state}>در حال دریافت گزارش مالی…</p> : finance ? <>
        <div className={styles.metrics}><div className={styles.metric}><span>فروش قطعی</span><strong>{toman(finance.summary.paidAmount)}</strong><small>{finance.summary.paidCount.toLocaleString('fa-IR')} سفارش پرداخت‌شده</small></div><div className={styles.metric}><span>در انتظار پرداخت</span><strong>{finance.summary.pendingCount.toLocaleString('fa-IR')}</strong><small>سفارش</small></div><div className={styles.metric}><span>لغوشده</span><strong>{finance.summary.cancelledCount.toLocaleString('fa-IR')}</strong><small>سفارش</small></div><div className={styles.metric}><span>ناموفق</span><strong>{finance.summary.failedCount.toLocaleString('fa-IR')}</strong><small>سفارش</small></div></div>
        <div className={styles.tableWrap}><table className={styles.orders}><thead><tr><th>فاکتور</th><th>مشتری</th><th>مبلغ</th><th>وضعیت</th><th>تاریخ</th></tr></thead><tbody>{finance.orders.length ? finance.orders.map((order) => <tr key={order.id}><td dir="ltr">{order.invoiceNumber}</td><td><strong>{order.customerName}</strong><small>{order.mobile}</small></td><td>{toman(order.amount)}</td><td><span className={`${styles.orderStatus} ${order.status === 'PAID' ? styles.paid : ''}`}>{statusLabel[order.status] ?? order.status}</span></td><td>{new Date(order.createdAt).toLocaleDateString('fa-IR')}</td></tr>) : <tr><td colSpan={5} className={styles.emptyCell}>هنوز سفارشی ثبت نشده است.</td></tr>}</tbody></table></div>
      </> : null}
    </section> : !draft ? <section className={styles.catalog} aria-label="فهرست محصولات">
      <div className={styles.sectionHead}><div><h2>فهرست محصولات</h2><span>{products.length.toLocaleString('fa-IR')} محصول · تا ۸ تصویر برای هر مدل</span></div><button type="button" className={styles.primary} onClick={() => { setError(''); setDraft(blank()); }}>＋ افزودن محصول</button></div>
      {loading ? <p className={styles.state}>در حال دریافت فهرست محصولات…</p> : products.length === 0 ? <div className={styles.state}><strong>هنوز محصولی ثبت نشده</strong><p>برای شروع، اولین کفش را با چند تصویر و اطلاعات کامل اضافه کنید.</p></div> : <div className={styles.list}>{products.map((p) => <article key={p.id} className={styles.product}><div className={styles.thumb}>{p.images?.[0] || p.imageUrl ? <img src={p.images?.[0] ?? p.imageUrl ?? ''} alt="" /> : <span aria-hidden="true">👟</span>}</div><div className={styles.productInfo}><strong>{p.name}</strong><span>{p.brand} · {p.category} · {p.images?.length ?? 0} تصویر</span><small>{toman(p.price ?? p.variants?.[0]?.price ?? 0)} · {p.variants?.reduce((sum, v) => sum + Number(v.stock || 0), 0).toLocaleString('fa-IR')} جفت موجود</small></div><span className={`${styles.status} ${p.published ? styles.live : ''}`}>{p.published ? 'منتشرشده' : 'پیش‌نویس'}</span><button type="button" className={styles.secondary} onClick={() => edit(p)}>ویرایش</button></article>)}</div>}
    </section> : <section className={styles.editor} aria-label={draft.id ? 'ویرایش محصول' : 'افزودن محصول'}>
      <div className={styles.sectionHead}><div><p className={styles.eyebrow}>کاتالوگ محصول</p><h2>{draft.id ? 'ویرایش محصول' : 'محصول جدید'}</h2><span>تصاویر باکیفیت در سرور به WebP کم‌حجم و بندانگشتی تبدیل می‌شوند.</span></div><button type="button" className={styles.textButton} onClick={() => setDraft(null)}>بازگشت به فهرست</button></div>
      <div className={styles.formGrid}><label>نام محصول *<input value={draft.name} onChange={(e) => change({ name: e.target.value })} maxLength={180} autoComplete="off" placeholder="مثلاً کفش اسپرت مدل آلفا" /></label><label>شناسهٔ یکتا (Slug) *<input dir="ltr" value={draft.slug} onChange={(e) => change({ slug: e.target.value })} maxLength={180} placeholder="alpha-sport" /></label><label>برند *<input value={draft.brand} onChange={(e) => change({ brand: e.target.value })} placeholder="مثلاً New Balance" /></label><label>دسته‌بندی *<input value={draft.category} onChange={(e) => change({ category: e.target.value })} placeholder="اسپرت، رسمی، روزمره…" /></label><label>قیمت فروش (ریال)<input type="number" min="0" inputMode="numeric" value={draft.price} onChange={(e) => change({ price: Number(e.target.value) })} /><small>معادل نمایشی: {toman(Number(draft.price) || 0)}</small></label><label className={styles.wide}>توضیحات کامل<textarea rows={5} value={draft.description} onChange={(e) => change({ description: e.target.value })} placeholder="جنس، کاربرد، قالب، نحوه نگهداری و نکات مهم محصول…" /></label><label className={styles.wide}>گالری تصاویر محصول<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || draft.images.length >= 8} onChange={(e) => void upload(e.target.files)} /><small>{uploading ? 'در حال پردازش و بارگذاری…' : 'چند زاویه را همزمان انتخاب کنید؛ حداکثر ۸ تصویر، حجم ورودی هر تصویر ۱۰ مگابایت.'}</small></label>{draft.images.length > 0 && <div className={`${styles.wide} ${styles.images}`}>{draft.images.map((url, i) => <div key={`${url}-${i}`}><img src={url} alt={`نمای ${i + 1} محصول`} /><span>{i === 0 ? 'تصویر اصلی' : `نمای ${i + 1}`}</span><button type="button" aria-label={`حذف تصویر ${i + 1}`} onClick={() => change({ images: draft.images.filter((_, n) => n !== i) })}>×</button></div>)}</div>}</div>
      <div className={styles.variantHead}><div><h3>سایز، رنگ و موجودی</h3><p>برای هر تنوع، SKU و موجودی واقعی را وارد کنید.</p></div><button type="button" className={styles.secondary} onClick={() => change({ variants: [...draft.variants, { size: '', color: '', sku: '', stock: 0 }] })}>＋ افزودن تنوع</button></div>
      <div className={styles.variantList}>{draft.variants.map((v, i) => <div className={styles.variant} key={i}><label>سایز<input value={v.size} onChange={(e) => updateVariant(i, { size: e.target.value })} placeholder="۴۲" /></label><label>رنگ<input value={v.color} onChange={(e) => updateVariant(i, { color: e.target.value })} placeholder="مشکی" /></label><label>SKU<input dir="ltr" value={v.sku} onChange={(e) => updateVariant(i, { sku: e.target.value })} placeholder="ALPHA-42-BLK" /></label><label>موجودی<input type="number" min="0" inputMode="numeric" value={v.stock} onChange={(e) => updateVariant(i, { stock: Number(e.target.value) })} /></label><button type="button" className={styles.remove} disabled={draft.variants.length === 1} aria-label={`حذف تنوع ${i + 1}`} onClick={() => change({ variants: draft.variants.filter((_, n) => n !== i) })}>حذف</button></div>)}</div>
      <label className={styles.publish}><input type="checkbox" checked={draft.published} onChange={(e) => change({ published: e.target.checked })} /> انتشار محصول در فروشگاه</label><div className={styles.actions}><button type="button" className={styles.primary} onClick={() => void save()} disabled={saving || uploading}>{saving ? 'در حال ذخیره…' : 'ذخیره و ثبت محصول'}</button><button type="button" className={styles.secondary} onClick={() => setDraft(null)} disabled={saving}>انصراف</button></div>
    </section>}
  </main>;
}
