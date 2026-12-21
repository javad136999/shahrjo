'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { SITE_CONTACT } from '@/lib/site-contact';
import { useRouter } from 'next/navigation';
import {
  ApiError,
  approveAdminAd,
  deleteAdminAd,
  approveAdminBusiness,
  approveAdminSubscription,
  getAdminAds,
  getAdminBusinesses,
  getAdminServiceListings,
  getAdminOverview,
  getAdminSubscriptions,
  getAdminVisits,
  getProfile,
  getTokens,
  rejectAdminAd,
  rejectAdminBusiness,
  rejectAdminSubscription,
  suspendAdminBusiness,
  deleteAdminBusiness,
  deleteAdminServiceListing,
  deleteAdminSubscription,
} from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { AdminOverview, QueueAd, QueueBusiness, QueueServiceListing, QueueSubscription, VisitStats } from '@/lib/types';
import { AdminRewardUsers } from '@/components/admin-reward-users';

type Tab = 'ads' | 'businesses' | 'services' | 'subscriptions';
type VisitPeriod = 'daily' | 'monthly' | 'yearly';
type QueueStatus = { ads: string; businesses: string; services: string; subscriptions: string };

const VISIT_PERIODS: { key: VisitPeriod; label: string }[] = [
  { key: 'daily', label: 'روزانه' },
  { key: 'monthly', label: 'ماهانه' },
  { key: 'yearly', label: 'سالانه' },
];

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'ads', label: 'آگهی‌ها', icon: '📝' },
  { key: 'businesses', label: 'کسب‌وکارها', icon: '🏬' },
  { key: 'services', label: 'مشاغل و خدمات', icon: '🧰' },
  { key: 'subscriptions', label: 'اشتراک‌ها', icon: '👑' },
];

const STATUS_OPTIONS: Record<Tab, string[]> = {
  ads: ['PENDING', 'APPROVED', 'REJECTED'],
  businesses: ['PENDING', 'APPROVED', 'REJECTED', 'CLOSED'],
  services: [],
  subscriptions: ['PENDING_REVIEW', 'ACTIVE', 'REJECTED'],
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: 'در انتظار',
  APPROVED: 'تأیید شده',
  REJECTED: 'رد شده',
  CLOSED: 'معلق',
  DELETED: 'حذف‌شده',
  PENDING_REVIEW: 'در انتظار بررسی',
  ACTIVE: 'فعال',
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  SUCCESS: 'موفق',
  FAILED: 'ناموفق',
  CANCELED: 'لغو‌شده',
  CREATED: 'در انتظار پرداخت',
  STARTED: 'در حال پرداخت',
};

const TIER_LABEL: Record<string, string> = { GOLD: 'طلایی', SILVER: 'نقره‌ای', FREE: 'رایگان' };

/** Plan prices are stored in Rial; the operator reads Toman. */
function formatToman(amount: number): string {
  return `${Math.round(amount / 10).toLocaleString('fa-IR')} تومان`;
}

/**
 * Admin moderation panel (Phase 8): queues for ads, businesses and paid
 * subscriptions with approve/reject actions. The API enforces permissions
 * and city scope — this component only hides what the operator cannot do.
 */
