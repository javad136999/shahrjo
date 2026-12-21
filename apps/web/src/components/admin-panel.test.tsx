import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace, push: jest.fn(), refresh: jest.fn() };

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
}));

const mockGetTokens = jest.fn();
const mockGetProfile = jest.fn();
const mockGetAdminOverview = jest.fn();
const mockGetAdminVisits = jest.fn();
const mockGetAdminAds = jest.fn();
const mockGetAdminBusinesses = jest.fn();
const mockGetAdminServiceListings = jest.fn();
const mockGetAdminSubscriptions = jest.fn();
const mockGetAdminRewardUsers = jest.fn();
const mockGiveAdminReward = jest.fn();
const mockApproveAdminAd = jest.fn();
const mockRejectAdminAd = jest.fn();
const mockDeleteAdminAd = jest.fn();
const mockApproveAdminBusiness = jest.fn();
const mockRejectAdminBusiness = jest.fn();
const mockApproveAdminSubscription = jest.fn();
const mockRejectAdminSubscription = jest.fn();
const mockDeleteAdminSubscription = jest.fn();
const mockSuspendAdminBusiness = jest.fn();
const mockDeleteAdminBusiness = jest.fn();
const mockDeleteAdminServiceListing = jest.fn();
const mockAdminCreateBusiness = jest.fn();
const mockGetBusinessCategories = jest.fn();
const mockApiGet = jest.fn();

jest.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  getTokens: () => mockGetTokens(),
  getProfile: () => mockGetProfile(),
  getAdminOverview: () => mockGetAdminOverview(),
  getAdminVisits: () => mockGetAdminVisits(),
  getAdminAds: (status: string) => mockGetAdminAds(status),
  getAdminBusinesses: (status: string) => mockGetAdminBusinesses(status),
  getAdminServiceListings: () => mockGetAdminServiceListings(),
  getAdminSubscriptions: (status: string) => mockGetAdminSubscriptions(status),
  getAdminRewardUsers: () => mockGetAdminRewardUsers(),
  giveAdminReward: (id: number) => mockGiveAdminReward(id),
  approveAdminAd: (id: number) => mockApproveAdminAd(id),
  rejectAdminAd: (id: number, reason: string) => mockRejectAdminAd(id, reason),
  deleteAdminAd: (id: number) => mockDeleteAdminAd(id),
  approveAdminBusiness: (id: number, body: unknown) => mockApproveAdminBusiness(id, body),
  rejectAdminBusiness: (id: number, reason: string) => mockRejectAdminBusiness(id, reason),
  approveAdminSubscription: (id: number) => mockApproveAdminSubscription(id),
  rejectAdminSubscription: (id: number, reason: string) => mockRejectAdminSubscription(id, reason),
  deleteAdminSubscription: (id: number) => mockDeleteAdminSubscription(id),
  suspendAdminBusiness: (id: number, reason: string) => mockSuspendAdminBusiness(id, reason),
  deleteAdminBusiness: (id: number) => mockDeleteAdminBusiness(id),
  deleteAdminServiceListing: (id: number) => mockDeleteAdminServiceListing(id),
  adminCreateBusiness: (body: unknown) => mockAdminCreateBusiness(body),
  getBusinessCategories: () => mockGetBusinessCategories(),
  api: { get: (path: string) => mockApiGet(path) },
}));

import { AdminPanel } from '@/components/admin-panel';
import { ApiError } from '@/lib/api';

const adminProfile = {
  id: 1,
  phone: '09174057031',
  fullName: null,
  avatarUrl: null,
  cityId: null,
  hasSelectedCity: false,
  status: 'ACTIVE',
  roles: ['SUPER_ADMIN'],
  createdAt: '2026-10-01T10:00:00.000Z',
};

const pendingAd = {
  id: 7,
  title: 'آگهی در انتظار',
  status: 'PENDING',
  rejectedReason: null,
  createdAt: '2026-10-02T10:00:00.000Z',
  viewCount: 0,
  city: { id: 1, name: 'شهر نمونه' },
  owner: { id: 5, phone: '09123456789', fullName: null },
  category: { name: 'املاک', icon: '🏠' },
  coverUrl: null,
  imageCount: 2,
};

