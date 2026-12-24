'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './storefront.module.css';

type ApiVariant = { id: string; sku?: string; size: string | number; color?: string; price: number; stock: number };
type ApiProduct = { id: string; slug: string; name: string; brand?: string; category: string; description: string; imageUrl?: string | null; images?: string[]; variants: ApiVariant[] };
export type Shoe = { id: string; slug: string; name: string; brand?: string; category: string; description: string; variants: { id: string; size: number; color?: string; price: number; stock: number }[]; imageUrl?: string; images: string[]; demo?: boolean; color: string; tone: string; label?: string };
const palettes: Record<string, string> = { روزمره: 'stone', رسمی: 'black', ورزشی: 'green' };
const tones: Record<string, string> = { stone: '#e8dfd2', black: '#d9d5d0', sand: '#dce5d8', blue: '#dbe6e8', brown: '#e8ded5', green: '#dce3d9' };
const storeGallery = [
  { src: '/store/gallery/IMG_20261216_212307.webp', title: 'ویترین مدل‌های روزمره', caption: 'کفش‌های اسپرت و روزمره' },
  { src: '/store/gallery/IMG_20261216_212312.webp', title: 'انتخاب‌های اسپرت', caption: 'مدل‌های متنوع برای هر سلیقه' },
  { src: '/store/gallery/IMG_20261216_212415.webp', title: 'کالکشن رسمی و کژوال', caption: 'از سایز ۳۷ تا ۴۷' },
];
const shoeCollection = [
  { src: '/store/shoes/img_20261216_212307-01.webp', title: 'مدل تصویری 01' },
  { src: '/store/shoes/img_20261216_212307-02.webp', title: 'مدل تصویری 02' },
  { src: '/store/shoes/img_20261216_212307-03.webp', title: 'مدل تصویری 03' },
  { src: '/store/shoes/img_20261216_212307-04.webp', title: 'مدل تصویری 04' },
  { src: '/store/shoes/img_20261216_212307-05.webp', title: 'مدل تصویری 05' },
  { src: '/store/shoes/img_20261216_212307-06.webp', title: 'مدل تصویری 06' },
  { src: '/store/shoes/img_20261216_212307-07.webp', title: 'مدل تصویری 07' },
  { src: '/store/shoes/img_20261216_212307-08.webp', title: 'مدل تصویری 08' },
  { src: '/store/shoes/img_20261216_212307-09.webp', title: 'مدل تصویری 09' },
  { src: '/store/shoes/img_20261216_212307-10.webp', title: 'مدل تصویری 10' },
  { src: '/store/shoes/img_20261216_212307-11.webp', title: 'مدل تصویری 11' },
  { src: '/store/shoes/img_20261216_212307-12.webp', title: 'مدل تصویری 12' },
  { src: '/store/shoes/img_20261216_212307-13.webp', title: 'مدل تصویری 13' },
  { src: '/store/shoes/img_20261216_212307-14.webp', title: 'مدل تصویری 14' },
  { src: '/store/shoes/img_20261216_212307-15.webp', title: 'مدل تصویری 15' },
  { src: '/store/shoes/img_20261216_212307-16.webp', title: 'مدل تصویری 16' },
  { src: '/store/shoes/img_20261216_212307-17.webp', title: 'مدل تصویری 17' },
  { src: '/store/shoes/img_20261216_212307-18.webp', title: 'مدل تصویری 18' },
  { src: '/store/shoes/img_20261216_212307-19.webp', title: 'مدل تصویری 19' },
  { src: '/store/shoes/img_20261216_212307-20.webp', title: 'مدل تصویری 20' },
  { src: '/store/shoes/img_20261216_212307-21.webp', title: 'مدل تصویری 21' },
  { src: '/store/shoes/img_20261216_212307-22.webp', title: 'مدل تصویری 22' },
  { src: '/store/shoes/img_20261216_212307-23.webp', title: 'مدل تصویری 23' },
  { src: '/store/shoes/img_20261216_212307-24.webp', title: 'مدل تصویری 24' },
  { src: '/store/shoes/img_20261216_212307-25.webp', title: 'مدل تصویری 25' },
  { src: '/store/shoes/img_20261216_212307-26.webp', title: 'مدل تصویری 26' },
  { src: '/store/shoes/img_20261216_212312-01.webp', title: 'مدل تصویری 27' },
  { src: '/store/shoes/img_20261216_212312-02.webp', title: 'مدل تصویری 28' },
  { src: '/store/shoes/img_20261216_212312-03.webp', title: 'مدل تصویری 29' },
  { src: '/store/shoes/img_20261216_212312-04.webp', title: 'مدل تصویری 30' },
  { src: '/store/shoes/img_20261216_212312-05.webp', title: 'مدل تصویری 31' },
  { src: '/store/shoes/img_20261216_212312-06.webp', title: 'مدل تصویری 32' },
  { src: '/store/shoes/img_20261216_212312-07.webp', title: 'مدل تصویری 33' },
  { src: '/store/shoes/img_20261216_212312-08.webp', title: 'مدل تصویری 34' },
  { src: '/store/shoes/img_20261216_212312-09.webp', title: 'مدل تصویری 35' },
  { src: '/store/shoes/img_20261216_212312-10.webp', title: 'مدل تصویری 36' },
  { src: '/store/shoes/img_20261216_212312-11.webp', title: 'مدل تصویری 37' },
  { src: '/store/shoes/img_20261216_212312-12.webp', title: 'مدل تصویری 38' },
  { src: '/store/shoes/img_20261216_212312-13.webp', title: 'مدل تصویری 39' },
  { src: '/store/shoes/img_20261216_212312-14.webp', title: 'مدل تصویری 40' },
  { src: '/store/shoes/img_20261216_212312-15.webp', title: 'مدل تصویری 41' },
  { src: '/store/shoes/img_20261216_212312-16.webp', title: 'مدل تصویری 42' },
  { src: '/store/shoes/img_20261216_212312-17.webp', title: 'مدل تصویری 43' },
  { src: '/store/shoes/img_20261216_212312-18.webp', title: 'مدل تصویری 44' },
  { src: '/store/shoes/img_20261216_212312-19.webp', title: 'مدل تصویری 45' },
  { src: '/store/shoes/img_20261216_212312-20.webp', title: 'مدل تصویری 46' },
  { src: '/store/shoes/img_20261216_212312-21.webp', title: 'مدل تصویری 47' },
  { src: '/store/shoes/img_20261216_212312-22.webp', title: 'مدل تصویری 48' },
  { src: '/store/shoes/img_20261216_212312-23.webp', title: 'مدل تصویری 49' },
  { src: '/store/shoes/img_20261216_212312-24.webp', title: 'مدل تصویری 50' },
  { src: '/store/shoes/img_20261216_212312-25.webp', title: 'مدل تصویری 51' },
  { src: '/store/shoes/img_20261216_212312-26.webp', title: 'مدل تصویری 52' },
  { src: '/store/shoes/img_20261216_212415-01.webp', title: 'مدل تصویری 53' },
  { src: '/store/shoes/img_20261216_212415-02.webp', title: 'مدل تصویری 54' },
  { src: '/store/shoes/img_20261216_212415-03.webp', title: 'مدل تصویری 55' },
  { src: '/store/shoes/img_20261216_212415-04.webp', title: 'مدل تصویری 56' },
  { src: '/store/shoes/img_20261216_212415-05.webp', title: 'مدل تصویری 57' },
  { src: '/store/shoes/img_20261216_212415-06.webp', title: 'مدل تصویری 58' },
  { src: '/store/shoes/img_20261216_212415-07.webp', title: 'مدل تصویری 59' },
  { src: '/store/shoes/img_20261216_212415-08.webp', title: 'مدل تصویری 60' },
  { src: '/store/shoes/img_20261216_212415-09.webp', title: 'مدل تصویری 61' },
  { src: '/store/shoes/img_20261216_212415-10.webp', title: 'مدل تصویری 62' },
  { src: '/store/shoes/img_20261216_212415-11.webp', title: 'مدل تصویری 63' },
  { src: '/store/shoes/img_20261216_212415-12.webp', title: 'مدل تصویری 64' },
  { src: '/store/shoes/img_20261216_212415-13.webp', title: 'مدل تصویری 65' },
  { src: '/store/shoes/img_20261216_212415-14.webp', title: 'مدل تصویری 66' },
  { src: '/store/shoes/img_20261216_212415-15.webp', title: 'مدل تصویری 67' },
  { src: '/store/shoes/img_20261216_212415-16.webp', title: 'مدل تصویری 68' },
  { src: '/store/shoes/img_20261216_212415-17.webp', title: 'مدل تصویری 69' },
  { src: '/store/shoes/img_20261216_212415-18.webp', title: 'مدل تصویری 70' },
  { src: '/store/shoes/img_20261216_212415-19.webp', title: 'مدل تصویری 71' },
  { src: '/store/shoes/img_20261216_212415-20.webp', title: 'مدل تصویری 72' },
  { src: '/store/shoes/img_20261216_212415-21.webp', title: 'مدل تصویری 73' },
  { src: '/store/shoes/img_20261216_212415-22.webp', title: 'مدل تصویری 74' },
  { src: '/store/shoes/img_20261216_212415-23.webp', title: 'مدل تصویری 75' },
  { src: '/store/shoes/img_20261216_212415-24.webp', title: 'مدل تصویری 76' },
  { src: '/store/shoes/img_20261216_212415-25.webp', title: 'مدل تصویری 77' },
  { src: '/store/shoes/img_20261216_212415-26.webp', title: 'مدل تصویری 78' },
  { src: '/store/shoes/img_20261216_212415-27.webp', title: 'مدل تصویری 79' },
  { src: '/store/shoes/img_20261216_212415-28.webp', title: 'مدل تصویری 80' },
  { src: '/store/shoes/img_20261216_212415-29.webp', title: 'مدل تصویری 81' },
  { src: '/store/shoes/img_20261216_212415-30.webp', title: 'مدل تصویری 82' },
  { src: '/store/shoes/img_20261216_212415-31.webp', title: 'مدل تصویری 83' }
];
function normalizeProduct(raw: ApiProduct): Shoe {
  return { id: String(raw.id), slug: raw.slug, name: raw.name, brand: raw.brand, category: raw.category, description: raw.description || '', imageUrl: raw.imageUrl || undefined, images: Array.isArray(raw.images) ? raw.images.filter((x): x is string => typeof x === 'string') : [], variants: (raw.variants || []).map(v => ({ id: String(v.id), size: Number(v.size), color: v.color, price: v.price / 10, stock: Number(v.stock) })), color: palettes[raw.category] || 'stone', tone: tones[palettes[raw.category] || 'stone'] };
}
export const demoShoes: Shoe[] = [
  { id: 'demo-s1', slug: 'atlas-leather-sneaker', name: 'کتانی اطلس', category: 'روزمره', price: 2890000, color: 'stone', tone: '#e8dfd2', label: 'نمونهٔ نمایشی', description: 'کتانی سبک با رویهٔ تنفس‌پذیر و زیرهٔ نرم؛ همراهی راحت برای تمام روز.', sizes: [39,40,41,42,43,44] },
  { id: 'demo-s2', slug: 'noir-classic-derby', name: 'دربی کلاسیک نوآر', category: 'رسمی', price: 4250000, color: 'black', tone: '#d9d5d0', label: 'نمونهٔ نمایشی', description: 'فرم کلاسیک و خوش‌پوش با پرداخت دقیق برای موقعیت‌های رسمی.', sizes: [39,40,41,42,43] },
].map(p => ({ ...p, demo: true, variants: [], images: [] }));
export type CartLine = { product: Shoe; variantId: string; size: number; quantity: number };
const CART_KEY = 'shahrjo.store.cart.v1';
function readCart(): CartLine[] { try { const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(raw) ? raw.filter((l: CartLine) => typeof l.variantId === 'string' && !l.product?.demo) : []; } catch { return []; } }
function useCatalog() { const [products, setProducts] = useState<Shoe[]>([]); const [loaded, setLoaded] = useState(false); const [failed, setFailed] = useState(false); const refresh = useCallback(async () => { try { const r = await fetch('/api/v1/store/products', { cache: 'no-store' }); if (!r.ok) throw Error(); const body = await r.json(); const rows = Array.isArray(body) ? body : body.data; if (!Array.isArray(rows)) throw Error(); setProducts(rows.map(normalizeProduct)); setFailed(false); } catch { setFailed(true); setProducts([]); } finally { setLoaded(true); } }, []); useEffect(() => { void refresh(); }, [refresh]); return { products, loaded, failed, refresh }; }
export function useStoreCart() {
  const [lines, setLines] = useState<CartLine[]>([]); const { products } = useCatalog();
  useEffect(() => { setLines(readCart()); }, []);
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(lines)); } catch { /* storage unavailable */ } }, [lines]);
  const liveLines = useMemo(() => lines.flatMap(line => { const product = products.find(p => p.id === line.product.id); const variant = product?.variants.find(v => v.id === line.variantId); return product && variant ? [{ ...line, product, size: variant.size, price: variant.price, stock: variant.stock }] : []; }), [lines, products]);
  const add = useCallback((product: Shoe, variant: Shoe['variants'][number]) => { if (product.demo || !variant.id || variant.stock < 1) return; setLines(old => { const match = old.find(l => l.variantId === variant.id); return match ? old.map(l => l === match ? { ...l, quantity: l.quantity + 1 } : l) : [...old, { product, variantId: variant.id, size: variant.size, quantity: 1 }]; }); }, []);
  const change = useCallback((variantId: string, delta: number) => setLines(old => old.map(l => l.variantId === variantId ? { ...l, quantity: Math.max(1, l.quantity + delta) } : l).filter(l => l.quantity > 0)), []);
  const remove = useCallback((variantId: string) => setLines(old => old.filter(l => l.variantId !== variantId)), []);
  const clear = useCallback(() => setLines([]), []);
  const count = lines.reduce((n, line) => n + line.quantity, 0);
  const total = liveLines.reduce((n, line) => n + ('price' in line ? line.price * line.quantity : 0), 0);
  return { lines: liveLines, add, change, remove, clear, count, total };
}
export function money(value: number) { return new Intl.NumberFormat('fa-IR').format(value) + ' تومان'; }
export function ShoeArt({ product, large = false }: { product: Shoe; large?: boolean }) {
  const image = product.imageUrl || product.images?.[0];
  return <div className={`${styles.art} ${large ? styles.artLarge : ''}`} style={{ background: image ? `center / cover no-repeat url("${image}")` : `radial-gradient(ellipse at 50% 55%, #fff9 0 25%, transparent 60%), ${product.tone}` }} aria-label={image ? product.name : `نمای گرافیکی ${product.name}`} role="img">{!image && <><span className={`${styles.shoe} ${styles[product.color] ?? ''}`} aria-hidden="true">⌁</span><span className={styles.artCaption}>SHOE STUDIO · {product.category}</span></>}</div>;
}
export function ProductCard({ product }: { product: Shoe }) { const variant = product.variants.find(v => v.stock > 0); return <article className={styles.productCard}><Link href={`/products/${product.slug}`} className={styles.artLink}><ShoeArt product={product} /><span className={styles.productTag}>{product.demo ? 'نمونهٔ نمایشی · غیرقابل خرید' : product.label || 'کالکشن'}</span><span className={styles.quickArrow}>↗</span></Link><div className={styles.productInfo}><div><span className={styles.category}>{product.category}</span><h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3></div><div className={styles.prices}><b>{variant ? money(variant.price) : product.demo ? 'قیمت نمونه' : 'ناموجود'}</b></div></div><Link className={styles.cardAction} href={`/products/${product.slug}`}>مشاهدهٔ محصول <span>←</span></Link></article>; }
export function StoreHeader({ count = 0 }: { count?: number }) { return <header className={styles.storeHeader}><Link href="/" className={styles.logo}><span className={styles.logoMark}>S</span><span><b>شهرجو</b><small>استودیو کفش</small></span></Link><nav><a href="/#catalog">کالکشن</a><a href="/#story">دربارهٔ ما</a></nav><Link href="/admin/login?next=/admin" className={styles.profileLink} aria-label="ورود مدیریت" title="ورود مدیریت"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"/></svg></Link><Link href="/cart" className={styles.cartLink}>سبد خرید <span>{new Intl.NumberFormat('fa-IR').format(count)}</span></Link></header>; }
export function StoreFooter() { return <footer className={styles.footer}><span>با دقت انتخاب شده، برای هر روز شما.</span><span>پرداخت امن از طریق درگاه سپال · نماد اعتماد الکترونیکی</span></footer>; }
export function HomeStore() {
 const catalog = useCatalog(); const [query,setQuery]=useState(''); const [category,setCategory]=useState('همه'); const [maxPrice,setMaxPrice]=useState(6000000); const [sort,setSort]=useState('featured'); const cart=useStoreCart();
 const products = catalog.products.length ? catalog.products : demoShoes;
 const filtered=useMemo(()=>{let result=products.filter(p=>(category==='همه'||p.category===category)&&(!p.variants.length||p.variants.some(v=>v.price<=maxPrice))&&p.name.toLowerCase().includes(query.trim().toLowerCase()));if(sort==='low')result.sort((a,b)=>(a.variants[0]?.price||0)-(b.variants[0]?.price||0));if(sort==='high')result.sort((a,b)=>(b.variants[0]?.price||0)-(a.variants[0]?.price||0));if(sort==='new')result.reverse();return result;},[products,category,maxPrice,query,sort]);
 return <main className={styles.store}><div className={styles.shell}><StoreHeader count={cart.count}/><section className={styles.hero}><div className={styles.heroCopy}><span className={styles.eyebrow}>کالکشن تازه · بهار ۱۴۰۵</span><h1>قدم‌های تو،<br/><em>امضای استایل تو.</em></h1><p>کفش‌هایی برای زندگی واقعی؛ با طراحی ماندگار، کیفیتی که حس می‌کنی و راحتی‌ای که هر روز همراهت می‌ماند.</p><a href="#catalog" className={styles.primaryButton}>دیدن کالکشن <span>←</span></a><div className={styles.heroProof}><span>✳</span> انتخاب دقیق · ارسال سراسری · پرداخت امن</div></div><div className={styles.heroVisual}><div className={styles.heroCircle}/><ShoeArt product={demoShoes[0]} large/><span className={styles.heroNote}>DESIGNED<br/>FOR EVERY STEP</span><span className={styles.heroIndex}>۰۱ — ۰۶</span></div><div className={styles.heroSide}>SHOES FOR YOUR EVERYDAY</div></section><section className={styles.benefits}><div><span>01</span><b>کیفیت ماندگار</b><small>جزئیات با وسواس انتخاب شده</small></div><div><span>02</span><b>ارسال به سراسر ایران</b><small>سفارش شما، مستقیم تا در خانه</small></div><div><span>03</span><b>خرید آسوده</b><small>پرداخت امن و پشتیبانی همراه</small></div></section><section className={styles.catalog} id="catalog"><div className={styles.sectionHeading}><div><span className={styles.eyebrow}>با وسواس انتخاب شده</span><h2>کفشِ روزهای تو</h2><p>از یک قدم معمولی، یک انتخاب خوب بساز.</p></div><span className={styles.resultCount}>{new Intl.NumberFormat('fa-IR').format(filtered.length)} محصول</span></div><div className={styles.galleryStrip} aria-label="تصاویر ویترین کفش‌های شهرجو">{storeGallery.map((item) => <article className={styles.galleryCard} key={item.src}><img src={item.src} alt={item.title} loading="lazy"/><div><b>{item.title}</b><span>{item.caption}</span></div></article>)}</div><div className={styles.shoeCollection} aria-label="مدل‌های تکی استخراج‌شده از تصاویر فروشگاه">{shoeCollection.map((item, index) => <article className={styles.shoePhotoCard} key={item.src}><img src={item.src} alt={item.title} loading="lazy"/><div><b>{item.title}</b><span className={styles.photoPrice}>۱٬۹۵۰٬۰۰۰ تومان</span><small>تصویر ارسالی فروشگاه · مدل موقت</small><button type="button" className={styles.photoCartButton} disabled title="برای خرید، ابتدا محصول در پنل مدیریت ثبت شود">افزودن به سبد خرید</button></div></article>)}</div>{catalog.failed&&<p className={styles.demoNotice}>محصولات زیر نمونه‌های نمایشی‌اند و امکان خرید ندارند. کاتالوگ زنده در دسترس نیست.</p>}{catalog.loaded&&!catalog.failed&&!catalog.products.length&&<p className={styles.demoNotice}>در حال حاضر محصولی برای فروش موجود نیست.</p>}<div className={styles.filters}><label className={styles.search}>⌕ <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="جست‌وجوی کفش…" aria-label="جست‌وجوی کفش"/></label><div className={styles.categoryFilters}>{['همه','روزمره','رسمی','ورزشی'].map(c=><button key={c} onClick={()=>setCategory(c)} className={category===c?styles.activeFilter:''}>{c}</button>)}</div><label className={styles.selectLabel}>مرتب‌سازی <select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">پیشنهادی</option><option value="new">جدیدترین</option><option value="low">ارزان‌ترین</option><option value="high">گران‌ترین</option></select></label></div><label className={styles.priceFilter}>تا {money(maxPrice)}<input type="range" min="1500000" max="6000000" step="100000" value={maxPrice} onChange={e=>setMaxPrice(Number(e.target.value))}/></label>{filtered.length?<div className={styles.productGrid}>{filtered.map(product=><ProductCard key={product.id} product={product}/>)}</div>:<div className={styles.empty}>محصولی با این مشخصات پیدا نشد. فیلترها را تغییر دهید.</div>}</section><section className={styles.story} id="story"><span className={styles.storyGlyph}>S.</span><div><span className={styles.eyebrow}>هر قدم، قصهٔ توست</span><h2>استایل خوب،<br/>از انتخاب درست شروع می‌شود.</h2><p>ما باور داریم کفش خوب قرار نیست فقط زیبا باشد؛ باید در تمام مسیر کنارت بماند. کالکشنی ساده، خوش‌ساخت و انتخاب‌شده برای روزهای پررفت‌وآمد.</p><Link href="/cart">انتخاب‌های من <span>←</span></Link></div></section><StoreFooter/></div></main>;
}
export function ProductDetail({ slug }: { slug: string }) { const router=useRouter(); const cart=useStoreCart();const [product,setProduct]=useState<Shoe|null>(null);const [size,setSize]=useState<number|null>(null);const [added,setAdded]=useState(false);const [loading,setLoading]=useState(true);useEffect(()=>{let live=true;fetch(`/api/v1/store/products/${encodeURIComponent(slug)}`,{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const body=await r.json();const normalized=normalizeProduct(body.data??body);if(live)setProduct(normalized);}).catch(()=>{if(live)setProduct(demoShoes.find(p=>p.slug===slug)??null);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[slug]);const selected=product?.variants.find(v=>v.size===size&&v.stock>0);return <main className={styles.store}><div className={styles.shell}><StoreHeader count={cart.count}/>{loading?<div className={styles.empty}>در حال دریافت محصول…</div>:!product?<div className={styles.notFound}><h1>این کفش پیدا نشد</h1><Link href="/#catalog">بازگشت به کالکشن</Link></div>:<><div className={styles.breadcrumb}><Link href="/">خانه</Link>　/　<Link href="/#catalog">کالکشن</Link>　/　{product.name}</div><section className={styles.detail}><ShoeArt product={product} large/><div className={styles.detailCopy}><span className={styles.eyebrow}>{product.category} · کالکشن استودیو</span><h1>{product.name}</h1><b className={styles.detailPrice}>{selected?money(selected.price):product.variants[0]?money(product.variants[0].price):product.demo?'نمونهٔ نمایشی':'ناموجود'}</b><p>{product.description}</p><h2>سایز خود را انتخاب کنید</h2>{product.demo&&<p className={styles.demoNotice}>این محصول نمونهٔ نمایشی است و قابل خرید نیست.</p>}<div className={styles.sizes}>{product.variants.map(v=><button key={v.id} disabled={v.stock<1} className={`${size===v.size?styles.selectedSize:''}`} onClick={()=>setSize(v.size)}>{new Intl.NumberFormat('fa-IR').format(v.size)}{v.stock<1?' · ناموجود':''}</button>)}</div><button className={styles.primaryButton} disabled={!selected||product.demo} onClick={()=>{if(selected&&product){cart.add(product,selected);setAdded(true);router.push('/cart');}}}>{added?'به سبد اضافه شد ✓':'افزودن به سبد خرید'}</button><div className={styles.deliveryInfo}>ارسال سراسری · پرداخت از درگاه امن سپال<br/>۷ روز فرصت بازگشت کالا</div></div></section></>}<StoreFooter/></div></main>; }
export function CartPage() { const cart=useStoreCart();return <main className={styles.store}><div className={styles.shell}><StoreHeader count={cart.count}/><section className={styles.cartPage}><span className={styles.eyebrow}>انتخاب‌های شما</span><h1>سبد خرید</h1>{cart.lines.length===0?<div className={styles.empty}>سبد خریدت هنوز خالی است یا کالاهای آن دیگر موجود نیستند.<br/><Link href="/#catalog">رفتن به کالکشن ←</Link></div>:<div className={styles.cartLayout}><div className={styles.cartLines}>{cart.lines.map(line=><article className={styles.cartLine} key={line.variantId}><ShoeArt product={line.product}/><div><h2>{line.product.name}</h2><small>سایز {new Intl.NumberFormat('fa-IR').format(line.size)} · {money(line.price)} · موجودی {line.stock}</small><div className={styles.quantity}><button onClick={()=>cart.change(line.variantId,-1)} aria-label="کم کردن تعداد">−</button><b>{new Intl.NumberFormat('fa-IR').format(line.quantity)}</b><button disabled={line.quantity>=line.stock} onClick={()=>cart.change(line.variantId,1)} aria-label="افزایش تعداد">+</button><button onClick={()=>cart.remove(line.variantId)}>حذف</button></div></div></article>)}</div><aside className={styles.summary}><h2>خلاصهٔ سفارش</h2><p><span>جمع کالاها</span><b>{money(cart.total)}</b></p><p><span>هزینهٔ ارسال</span><b>پس از ثبت نشانی</b></p><hr/><p className={styles.summaryTotal}><span>مبلغ نهایی</span><b>{money(cart.total)}</b></p><Link className={styles.primaryButton} href="/checkout">ادامه و ثبت سفارش <span>←</span></Link></aside></div>}</section><StoreFooter/></div></main>; }
export function CheckoutPage() { const cart=useStoreCart();const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [success,setSuccess]=useState('');useEffect(()=>{const params=new URLSearchParams(window.location.search);if(params.has('result'))setSuccess('بازگشت از درگاه ثبت شد. وضعیت پرداخت را از طریق تأیید نهایی سرور پیگیری کنید.');},[]);async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setError('');if(!cart.lines.length){setError('سبد خرید خالی یا نامعتبر است.');return;}const form=new FormData(e.currentTarget);const customerName=String(form.get('name')||'').trim(),mobile=String(form.get('phone')||'').trim(),province=String(form.get('province')||'').trim(),city=String(form.get('city')||'').trim(),address=String(form.get('address')||'').trim(),postalCode=String(form.get('postalCode')||'').trim();setBusy(true);try{const orderRes=await fetch('/api/v1/store/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customerName,mobile,address:`استان ${province}، شهر ${city}، کد پستی ${postalCode}، ${address}`,items:cart.lines.map(line=>({variantId:Number(line.variantId),quantity:line.quantity}))})});const orderBody=await orderRes.json().catch(()=>({}));if(!orderRes.ok)throw Error(orderBody.message||'ثبت سفارش ممکن نشد.');const order=orderBody.data??orderBody;if(!order.orderId)throw Error('پاسخ ثبت سفارش معتبر نیست.');const payRes=await fetch(`/api/v1/store/orders/${encodeURIComponent(order.orderId)}/payment`,{method:'POST'});const payBody=await payRes.json().catch(()=>({}));if(!payRes.ok)throw Error(payBody.message||'شروع پرداخت ممکن نشد.');const payment=payBody.data??payBody;if(typeof payment.paymentUrl!=='string')throw Error('نشانی پرداخت در پاسخ سرور موجود نیست.');window.location.assign(payment.paymentUrl);}catch(err){setError(err instanceof Error?err.message:'خطای پیش‌بینی‌نشده.');}finally{setBusy(false);}}
 return <main className={styles.store}><div className={styles.shell}><StoreHeader count={cart.count}/><section className={styles.checkoutPage}><span className={styles.eyebrow}>فقط یک قدم تا انتخابت</span><h1>ثبت سفارش</h1>{success?<div className={styles.noticeSuccess}>{success}<p>تا زمان تأیید سرور، نتیجهٔ پرداخت قطعی تلقی نمی‌شود.</p><Link href="/">بازگشت به فروشگاه</Link></div>:<div className={styles.cartLayout}><form className={styles.checkoutForm} onSubmit={submit}><h2>اطلاعات تحویل</h2><label>نام و نام خانوادگی<input name="name" required autoComplete="name"/></label><label>شمارهٔ موبایل<input name="phone" required inputMode="tel" autoComplete="tel" pattern="[0-9۰-۹+() -]{10,}"/></label><div className={styles.formRow}><label>استان<input name="province" required autoComplete="address-level1"/></label><label>شهر<input name="city" required autoComplete="address-level2"/></label></div><label>نشانی کامل<input name="address" required autoComplete="street-address"/></label><label>کد پستی<input name="postalCode" inputMode="numeric" required autoComplete="postal-code"/></label>{error&&<p className={styles.error} role="alert">{error}</p>}<button className={styles.primaryButton} disabled={busy||!cart.lines.length}>{busy?'در حال ثبت سفارش…':'ثبت سفارش و پرداخت امن'}</button><small>درگاه پرداخت امن · وضعیت سفارش پس از پاسخ سرور نمایش داده می‌شود.</small></form><aside className={styles.summary}><h2>خلاصهٔ سفارش</h2>{cart.lines.map(line=><p key={line.variantId}><span>{line.product.name} × {new Intl.NumberFormat('fa-IR').format(line.quantity)}</span><b>{money(line.price*line.quantity)}</b></p>)}<hr/><p className={styles.summaryTotal}><span>جمع سفارش</span><b>{money(cart.total)}</b></p></aside></div>}</section><StoreFooter/></div></main>;
}

export function PaymentResult({ state, invoiceNumber }: { state?: string; invoiceNumber?: string }) {
  const normalized = state === 'paid' || state === 'cancelled' || state === 'failed' ? state : 'unknown';
  useEffect(() => { if (normalized === 'paid') localStorage.removeItem(CART_KEY); }, [normalized]);
  const title = normalized === 'paid' ? 'پرداخت با موفقیت تأیید شد' : normalized === 'cancelled' ? 'پرداخت لغو شد' : normalized === 'failed' ? 'پرداخت تأیید نشد' : 'وضعیت پرداخت مشخص نیست';
  const detail = normalized === 'paid' ? 'پرداخت توسط سرور بررسی و تأیید شده است.' : normalized === 'cancelled' ? 'سفارشتان ثبت نشده و موجودی کالا آزاد شده است.' : normalized === 'failed' ? 'تأیید پرداخت از درگاه دریافت نشد؛ در صورت کسر وجه با پشتیبانی تماس بگیرید.' : 'نتیجهٔ این نشانی قابل تأیید نیست؛ وضعیت سفارش را از پشتیبانی پیگیری کنید.';
  return <main className={styles.store}><div className={styles.shell}><StoreHeader count={0}/><section className={styles.checkoutPage}><span className={styles.eyebrow}>وضعیت سفارش</span><h1>{title}</h1><div className={styles.noticeSuccess}><p>{detail}</p>{invoiceNumber && <p>شمارهٔ سفارش: <b dir="ltr">{invoiceNumber}</b></p>}<Link href="/">بازگشت به فروشگاه</Link></div></section><StoreFooter/></div></main>;
}