export function AdminPanel() {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [hasStoreRole, setHasStoreRole] = useState(false);
  const [canDeleteServiceListings, setCanDeleteServiceListings] = useState(false);
  const [canViewRewardUsers, setCanViewRewardUsers] = useState(false);
  const [canManageRewardUsers, setCanManageRewardUsers] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [visits, setVisits] = useState<VisitStats | null>(null);
  const [visitPeriod, setVisitPeriod] = useState<VisitPeriod>('daily');
  const [tab, setTab] = useState<Tab>('ads');
  const [status, setStatus] = useState<QueueStatus>({ ads: 'PENDING', businesses: 'PENDING', services: '', subscriptions: 'PENDING_REVIEW' });
  const [ads, setAds] = useState<QueueAd[]>([]);
  const [businesses, setBusinesses] = useState<QueueBusiness[]>([]);
  const [serviceListings, setServiceListings] = useState<QueueServiceListing[]>([]);
  const [subs, setSubs] = useState<QueueSubscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      setOverview(await getAdminOverview());
    } catch {
      // non-fatal: counters are cosmetic
    }
  }, []);

  const loadVisits = useCallback(async () => {
    try {
      setVisits(await getAdminVisits());
    } catch {
      // non-fatal: analytics are informational
    }
  }, []);

  const loadQueue = useCallback(async (activeTab: Tab, activeStatus: string) => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'ads') setAds(await getAdminAds(activeStatus));
      else if (activeTab === 'businesses') setBusinesses(await getAdminBusinesses(activeStatus));
      else if (activeTab === 'services') setServiceListings(await getAdminServiceListings());
      else setSubs(await getAdminSubscriptions(activeStatus));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'دریافت فهرست ممکن نشد');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!getTokens()) {
      router.replace('/login?next=/admin');
      return;
    }
    let alive = true;
    (async () => {
      try {
        const me = await getProfile();
        if (!alive) return;
        setHasStoreRole(me.roles.includes('STORE_ADMIN'));
        const isStoreOnly = me.roles.includes('STORE_ADMIN') && !me.roles.some((role) => ['SUPER_ADMIN', 'PROVINCE_ADMIN', 'CITY_ADMIN'].includes(role));
        if (isStoreOnly) {
          router.replace('/admin/store');
          return;
        }
        const isAdmin = me.roles.some((r) => r !== 'USER');
        const canViewRewards = me.roles.some((role) => ['SUPER_ADMIN', 'PROVINCE_ADMIN', 'CITY_ADMIN'].includes(role));
        const canManageRewards = me.roles.some((role) => ['SUPER_ADMIN', 'PROVINCE_ADMIN'].includes(role));
        const canDeleteServices = me.roles.some((role) => ['SUPER_ADMIN', 'PROVINCE_ADMIN', 'CITY_ADMIN'].includes(role));
        setAllowed(isAdmin);
        setCanDeleteServiceListings(canDeleteServices);
        setCanViewRewardUsers(canViewRewards);
        setCanManageRewardUsers(canManageRewards);
        if (isAdmin) {
          await Promise.all([loadOverview(), loadVisits()]);
          await loadQueue('ads', 'PENDING');
        }
      } catch {
        if (alive) setAllowed(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [router, loadOverview, loadVisits, loadQueue]);

  async function switchTab(next: Tab) {
    setTab(next);
    await loadQueue(next, status[next]);
  }

  async function switchStatus(next: string) {
    setStatus((s) => ({ ...s, [tab]: next }));
    await loadQueue(tab, next);
  }

  async function run(action: () => Promise<unknown>, success: string, id: number) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      await Promise.all([loadQueue(tab, status[tab]), loadOverview()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'عملیات انجام نشد');
    } finally {
      setBusyId(null);
    }
  }

  async function askReason(): Promise<string | null> {
    // Simple prompt keeps the panel dependency-free; empty/cancel = abort.
    return window.prompt('علت رد چیست؟ (حداقل ۳ حرف)');
  }

  if (allowed === null) {
    return (
      <div className="ad-page">
        <p className="loading muted" aria-busy>
          در حال بررسی دسترسی…
        </p>
      </div>
    );
  }

  if (allowed === false) {
    return (
      <div className="ad-page">
        <section className="result-card result-card--err">
          <div className="result-card__icon" aria-hidden>
            🔒
          </div>
          <h1>دسترسی ندارید</h1>
          <p>این بخش فقط برای مدیران شهرجو است. اگر فکر می‌کنید این اشتباه است، با <a href={SITE_CONTACT.phoneHref} dir="ltr" className="support-tel">پشتیبانی</a> تماس بگیرید.</p>
          <div className="result-card__actions">
            <Link href="/" className="btn btn-primary">
              صفحه اصلی
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const queue: (QueueAd | QueueBusiness | QueueServiceListing | QueueSubscription)[] =
    tab === 'ads' ? ads : tab === 'businesses' ? businesses : tab === 'services' ? serviceListings : subs;

  // visit chart of the selected period (30 days / 12 months / 3 years)
  const visitSeries = visits ? visits[visitPeriod].series : [];
  const visitMax = Math.max(1, ...visitSeries.map((p) => p.visits));
  const visitSum = visitSeries.reduce((acc, p) => acc + p.visits, 0);

  return (
    <div className="ad-page admin-dashboard" data-testid="admin-panel">
      <section className="plans-hero">
        <span className="icon-tile icon-tile--lg" aria-hidden>
          🛡️
        </span>
        <div>
          <h1>پنل مدیریت</h1>
          <p className="muted">تأیید آگهی‌ها، کسب‌وکارها و اشتراک‌های پرداخت‌شده</p>
        </div>
        {hasStoreRole && <Link href="/admin/store" className="btn btn-ghost">مدیریت فروشگاه</Link>}
      </section>

      {overview && (
        <div className="stats-row" data-testid="admin-stats">
          <div className="stat-card">
            <span aria-hidden>📝</span>
            <strong>{overview.pendingAds.toLocaleString('fa-IR')}</strong>
            <span className="muted small">آگهی در انتظار</span>
          </div>
          <div className="stat-card">
            <span aria-hidden>🏬</span>
            <strong>{overview.pendingBusinesses.toLocaleString('fa-IR')}</strong>
            <span className="muted small">کسب‌وکار در انتظار</span>
          </div>
          <div className="stat-card">
            <span aria-hidden>👑</span>
            <strong>{overview.pendingSubscriptions.toLocaleString('fa-IR')}</strong>
            <span className="muted small">اشتراک در انتظار</span>
          </div>
          <div className="stat-card admin-stats__verified-users" data-testid="admin-verified-users">
            <span aria-hidden>📱</span>
            <strong>{overview.verifiedUsers.toLocaleString('fa-IR')}</strong>
            <span className="muted small">کاربر واقعی با ورود موبایلی</span>
          </div>
        </div>
      )}

      {visits && (
        <section className="admin-visits" data-testid="admin-visits">
          <div className="admin-visits__head">
            <h2>📊 بازدید سایت</h2>
            <div className="admin-visits__periods" role="group" aria-label="بازه آمار بازدید">
              {VISIT_PERIODS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={visitPeriod === p.key}
                  className={`admin-visits__period${visitPeriod === p.key ? ' is-active' : ''}`}
                  data-testid={`visit-period-${p.key}`}
                  onClick={() => setVisitPeriod(p.key)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="stats-row admin-visits__totals">
            <div className="stat-card">
              <span aria-hidden>📅</span>
              <strong>{visits.daily.total.toLocaleString('fa-IR')}</strong>
              <span className="muted small">بازدید امروز</span>
            </div>
            <div className="stat-card">
              <span aria-hidden>🗓️</span>
              <strong>{visits.monthly.total.toLocaleString('fa-IR')}</strong>
              <span className="muted small">بازدید این ماه</span>
            </div>
            <div className="stat-card">
              <span aria-hidden>📆</span>
              <strong>{visits.yearly.total.toLocaleString('fa-IR')}</strong>
              <span className="muted small">بازدید امسال</span>
            </div>
          </div>
          <div
            className="admin-visits__chart"
            role="img"
            aria-label={`نمودار بازدید ${VISIT_PERIODS.find((p) => p.key === visitPeriod)?.label ?? ''}`}
            data-testid="admin-visits-chart"
          >
            {visitSeries.map((point) => (
              <span
                key={point.key}
                className={`admin-visits__bar${point.visits === 0 ? ' is-empty' : ''}`}
                data-testid={`visit-bar-${point.key}`}
                style={{ height: `${Math.max(3, Math.round((point.visits / visitMax) * 100))}%` }}
                title={`${point.key}: ${point.visits.toLocaleString('fa-IR')} بازدید`}
              />
            ))}
          </div>
          <p className="muted small admin-visits__summary" data-testid="admin-visits-summary">
            مجموع {visitSum.toLocaleString('fa-IR')} بازدید · بیشترین {visitMax.toLocaleString('fa-IR')} · {visitSeries.length.toLocaleString('fa-IR')} بازه
          </p>
        </section>
      )}

      {canViewRewardUsers && <AdminRewardUsers canManage={canManageRewardUsers} />}

      <div className="admin-tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`admin-tab ${tab === t.key ? 'admin-tab--active' : ''}`}
            onClick={() => switchTab(t.key)}
            data-testid={`tab-${t.key}`}
          >
            <span aria-hidden>{t.icon}</span> {t.label}
          </button>
        ))}
        {STATUS_OPTIONS[tab].length > 0 && <select
          className="admin-status-select"
          aria-label="فیلتر وضعیت"
          value={status[tab]}
          onChange={(e) => switchStatus(e.target.value)}
          data-testid="status-filter"
        >
          {STATUS_OPTIONS[tab].map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s] ?? s}
            </option>
          ))}
        </select>}
      </div>

      {tab === 'businesses' && (
        <section className="admin-create" data-testid="admin-create-business">
          <Link href="/admin/business/new" className="btn btn-primary" data-testid="admin-create-toggle">
            ＋ ثبت دستی کسب‌وکار
          </Link>
          <p className="muted small">
            کسب‌وکاری که صاحبَش ثبت‌نام نکرده یا می‌خواهی خودت مستقیم منتشرش کنی — در یک صفحهٔ جدا: عکس، موقعیت روی نقشهٔ همان شهر، و اشتراک طلایی/نقره‌ای با مدت دلخواه.
          </p>
        </section>
      )}

      {error && (
        <div className="banner banner--error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="banner banner--ok" role="status">
          {notice}
        </div>
      )}

      {loading && (
        <p className="loading muted" aria-busy>
          در حال بارگذاری…
        </p>
      )}

      {!loading && queue.length === 0 && (
        <p className="empty-state" data-testid="empty-queue">
          در این فهرست موردی نیست ✅
        </p>
      )}

      {!loading && queue.length > 0 && (
        <ul className="admin-list" data-testid="admin-list">
          {queue.map((row) => (
            <li key={row.id} className="admin-row" data-testid={`row-${row.id}`}>
              <div className="admin-row__body">
                {'title' in row && (
                  <>
                    <strong>
                      {row.category.icon} {row.title}
                    </strong>
                    <span className="muted small">
                      {row.city.name} · {row.owner.phone} · {formatDate(row.createdAt)}
                      {'imageCount' in row && row.imageCount > 0 && ` · ${row.imageCount.toLocaleString('fa-IR')} عکس`}
                    </span>
                  </>
                )}
                {'slug' in row && (
                  <>
                    <strong>
                      {row.category.icon} {row.name}
                    </strong>
                    <span className="muted small">
                      {row.city.name} · {row.owner.phone} · {formatDate(row.createdAt)}
                      {row.address && ` · 📍 ${row.address}`}
                      {row.latitude !== null && row.longitude !== null && ' · 📌 مختصات ثبت شده'}
                    </span>
                    <span className="admin-row__chips">
                      {row.subscriptionTier !== 'FREE' && (
                        <span className="chip chip--warn" data-testid={`tier-chip-${row.id}`}>
                          👑 اشتراک {TIER_LABEL[row.subscriptionTier] ?? row.subscriptionTier}
                        </span>
                      )}
                      {row.payment ? (
                        <span
                          className={`chip ${
                            row.payment.status === 'SUCCESS'
                              ? 'chip--ok'
                              : row.payment.status === 'FAILED' || row.payment.status === 'CANCELED'
                                ? 'chip--err'
                                : 'chip--warn'
                          }`}
                          data-testid={`payment-chip-${row.id}`}
                        >
                          💳 پرداخت بازار: {PAYMENT_STATUS_LABEL[row.payment.status] ?? row.payment.status}
                          {' · '}
                          {row.payment.plan.label} · {formatToman(row.payment.amount)}
                          {row.payment.paidAt ? ` · ${formatDate(row.payment.paidAt)}` : ''}
                        </span>
                      ) : (
                        <span className="chip chip--muted" data-testid={`payment-chip-${row.id}`}>
                          بدون پرداخت بازار
                        </span>
                      )}
                      {row.subscriptionStatus === 'ACTIVE' && row.subscriptionExpiresAt && (
                        new Date(row.subscriptionExpiresAt) > new Date() ? (
                          <span className="chip chip--ok" data-testid={`subscription-chip-${row.id}`}>
                            اشتراک فعال تا {formatDate(row.subscriptionExpiresAt)}
                          </span>
                        ) : (
                          <span className="chip chip--err" data-testid={`subscription-chip-${row.id}`}>
                            اشتراک منقضی شده
                          </span>
                        )
                      )}
                    </span>
                  </>
                )}
                {'phone' in row && 'description' in row && (
                  <>
                    <strong>{row.category.icon} {row.name}</strong>
                    <span className="muted small">
                      {row.city.name} · {row.phone} · {formatDate(row.createdAt)}
                      {row.description && ` · ${row.description}`}
                    </span>
                  </>
                )}
                {'plan' in row && (
                  <>
                    <strong>
                      👑 اشتراک {row.plan.label} — {row.business ? row.business.name : 'شخصی'}
                    </strong>
                    <span className="muted small">
                      {(row.business?.city.name ?? 'کاربر شخصی') +
                        ' · ' +
                        row.payer.phone +
                        ' · ' +
                        formatDate(row.createdAt)}
                    </span>
                    {row.manualPayment?.provider === 'MANUAL' && (
                      <span className="muted small">
                        · پرداخت دستی · {formatToman(row.manualPayment.amount)}{' '}
                        {row.manualPayment.invoiceUrl && (
                          <a href={row.manualPayment.invoiceUrl} target="_blank" rel="noreferrer">مشاهده فاکتور</a>
                        )}
                      </span>
                    )}
                  </>
                )}
              </div>
              <div className="admin-row__actions">
                {'title' in row && row.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost admin-action admin-action--ok"
                      disabled={busyId === row.id}
                      onClick={() => run(() => approveAdminAd(row.id), 'آگهی تأیید شد', row.id)}
                      data-testid={`approve-${row.id}`}
                    >
                      تأیید
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost admin-action admin-action--err"
                      disabled={busyId === row.id}
                      onClick={async () => {
                        const reason = await askReason();
                        if (reason && reason.trim().length >= 3) {
                          await run(() => rejectAdminAd(row.id, reason), 'آگهی رد شد', row.id);
                        }
                      }}
                      data-testid={`reject-${row.id}`}
                    >
                      رد
                    </button>
                  </>
                )}
                {'title' in row && row.status !== 'DELETED' && (
                  <button
                    type="button"
                    className="btn btn-ghost admin-action admin-action--err"
                    disabled={busyId === row.id}
                    onClick={async () => {
                      if (!window.confirm(`آگهی «${row.title}» حذف شود؟ از دیوار و فهرست آگهی‌ها برداشته می‌شود و عکس‌هایش پاک خواهند شد.`)) return;
                      await run(() => deleteAdminAd(row.id), 'آگهی حذف شد و از فهرست عمومی برداشته شد', row.id);
                    }}
                    data-testid={`delete-ad-${row.id}`}
                  >
                    🗑 حذف آگهی
                  </button>
                )}
                {'slug' in row && row.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost admin-action admin-action--ok"
                      disabled={busyId === row.id}
                      onClick={() =>
                        run(
                          () => approveAdminBusiness(row.id),
                          row.payment?.status === 'SUCCESS'
                            ? 'کسب‌وکار تأیید شد و با اشتراک پرداخت‌شده در نقشه و ویترین فعال شد'
                            : 'کسب‌وکار تأیید شد',
                          row.id,
                        )
                      }
                      data-testid={`approve-${row.id}`}
                    >
                      {row.payment?.status === 'SUCCESS' ? 'تأیید و فعال‌سازی' : 'تأیید'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost admin-action admin-action--err"
                      disabled={busyId === row.id}
                      onClick={async () => {
                        const reason = await askReason();
                        if (reason && reason.trim().length >= 3) {
                          await run(() => rejectAdminBusiness(row.id, reason), 'کسب‌وکار رد شد', row.id);
                        }
                      }}
                      data-testid={`reject-${row.id}`}
                    >
                      رد
                    </button>
                  </>
                )}
                {/* تعلیق + حذف برای همهٔ وضعیت‌ها — تعلیق برگشت‌پذیر، حذف با تأیید دوم */}
                {'slug' in row && row.status !== 'CLOSED' && row.status !== 'DELETED' && (
                  <button
                    type="button"
                    className="btn btn-ghost admin-action admin-action--err"
                    disabled={busyId === row.id}
                    onClick={async () => {
                      const reason = await window.prompt('علت تعلیق چیست؟ (حداقل ۳ حرف)');
                      if (reason && reason.trim().length >= 3) {
                        await run(
                          () => suspendAdminBusiness(row.id, reason),
                          'کسب‌وکار معلق شد و از همهٔ صفحات خارج شد',
                          row.id,
                        );
                      }
                    }}
                    data-testid={`suspend-${row.id}`}
                  >
                    تعلیق
                  </button>
                )}
                {'slug' in row && row.status === 'CLOSED' && (
                  <button
                    type="button"
                    className="btn btn-ghost admin-action admin-action--ok"
                    disabled={busyId === row.id}
                    onClick={() =>
                      run(() => approveAdminBusiness(row.id), 'تعلیق برداشته شد — کسب‌وکار دوباره نمایان است', row.id)
                    }
                    data-testid={`restore-${row.id}`}
                  >
                    برداشتن تعلیق
                  </button>
                )}
                {'slug' in row && row.status !== 'DELETED' && (
                  <button
                    type="button"
                    className="btn btn-ghost admin-action admin-action--err"
                    disabled={busyId === row.id}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          'کسب‌وکار برای همه پاک شود؟ عکس‌ها هم از دیسک حذف می‌شوند و قابل بازگشت نیست.',
                        )
                      )
                        return;
                      await run(
                        () => deleteAdminBusiness(row.id),
                        'کسب‌وکار حذف شد و عکس‌هایش آزاد شد',
                        row.id,
                      );
                    }}
                    data-testid={`delete-${row.id}`}
                  >
                    🗑 حذف
                  </button>
                )}
                {'phone' in row && 'description' in row && canDeleteServiceListings && (
                  <button
                    type="button"
                    className="btn btn-ghost admin-action admin-action--err"
                    disabled={busyId === row.id}
                    onClick={async () => {
                      if (!window.confirm(`«${row.name}» از دفتر خدمات ${row.city.name} و آگهی‌های دیواری آن حذف شود؟`)) return;
                      await run(() => deleteAdminServiceListing(row.id), 'شغل و آگهی‌های دیواری آن حذف شد', row.id);
                    }}
                    data-testid={`delete-service-${row.id}`}
                    aria-label={`حذف خدمت «${row.name}»`}
                    title="حذف خدمت"
                  >
                    <span aria-hidden="true">🗑️</span>
                  </button>
                )}
                {'plan' in row && row.status === 'PENDING_REVIEW' && (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost admin-action admin-action--ok"
                      disabled={busyId === row.id}
                      onClick={() => run(() => approveAdminSubscription(row.id), 'اشتراک فعال شد', row.id)}
                      data-testid={`approve-${row.id}`}
                    >
                      فعال‌سازی
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost admin-action admin-action--err"
                      disabled={busyId === row.id}
                      onClick={async () => {
                        const reason = await askReason();
                        if (reason && reason.trim().length >= 3) {
                          await run(() => rejectAdminSubscription(row.id, reason), 'اشتراک رد شد', row.id);
                        }
                      }}
                      data-testid={`reject-${row.id}`}
                    >
                      رد
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost admin-action admin-action--err"
                      disabled={busyId === row.id}
                      onClick={async () => {
                        if (!window.confirm('این درخواست اشتراک و رسید پرداخت دستی لغو شود؟ سابقهٔ آن حفظ می‌شود.')) return;
                        await run(() => deleteAdminSubscription(row.id), 'درخواست اشتراک لغو شد', row.id);
                      }}
                      data-testid={`delete-subscription-${row.id}`}
                    >
                      🗑 حذف
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