const pendingSub = {
  id: 44,
  tier: 'GOLD',
  status: 'PENDING_REVIEW',
  createdAt: '2026-10-03T10:00:00.000Z',
  plan: { code: 'GOLD_1M', label: '۱ ماهه', tier: 'GOLD', durationDays: 30 },
  business: { id: 3, name: 'کسب‌وکار نمونه', city: { id: 1, name: 'شهر نمونه' } },
  payer: { id: 9, phone: '09120000000', fullName: null },
};

const approvedBusiness = {
  id: 21,
  name: 'کافهٔ نمونه',
  slug: 'sample-cafe',
  status: 'APPROVED',
  phone: '09170000000',
  address: 'خیابان اصلی',
  latitude: null,
  longitude: null,
  subscriptionTier: 'GOLD',
  subscriptionStatus: 'ACTIVE',
  subscriptionExpiresAt: null,
  createdAt: '2026-10-01T08:00:00.000Z',
  city: { id: 1, name: 'شهر نمونه' },
  owner: { id: 5, phone: '09123456789', fullName: null },
  category: { name: 'رستوران', icon: '🍽' },
  payment: null,
};

const serviceListing = {
  id: 68,
  name: 'خدمات نمونه',
  phone: '09172697619',
  description: 'توضیحات خدمات نمونه',
  createdAt: '2026-11-08T15:00:00.000Z',
  city: { id: 1, name: 'شهر نمونه' },
  owner: { id: 5, phone: '09123456789', fullName: null },
  category: { name: 'نظافت منزل و محل کار', icon: '🧼' },
};

const overview = {
  pendingAds: 1,
  pendingBusinesses: 0,
  pendingSubscriptions: 1,
  approvedAds: 3,
  approvedBusinesses: 3,
  activeSubscriptions: 0,
  verifiedUsers: 42,
};

const visitStats = {
  daily: { total: 12, series: [ { key: '2026-10-06', visits: 8 }, { key: '2026-10-07', visits: 12 } ] },
  monthly: { total: 140, series: [ { key: '2026-09', visits: 128 }, { key: '2026-10', visits: 140 } ] },
  yearly: { total: 900, series: [ { key: '2025', visits: 400 }, { key: '2026', visits: 900 } ] },
};

const rewardUser = {
  id: 5,
  phone: '09123456789',
  fullName: 'کاربر نمونه',
  createdAt: '2026-11-01T10:00:00.000Z',
  rewardGiven: false,
  rewardGivenAt: null,
  city: { id: 1, name: 'شهر نمونه' },
};

