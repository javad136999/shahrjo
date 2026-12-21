import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminStoreOrders } from './admin-store-orders';

const mockReplace = jest.fn();
const mockGet = jest.fn();
const mockPatch = jest.fn();
const mockProfile = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error {},
  api: { get: (...args: unknown[]) => mockGet(...args), patch: (...args: unknown[]) => mockPatch(...args) },
  getProfile: () => mockProfile(),
  getTokens: () => ({ accessToken: 'access', refreshToken: 'refresh' }),
}));

const order = { id: 7, invoiceNumber: 'INV-7', status: 'PAID', fulfillmentStatus: 'PENDING', customer: { name: 'مریم', phone: '09120000000' }, deliveryAddress: { city: 'تهران', address: 'خیابان نمونه', postalCode: '12345' }, items: [{ productName: 'کفش', quantity: 2, size: '۳۸', color: 'مشکی' }], amount: 2500000, createdAt: '2026-01-01T12:00:00.000Z' };

describe('AdminStoreOrders', () => {
  beforeEach(() => { jest.clearAllMocks(); mockProfile.mockResolvedValue({ roles: ['STORE_ADMIN'] }); mockGet.mockResolvedValue([order]); mockPatch.mockResolvedValue({ fulfillmentStatus: 'SHIPPED', trackingCode: 'TRK-1' }); });
  it('loads useful order details and posts tracking info to shipment endpoint', async () => {
    render(<AdminStoreOrders />);
    expect(await screen.findByText('INV-7')).toBeInTheDocument();
    expect(screen.getByText('مریم')).toBeInTheDocument();
    expect(screen.getByText(/خیابان نمونه/)).toBeInTheDocument();
    expect(screen.getByText(/کفش/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('کد رهگیری'), { target: { value: 'TRK-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'ثبت ارسال' }));
    await waitFor(() => expect(mockPatch).toHaveBeenCalledWith('/store/admin/orders/7/shipment', { fulfillmentStatus: 'SHIPPED', trackingCode: 'TRK-1' }));
    expect(await screen.findByText('ارسال‌شده')).toBeInTheDocument();
    expect(screen.getByText('TRK-1')).toBeInTheDocument();
  });
  it('shows an empty state and protects API failures', async () => {
    mockGet.mockResolvedValueOnce([]);
    const { unmount } = render(<AdminStoreOrders />);
    expect(await screen.findByText('سفارشی برای نمایش وجود ندارد.')).toBeInTheDocument();
    unmount();
    mockGet.mockRejectedValueOnce(new Error('offline'));
    render(<AdminStoreOrders />);
    expect(await screen.findByRole('alert')).toHaveTextContent('دریافت سفارش‌ها ناموفق بود');
  });
});
