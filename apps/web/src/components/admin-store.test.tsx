import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminStore } from './admin-store';

const mockReplace = jest.fn();
const mockGet = jest.fn();
const mockProfile = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error {},
  api: { get: (...args: unknown[]) => mockGet(...args), post: jest.fn(), patch: jest.fn() },
  getProfile: () => mockProfile(),
  getStoreFinance: jest.fn().mockResolvedValue({ summary: { paidCount: 0, paidAmount: 0, pendingCount: 0, cancelledCount: 0, failedCount: 0 }, orders: [] }),
  getTokens: () => ({ accessToken: 'access', refreshToken: 'refresh' }),
  uploadBusinessImage: jest.fn(),
}));

describe('AdminStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProfile.mockResolvedValue({ roles: ['SUPER_ADMIN'] });
    mockGet.mockResolvedValue([]);
  });
  it('loads the dedicated store catalog and offers product creation', async () => {
    render(<AdminStore />);
    expect(await screen.findByText('هنوز محصولی ثبت نشده')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('/store/admin/products');
    fireEvent.click(screen.getByRole('button', { name: /افزودن محصول/ }));
    expect(screen.getByRole('heading', { name: 'محصول جدید' })).toBeInTheDocument();
    expect(screen.getByLabelText(/نام محصول/)).toBeInTheDocument();
  });
  it('reports a catalog API error', async () => {
    mockGet.mockRejectedValue(new Error('API unavailable'));
    render(<AdminStore />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('دریافت محصولات ناموفق بود'));
  });
});