describe('AdminPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    mockGetTokens.mockReturnValue({ accessToken: 'a', refreshToken: 'r' });
    mockGetProfile.mockResolvedValue(adminProfile);
    mockGetAdminOverview.mockResolvedValue(overview);
    mockGetAdminVisits.mockResolvedValue(visitStats);
    mockGetAdminAds.mockResolvedValue([pendingAd]);
    mockGetAdminBusinesses.mockResolvedValue([]);
    mockGetAdminSubscriptions.mockResolvedValue([pendingSub]);
    mockGetAdminServiceListings.mockResolvedValue([]);
    mockGetAdminRewardUsers.mockResolvedValue([]);
    mockGiveAdminReward.mockResolvedValue({ id: 1, rewardGiven: true, rewardGivenAt: '2026-11-04T00:00:00.000Z' });
    mockApproveAdminAd.mockResolvedValue({ id: 7, status: 'APPROVED' });
    mockRejectAdminAd.mockResolvedValue({ id: 7, status: 'REJECTED' });
    mockDeleteAdminAd.mockResolvedValue({ id: 7, status: 'DELETED', removedFiles: 2 });
    mockApproveAdminSubscription.mockResolvedValue({ id: 44, status: 'ACTIVE' });
    mockRejectAdminSubscription.mockResolvedValue({ id: 44, status: 'REJECTED' });
    mockSuspendAdminBusiness.mockResolvedValue({ id: 21, status: 'CLOSED' });
    mockDeleteAdminBusiness.mockResolvedValue({ id: 21, status: 'DELETED', removedFiles: 2 });
    mockDeleteAdminServiceListing.mockResolvedValue({ id: 68, isActive: false });
    mockGetBusinessCategories.mockResolvedValue([{ id: 3, name: 'کافه', slug: 'cafe', icon: '☕' }]);
    mockApiGet.mockResolvedValue([{ id: 1, name: 'شهر نمونه', slug: 'sample-city' }]);
    mockAdminCreateBusiness.mockResolvedValue({ id: 50, name: 'نانوایی مرکزی', status: 'APPROVED' });
  });

  it('redirects to login when there is no session', () => {
    mockGetTokens.mockReturnValue(null);
    render(<AdminPanel />);
    expect(mockReplace).toHaveBeenCalledWith('/login?next=/admin');
    expect(mockGetAdminAds).not.toHaveBeenCalled();
  });

  it('locks out non-operators', async () => {
    mockGetProfile.mockResolvedValue({ ...adminProfile, roles: ['USER'] });
    render(<AdminPanel />);

    expect(await screen.findByText('دسترسی ندارید')).toBeInTheDocument();
    expect(mockGetAdminAds).not.toHaveBeenCalled();
    expect(mockGetAdminOverview).not.toHaveBeenCalled();
  });

  it('shows queue counters and the pending ad queue for operators', async () => {
    render(<AdminPanel />);

    expect(await screen.findByTestId('admin-panel')).toBeInTheDocument();
    expect(screen.getByTestId('admin-stats')).toHaveTextContent('آگهی در انتظار');
    expect(screen.getByTestId('admin-stats')).toHaveTextContent('کاربر واقعی با ورود موبایلی');
    expect(screen.getByTestId('admin-verified-users')).toHaveClass('admin-stats__verified-users');
    expect(screen.getByTestId('admin-stats')).toHaveTextContent('۴۲');
    expect(screen.getByTestId('row-7')).toHaveTextContent('آگهی در انتظار');
    expect(screen.getByTestId('row-7')).toHaveTextContent('شهر نمونه');
    expect(mockGetAdminAds).toHaveBeenCalledWith('PENDING');
  });

  it('keeps the phone list collapsed until opened and records reward delivery', async () => {
    mockGetAdminRewardUsers.mockResolvedValue([rewardUser]);
    render(<AdminPanel />);

    const phonePanel = await screen.findByTestId('admin-reward-users');
    await screen.findByText(/۱ کاربر/);
    expect(phonePanel).toHaveTextContent('۱ کاربر');
    expect(phonePanel).not.toHaveAttribute('open');
    fireEvent.click(screen.getByTestId('admin-reward-users-toggle'));
    expect(phonePanel).toHaveAttribute('open');

    const checkbox = await screen.findByRole('checkbox', { name: 'ثبت تحویل جایزه برای 09123456789' });

    fireEvent.click(checkbox);

    await waitFor(() => expect(mockGiveAdminReward).toHaveBeenCalledWith(5));
    expect(await screen.findByRole('checkbox', { name: 'جایزه تحویل‌شده برای 09123456789' })).toBeChecked();
  });

  it('matches phone numbers typed with Persian digits', async () => {
    mockGetAdminRewardUsers.mockResolvedValue([
      rewardUser,
      { ...rewardUser, id: 6, phone: '09128888888', fullName: 'کاربر دیگر' },
    ]);
    render(<AdminPanel />);
    await screen.findByTestId('admin-reward-users');
    fireEvent.click(screen.getByTestId('admin-reward-users-toggle'));

    fireEvent.change(await screen.findByTestId('admin-reward-users-search'), { target: { value: '۰۹۱۲۳۴' } });

    expect(await screen.findByRole('checkbox', { name: 'ثبت تحویل جایزه برای 09123456789' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'ثبت تحویل جایزه برای 09128888888' })).not.toBeInTheDocument();
  });

  it('limits the phone list to 25 rows and pages through the remaining users', async () => {
    mockGetAdminRewardUsers.mockResolvedValue(Array.from({ length: 30 }, (_, index) => ({
      ...rewardUser,
      id: index + 1,
      phone: `0912000${String(index).padStart(4, '0')}`,
    })));
    render(<AdminPanel />);
    await screen.findByTestId('admin-reward-users');
    fireEvent.click(screen.getByTestId('admin-reward-users-toggle'));

    const next = await screen.findByTestId('admin-reward-users-next');
    expect(screen.getByTestId('admin-reward-users-range')).toHaveTextContent('۱ تا ۲۵ از ۳۰');
    expect(screen.getAllByRole('checkbox')).toHaveLength(25);

    fireEvent.click(next);

    expect(screen.getByTestId('admin-reward-users-range')).toHaveTextContent('۲۶ تا ۳۰ از ۳۰');
    expect(screen.getAllByRole('checkbox')).toHaveLength(5);
  });

  it('approves an ad and refreshes the queue + counters', async () => {
    render(<AdminPanel />);
    await screen.findByTestId('approve-7');

    fireEvent.click(screen.getByTestId('approve-7'));

    await waitFor(() => expect(mockApproveAdminAd).toHaveBeenCalledWith(7));
    expect(await screen.findByRole('status')).toHaveTextContent('آگهی تأیید شد');
    // counters reloaded after the decision (initial load + post-action refresh)
    expect(mockGetAdminOverview.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(mockGetAdminAds).toHaveBeenLastCalledWith('PENDING');
  });

  it('rejects an ad only with a valid reason', async () => {
    const promptSpy = jest.spyOn(window, 'prompt').mockReturnValue('محتوای نامناسب');
    render(<AdminPanel />);
    await screen.findByTestId('reject-7');

    fireEvent.click(screen.getByTestId('reject-7'));

    await waitFor(() => expect(mockRejectAdminAd).toHaveBeenCalledWith(7, 'محتوای نامناسب'));
    expect(promptSpy).toHaveBeenCalled();
  });

  it('requires confirmation before a manager deletes a user ad', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    render(<AdminPanel />);
    fireEvent.click(await screen.findByTestId('delete-ad-7'));

    await waitFor(() => expect(mockDeleteAdminAd).toHaveBeenCalledWith(7));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('آگهی «آگهی در انتظار» حذف شود؟'));
    expect(await screen.findByRole('status')).toHaveTextContent('آگهی حذف شد');
  });

  it('does not delete an ad when the manager cancels confirmation', async () => {
    jest.spyOn(window, 'confirm').mockReturnValue(false);
    render(<AdminPanel />);
    fireEvent.click(await screen.findByTestId('delete-ad-7'));

    expect(mockDeleteAdminAd).not.toHaveBeenCalled();
  });

  it('does nothing when the operator cancels the rejection reason', async () => {
    jest.spyOn(window, 'prompt').mockReturnValue(null);
    render(<AdminPanel />);
    await screen.findByTestId('reject-7');

    fireEvent.click(screen.getByTestId('reject-7'));
    await waitFor(() => expect(screen.getByTestId('reject-7')).toBeEnabled());

    expect(mockRejectAdminAd).not.toHaveBeenCalled();
  });

  it('switches to the subscriptions tab and activates a paid plan', async () => {
    render(<AdminPanel />);
    await screen.findByTestId('tab-subscriptions');

    fireEvent.click(screen.getByTestId('tab-subscriptions'));
    expect(await screen.findByTestId('row-44')).toHaveTextContent('اشتراک ۱ ماهه');
    expect(mockGetAdminSubscriptions).toHaveBeenCalledWith('PENDING_REVIEW');

    fireEvent.click(screen.getByTestId('approve-44'));
    await waitFor(() => expect(mockApproveAdminSubscription).toHaveBeenCalledWith(44));
    expect(await screen.findByRole('status')).toHaveTextContent('اشتراک فعال شد');
  });

  it('lets a manager remove a pending subscription after confirmation', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    render(<AdminPanel />);
    fireEvent.click(await screen.findByTestId('tab-subscriptions'));
    expect(await screen.findByTestId('delete-subscription-44')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('delete-subscription-44'));
    await waitFor(() => expect(mockDeleteAdminSubscription).toHaveBeenCalledWith(44));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('درخواست اشتراک'));
    expect(await screen.findByRole('status')).toHaveTextContent('درخواست اشتراک لغو شد');
    confirmSpy.mockRestore();
  });

  it('sends the manual signup to its own dedicated page (ثبت دستی)', async () => {
    render(<AdminPanel />);
    await screen.findByTestId('tab-businesses');
    fireEvent.click(screen.getByTestId('tab-businesses'));

    // the panel only links; the whole flow (photo, map pin, tier/months)
    // lives on the separate /admin/business/new screen
    const link = await screen.findByTestId('admin-create-toggle');
    expect(link).toHaveAttribute('href', '/admin/business/new');
    expect(link).toHaveTextContent('ثبت دستی کسب‌وکار');
    expect(mockAdminCreateBusiness).not.toHaveBeenCalled();
  });

  it('shows the empty state when a queue has no rows', async () => {
    mockGetAdminBusinesses.mockResolvedValue([]);
    render(<AdminPanel />);
    await screen.findByTestId('tab-businesses');

    fireEvent.click(screen.getByTestId('tab-businesses'));
    expect(await screen.findByTestId('empty-queue')).toHaveTextContent('در این فهرست موردی نیست');
  });

  it('shows the successful Bazaar payment on a paid registration so the operator can approve it', async () => {
    mockGetAdminBusinesses.mockResolvedValue([
      {
        ...approvedBusiness,
        id: 31,
        name: 'کافهٔ پرداخت‌شده',
        status: 'PENDING',
        subscriptionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        payment: {
          id: 9,
          provider: 'BAZAAR',
          status: 'SUCCESS',
          amount: 1_990_000,
          paidAt: '2026-11-11T01:00:00.000Z',
          createdAt: '2026-11-11T01:00:00.000Z',
          plan: { code: 'GOLD_1M', label: '۱ ماهه', tier: 'GOLD', durationDays: 30 },
        },
      },
    ]);

    render(<AdminPanel />);
    await screen.findByTestId('tab-businesses');
    fireEvent.click(screen.getByTestId('tab-businesses'));

    const chip = await screen.findByTestId('payment-chip-31');
    expect(chip).toHaveTextContent('پرداخت بازار: موفق');
    expect(chip).toHaveTextContent('۱ ماهه');
    expect(chip).toHaveTextContent('۱۹۹٬۰۰۰ تومان');
    expect(screen.getByTestId('subscription-chip-31')).toHaveTextContent('اشتراک فعال تا');
    expect(screen.getByTestId('approve-31')).toHaveTextContent('تأیید و فعال‌سازی');
  });

  it('marks an admin-created or free business as without a Bazaar payment', async () => {
    mockGetAdminBusinesses.mockResolvedValue([approvedBusiness]);

    render(<AdminPanel />);
    await screen.findByTestId('tab-businesses');
    fireEvent.click(screen.getByTestId('tab-businesses'));

    expect(await screen.findByTestId('payment-chip-21')).toHaveTextContent('بدون پرداخت بازار');
  });

  it('lets a manager remove an active service-directory entry after confirmation', async () => {
    mockGetAdminServiceListings.mockResolvedValue([serviceListing]);
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    render(<AdminPanel />);
    fireEvent.click(await screen.findByTestId('tab-services'));
    expect(await screen.findByTestId('row-68')).toHaveTextContent('شهر نمونه');
    fireEvent.click(screen.getByTestId('delete-service-68'));
    await waitFor(() => expect(mockDeleteAdminServiceListing).toHaveBeenCalledWith(68));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('خدمات نمونه'));
    expect(await screen.findByRole('status')).toHaveTextContent('شغل و آگهی‌های دیواری آن حذف شد');
    confirmSpy.mockRestore();
  });

  it('does not show the service-delete action to non-manager moderators', async () => {
    mockGetProfile.mockResolvedValue({ ...adminProfile, roles: ['MODERATOR'] });
    mockGetAdminServiceListings.mockResolvedValue([serviceListing]);
    render(<AdminPanel />);

    fireEvent.click(await screen.findByTestId('tab-services'));
    expect(await screen.findByTestId('row-68')).toBeInTheDocument();
    expect(screen.queryByTestId('delete-service-68')).not.toBeInTheDocument();
  });

  it('shows site visits daily, monthly and yearly with a period switch', async () => {
    render(<AdminPanel />);

    const panel = await screen.findByTestId('admin-visits');
    expect(panel).toHaveTextContent('بازدید امروز');
    expect(panel).toHaveTextContent('بازدید این ماه');
    expect(panel).toHaveTextContent('بازدید امسال');
    expect(panel).toHaveTextContent('۱۲'); // today
    expect(panel).toHaveTextContent('۱۴۰'); // this month
    expect(panel).toHaveTextContent('۹۰۰'); // this year
    expect(mockGetAdminVisits).toHaveBeenCalledTimes(1);
    // daily bars by default (one per day key)
    expect(screen.getByTestId('visit-bar-2026-10-07')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('visit-period-yearly'));
    expect(screen.getByTestId('visit-period-yearly')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('visit-bar-2026')).toBeInTheDocument();
    expect(screen.getByTestId('admin-visits-summary')).toHaveTextContent('بازه');
  });

  it('suspends an approved business with a reason (takes it off every public page)', async () => {
    mockGetAdminBusinesses.mockImplementation((status: string) =>
      Promise.resolve(status === 'APPROVED' ? [approvedBusiness] : []),
    );
    jest.spyOn(window, 'prompt').mockReturnValue('تأخیر در ارسال سفارش‌ها');

    render(<AdminPanel />);
    await screen.findByTestId('tab-businesses');
    fireEvent.click(screen.getByTestId('tab-businesses'));
    fireEvent.change(screen.getByTestId('status-filter'), { target: { value: 'APPROVED' } });

    expect(await screen.findByTestId('suspend-21')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('suspend-21'));

    await waitFor(() =>
      expect(mockSuspendAdminBusiness).toHaveBeenCalledWith(21, 'تأخیر در ارسال سفارش‌ها'),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('معلق شد');
    (window.prompt as jest.Mock).mockRestore?.();
  });

  it('deletes a business only after the second confirmation', async () => {
    mockGetAdminBusinesses.mockResolvedValue([approvedBusiness]);
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);

    render(<AdminPanel />);
    await screen.findByTestId('tab-businesses');
    fireEvent.click(screen.getByTestId('tab-businesses'));

    const deleteBtn = await screen.findByTestId('delete-21');
    // first click: cancelled → nothing sent
    fireEvent.click(deleteBtn);
    expect(mockDeleteAdminBusiness).not.toHaveBeenCalled();

    fireEvent.click(deleteBtn);
    await waitFor(() => expect(mockDeleteAdminBusiness).toHaveBeenCalledWith(21));
    expect(await screen.findByRole('status')).toHaveTextContent('حذف شد');
    confirmSpy.mockRestore();
  });

  it('offers restoring a suspended business in the CLOSED queue', async () => {
    mockGetAdminBusinesses.mockImplementation((status: string) =>
      Promise.resolve(status === 'CLOSED' ? [{ ...approvedBusiness, status: 'CLOSED' }] : []),
    );
    mockApproveAdminBusiness.mockResolvedValue({ id: 21, status: 'APPROVED' });

    render(<AdminPanel />);
    await screen.findByTestId('tab-businesses');
    fireEvent.click(screen.getByTestId('tab-businesses'));
    fireEvent.change(screen.getByTestId('status-filter'), { target: { value: 'CLOSED' } });

    const restore = await screen.findByTestId('restore-21');
    fireEvent.click(restore);
    await waitFor(() => expect(mockApproveAdminBusiness).toHaveBeenCalledWith(21, undefined));
    expect(await screen.findByRole('status')).toHaveTextContent('تعلیق برداشته شد');
    // a suspended row must NOT offer suspending again
    expect(screen.queryByTestId('suspend-21')).not.toBeInTheDocument();
  });

  it('surfaces API errors from a failed action', async () => {
    mockApproveAdminAd.mockRejectedValue(new ApiError(403, 'دسترسی کافی ندارید'));
    render(<AdminPanel />);
    await screen.findByTestId('approve-7');

    fireEvent.click(screen.getByTestId('approve-7'));

    expect(await screen.findByRole('alert')).toHaveTextContent('دسترسی کافی ندارید');
    expect(screen.getByTestId('approve-7')).toBeEnabled();
  });
});
