'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ApiError, api, getProfile, getTokens, uploadBusinessImage } from '@/lib/api';
import type { MeResponse } from '@/lib/types';
import styles from './admin-store.module.css';

type Variant = { size: string; color: string; sku: string; stock: number; price?: number };
type Product = { id: number; name: string; slug: string; brand: string; category: string; description: string; price: number; imageUrl?: string | null; images: string[]; variants: Variant[]; published: boolean };
type Draft = Omit<Product, 'id'> & { id?: number };
const blank = (): Draft => ({ name: '', slug: '', brand: '', category: '', description: '', price: 0, images: [], variants: [{ size: '', color: '', sku: '', stock: 0 }], published: false });
const asArray = (value: unknown): Product[] => Array.isArray(value) ? value : value && typeof value === 'object' && 'items' in value && Array.isArray((value as {items: unknown}).items) ? (value as {items: Product[]}).items : [];

export function AdminStore() {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    if (!getTokens()) { router.replace('/login?next=/admin/store'); return; }
    let active = true;
    getProfile().then((me: MeResponse) => {
      if (!active) return;
      if (!me.roles.some((role) => role !== 'USER')) { router.replace('/'); return; }
      setAllowed(true); void load();
    }).catch((err: unknown) => { if (active) { setError(err instanceof ApiError ? err.message : 'بررسی دسترسی ممکن نشد'); setLoading(false); } });
    return () => { active = false; };
  }, [router, load]);

  const change = (patch: Partial<Draft>) => setDraft((current) => current ? { ...current, ...patch } : null);
  const save = async () => {
    if (!draft) return;
    if (!draft.name.trim() || !draft.slug.trim() || !draft.brand.trim() || !draft.category.trim()) { setError('نام، شناسهٔ یکتا، برند و دسته‌بندی را تکمیل کنید.'); return; }
    setSaving(true); setError(''); setNotice('');
    const body = { ...draft, name: draft.name.trim(), slug: draft.slug.trim(), brand: draft.brand.trim(), category: draft.category.trim(), description: draft.description.trim() };
    try {
      const payload = { ...body, imageUrl: body.images[0] ?? null, variants: body.variants.map((variant) => ({ ...variant, price: body.price })) };
      if (draft.id) await api.patch(`/store/admin/products/${draft.id}`, payload);
      else await api.post('/store/admin/products', payload);
      setNotice(draft.id ? 'محصول ویرایش شد.' : 'محصول افزوده شد.'); setDraft(null); await load();
    } catch (err) { setError(err instanceof ApiError ? err.message : 'ذخیرهٔ محصول ناموفق بود'); }
    finally { setSaving(false); }
  };
  const upload = async (files: FileList | null) => {
    if (!draft || !files?.length) return;
    setUploading(true); setError('');
    try {
      const urls: string[] = [];
      for (const file of Array.from(files).slice(0, 8)) {
        if (file.size > 10 * 1024 * 1024) throw new Error('حجم هر تصویر حداکثر ۱۰ مگابایت است.');
        urls.push((await uploadBusinessImage(file)).url);
      }
      change({ images: [...draft.images, ...urls] });
    } catch (err) { setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'بارگذاری تصویر ناموفق بود'); }
    finally { setUploading(false); }
  };
  const edit = (product: Product) => setDraft({ ...product, images: product.images?.length ? product.images : product.imageUrl ? [product.imageUrl] : [], variants: product.variants?.length ? product.variants : [{ size: '', color: '', sku: '', stock: 0 }] });
  if (!allowed && !error) return <main className={styles.page} aria-busy="true"><p>در حال بررسی دسترسی…</p></main>;

  return <main className={styles.page} dir="rtl" data-testid="admin-store">
    <header className={styles.header}><div><p className={styles.eyebrow}>مدیریت فروشگاه</p><h1>محصولات و موجودی کفش</h1><p>محصولات فروشگاه با فهرست کسب‌وکارهای قدیمی جدا هستند.</p></div><div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}><Link href="/admin/store/orders" style={{ color: '#fff', background: '#08775d', borderRadius: 10, padding: '10px 14px', textDecoration: 'none', fontWeight: 700 }}>مدیریت سفارش‌ها ←</Link><Link className={styles.back} href="/admin">← پنل مدیریت</Link></div></header>
    {error && <div role="alert" className={styles.error}>{error}</div>}{notice && <div role="status" className={styles.notice}>{notice}</div>}
    {!draft ? <section className={styles.catalog} aria-label="فهرست محصولات">
      <div className={styles.sectionHead}><div><h2>فهرست محصولات</h2><span>{products.length.toLocaleString('fa-IR')} محصول</span></div><button className={styles.primary} onClick={() => { setError(''); setDraft(blank()); }}>＋ محصول جدید</button></div>
      {loading ? <p className={styles.state} aria-busy="true">در حال دریافت فهرست محصولات…</p> : products.length === 0 ? <div className={styles.state}><strong>هنوز محصولی ثبت نشده</strong><p>برای شروع، محصول اول فروشگاه را اضافه کنید.</p></div> : <div className={styles.list}>{products.map((p) => <article key={p.id} className={styles.product}>
        <div className={styles.thumb}>{p.images?.[0] || p.imageUrl ? <img src={p.images?.[0] ?? p.imageUrl ?? ''} alt="" /> : <span aria-hidden="true">👟</span>}</div><div className={styles.productInfo}><strong>{p.name}</strong><span>{p.brand} · {p.category}</span><small>{(p.price ?? p.variants?.[0]?.price ?? 0).toLocaleString('fa-IR')} ریال · {p.variants?.reduce((sum, v) => sum + Number(v.stock || 0), 0).toLocaleString('fa-IR')} جفت موجود</small></div><span className={`${styles.status} ${p.published ? styles.live : ''}`}>{p.published ? 'منتشرشده' : 'پیش‌نویس'}</span><button className={styles.secondary} onClick={() => edit(p)}>ویرایش</button>
      </article>)}</div>}
    </section> : <section className={styles.editor} aria-label={draft.id ? 'ویرایش محصول' : 'افزودن محصول'}>
      <div className={styles.sectionHead}><div><h2>{draft.id ? 'ویرایش محصول' : 'محصول جدید'}</h2><span>مشخصات محصول و تنوع‌های انبار</span></div><button className={styles.textButton} onClick={() => setDraft(null)}>بازگشت به فهرست</button></div>
      <div className={styles.formGrid}>
        <label>نام فارسی محصول *<input value={draft.name} onChange={(e) => change({ name: e.target.value })} maxLength={180} autoComplete="off" /></label>
        <label>شناسهٔ یکتا (Slug) *<input dir="ltr" value={draft.slug} onChange={(e) => change({ slug: e.target.value })} maxLength={180} placeholder="classic-runner" /></label>
        <label>برند *<input value={draft.brand} onChange={(e) => change({ brand: e.target.value })} /></label>
        <label>دسته‌بندی *<input value={draft.category} onChange={(e) => change({ category: e.target.value })} placeholder="ورزشی، روزمره…" /></label>
        <label>قیمت (ریال)<input type="number" min="0" inputMode="numeric" value={draft.price} onChange={(e) => change({ price: Number(e.target.value) })} /></label>
        <label className={styles.wide}>توضیحات<textarea rows={4} value={draft.description} onChange={(e) => change({ description: e.target.value })} /></label>
        <label className={styles.wide}>تصاویر محصول<input type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={uploading} onChange={(e) => void upload(e.target.files)} /><small>{uploading ? 'در حال فشرده‌سازی و بارگذاری تصاویر…' : 'حداکثر ۸ تصویر؛ با سرویس فشرده‌سازی تصویر بارگذاری می‌شوند.'}</small></label>
        {draft.images.length > 0 && <div className={`${styles.wide} ${styles.images}`}>{draft.images.map((url, i) => <div key={`${url}-${i}`}><img src={url} alt={`تصویر ${i + 1} محصول`} /><button type="button" aria-label={`حذف تصویر ${i + 1}`} onClick={() => change({ images: draft.images.filter((_, n) => n !== i) })}>×</button></div>)}</div>}
      </div>
      <div className={styles.variantHead}><div><h3>تنوع‌ها و موجودی</h3><p>برای هر سایز و رنگ، SKU و تعداد موجود را وارد کنید.</p></div><button className={styles.secondary} onClick={() => change({ variants: [...draft.variants, { size: '', color: '', sku: '', stock: 0 }] })}>＋ افزودن ردیف</button></div>
      <div className={styles.variantList}>{draft.variants.map((v, i) => <div className={styles.variant} key={i}><label>سایز<input value={v.size} onChange={(e) => change({ variants: draft.variants.map((x, n) => n === i ? { ...x, size: e.target.value } : x) })} placeholder="۴۲" /></label><label>رنگ<input value={v.color} onChange={(e) => change({ variants: draft.variants.map((x, n) => n === i ? { ...x, color: e.target.value } : x) })} /></label><label>SKU<input dir="ltr" value={v.sku} onChange={(e) => change({ variants: draft.variants.map((x, n) => n === i ? { ...x, sku: e.target.value } : x) })} /></label><label>موجودی<input type="number" min="0" inputMode="numeric" value={v.stock} onChange={(e) => change({ variants: draft.variants.map((x, n) => n === i ? { ...x, stock: Number(e.target.value) } : x) })} /></label><button className={styles.remove} disabled={draft.variants.length === 1} aria-label={`حذف تنوع ${i + 1}`} onClick={() => change({ variants: draft.variants.filter((_, n) => n !== i) })}>حذف</button></div>)}</div>
      <label className={styles.publish}><input type="checkbox" checked={draft.published} onChange={(e) => change({ published: e.target.checked })} /> انتشار محصول در فروشگاه</label>
      <div className={styles.actions}><button className={styles.primary} onClick={() => void save()} disabled={saving || uploading}>{saving ? 'در حال ذخیره…' : 'ذخیرهٔ محصول'}</button><button className={styles.secondary} onClick={() => setDraft(null)} disabled={saving}>انصراف</button></div>
    </section>}
  </main>;
}
