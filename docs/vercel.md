# استقرار وب شهرجو روی Vercel

این مخزن یک monorepo است. بخش `apps/web` با Next.js برای Vercel آماده شده و فایل `vercel.json` دستور نصب و build آن را مشخص می‌کند.

## تنظیمات پروژه در Vercel

هنگام Import کردن مخزن `javad136999/shahrjo`:

- Framework: `Next.js`
- Root Directory: ریشه مخزن (`.`)
- Install Command: از `vercel.json`
- Build Command: از `vercel.json`
- Node.js: نسخه 20 یا جدیدتر

متغیرهای لازم برای محیط‌های Preview و Production:

```text
NEXT_PUBLIC_SITE_URL=https://دامنه-وب-شما
API_URL=https://آدرس-عمومی-api-شما
```

`API_URL` باید به آدرس عمومی HTTPS سرویس NestJS اشاره کند. وب‌سایت درخواست‌های `/api/*` را از طریق rewrite به این API می‌فرستد؛ بنابراین نباید در Vercel آن را `localhost` یا آدرس داخلی Docker قرار داد.

## محدودیت مهم

فقط وب با این تنظیمات روی Vercel آماده است. API فعلی NestJS به Prisma/PostgreSQL، Redis و ذخیره‌سازی فایل محلی وابسته است و برای اجرای کامل روی Vercel باید جداگانه روی یک سرویس مناسب Node/Docker اجرا شود. آپلودهای فعلی نیز روی فایل‌سیستم محلی ذخیره می‌شوند و برای اجرای بدون VPS باید به Supabase Storage یا S3 منتقل شوند.

پس از آنلاین‌شدن API، مقدار `API_URL` را در Vercel ثبت و یک Redeploy انجام دهید. سپس مسیر `/api/v1/health` و ورود/ثبت‌نام را بررسی کنید.
