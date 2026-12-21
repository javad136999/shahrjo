import { BadRequestException } from '@nestjs/common';
import { isSepalSuccess, isValidIranianMobile, paymentCallbackIdentityMatches, safeRial, StoreService, validateSepalAmount, verifiedAmountMatches } from './store.service';
describe('store payment input validation',()=>{
 it('requires at least 100000 Rial for Sepal',()=>{expect(()=>validateSepalAmount(100_000n)).not.toThrow(); expect(()=>validateSepalAmount(99_999n)).toThrow(BadRequestException);});
 it('requires callback payment and invoice identities to match the pending attempt',()=>{const attempt={paymentNumber:'p-1',invoiceNumber:'i-1',orderInvoice:'i-1'}; expect(paymentCallbackIdentityMatches(attempt,{paymentNumber:'p-1',invoiceNumber:'i-1'})).toBe(true); expect(paymentCallbackIdentityMatches(attempt,{paymentNumber:'other',invoiceNumber:'i-1'})).toBe(false); expect(paymentCallbackIdentityMatches(attempt,{paymentNumber:'p-1',invoiceNumber:'wrong'})).toBe(false);});
 it('accepts only exact verified Rial amounts',()=>{expect(verifiedAmountMatches(120000n,120000)).toBe(true); expect(verifiedAmountMatches(120000n,119999)).toBe(false);});
 it('accepts Sepal status 1 and true only, not string true or truthy alternatives',()=>{expect(isSepalSuccess(1)).toBe(true); expect(isSepalSuccess('1')).toBe(true); expect(isSepalSuccess(true)).toBe(true); for(const v of ['true',0,'0',false,'yes']) expect(isSepalSuccess(v)).toBe(false);});
 it('serializes Rial only when safely representable as a JSON number',()=>{expect(safeRial(9007199254740991n)).toBe(Number.MAX_SAFE_INTEGER); expect(()=>safeRial(9007199254740992n)).toThrow(BadRequestException);});
	 it('accepts Iranian mobile formats and Persian digits only',()=>{expect(isValidIranianMobile('09123456789')).toBe(true); expect(isValidIranianMobile('+989123456789')).toBe(true); expect(isValidIranianMobile('۰۹۱۲۳۴۵۶۷۸۹')).toBe(true); expect(isValidIranianMobile('123')).toBe(false);});
});

describe('store shipment updates', () => {
 const paidOrder = { id: 7, status: 'PAID', fulfillmentStatus: 'PENDING', shippedAt: null, amount: 125000n };
 const makeService = (order: any = paidOrder) => {
  const prisma = { storeOrder: {
   findUnique: jest.fn().mockResolvedValueOnce(order).mockImplementation(async () => ({ ...order, fulfillmentStatus: 'SHIPPED', trackingCode: 'TRACK-1', shippedAt: order.shippedAt ?? new Date('2026-01-01T00:00:00Z'), amount: 125000n, items: [{ id: 2, unitPrice: 125000n }] })),
   updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  } } as any;
  return { service: new StoreService(prisma, {} as any), prisma };
 };
 it('ships a paid order with tracking and safely serializes Rial values', async () => {
  const { service, prisma } = makeService();
  const result = await service.adminUpdateShipment(7, { fulfillmentStatus: 'SHIPPED', trackingCode: ' TRACK-1 ' });
  expect(prisma.storeOrder.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 7, status: 'PAID', fulfillmentStatus: 'PENDING' }), data: expect.objectContaining({ fulfillmentStatus: 'SHIPPED', trackingCode: 'TRACK-1', shippedAt: expect.any(Date) }) }));
  expect(result.amount).toBe(125000); expect(result.items[0].unitPrice).toBe(125000);
 });
 it('refuses shipment updates for unpaid orders', async () => {
  const { service, prisma } = makeService({ ...paidOrder, status: 'PENDING_PAYMENT' });
  await expect(service.adminUpdateShipment(7, { fulfillmentStatus: 'SHIPPED', trackingCode: 'TRACK-1' })).rejects.toThrow(BadRequestException);
  expect(prisma.storeOrder.updateMany).not.toHaveBeenCalled();
 });
 it('requires a nonblank tracking code for shipment', async () => {
  const { service, prisma } = makeService();
  await expect(service.adminUpdateShipment(7, { fulfillmentStatus: 'SHIPPED', trackingCode: '  ' })).rejects.toThrow(BadRequestException);
  expect(prisma.storeOrder.findUnique).not.toHaveBeenCalled();
 });
 it('allows delivery only after shipping and forbids downgrading delivered orders', async () => {
  const shipped = { ...paidOrder, fulfillmentStatus: 'SHIPPED', shippedAt: new Date('2026-01-01T00:00:00Z') };
  const { service, prisma } = makeService(shipped);
  await service.adminUpdateShipment(7, { fulfillmentStatus: 'DELIVERED' });
  expect(prisma.storeOrder.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: { fulfillmentStatus: 'DELIVERED' } }));
  const deliveredService = makeService({ ...paidOrder, fulfillmentStatus: 'DELIVERED' });
  await expect(deliveredService.service.adminUpdateShipment(7, { fulfillmentStatus: 'SHIPPED', trackingCode: 'TRACK-1' })).rejects.toThrow(BadRequestException);
  expect(deliveredService.prisma.storeOrder.updateMany).not.toHaveBeenCalled();
 });
});
