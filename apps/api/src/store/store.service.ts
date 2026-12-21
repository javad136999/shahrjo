import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export const SEPAL_MIN_RIAL = 100_000n;
export function validateSepalAmount(amount: bigint): void { if (amount < SEPAL_MIN_RIAL) throw new BadRequestException('Sepal payment minimum is 100000 Rial'); }
export function paymentCallbackIdentityMatches(attempt: { paymentNumber: string | null; invoiceNumber: string; orderInvoice: string }, query: { paymentNumber?: string; invoiceNumber?: string }): boolean { return !!query.paymentNumber && !!query.invoiceNumber && attempt.paymentNumber === query.paymentNumber && attempt.invoiceNumber === query.invoiceNumber && attempt.orderInvoice === query.invoiceNumber; }
export function verifiedAmountMatches(expected: bigint, actual: number | string | undefined): boolean { try { return actual !== undefined && BigInt(actual) === expected; } catch { return false; } }
function normalizeIranianDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}
export function isValidIranianMobile(value: string): boolean { return /^(?:\+98|0098|0)?9\d{9}$/.test(normalizeIranianDigits(value).replace(/[\s-]/g, '')); }
export function safeRial(value: bigint): number { const n = Number(value); if (!Number.isSafeInteger(n)) throw new BadRequestException('Price is outside the supported range'); return n; }
export function isSepalSuccess(value: unknown): boolean { return value === true || value === 1 || value === '1'; }
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
type VariantInput = { id?: number; sku: string; size: string; color: string; price: number | string; stock: number; isActive?: boolean };
type ProductInput = { slug: string; name: string; brand: string; category: string; description?: string | null; images: string[]; imageUrl?: string | null; published: boolean; isActive?: boolean; price?: number | string; variants: VariantInput[] };

@Injectable()
export class StoreService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}
  private variantsSelect = { where: { isActive: true }, select: { id: true, sku: true, size: true, color: true, price: true, stock: true } } as const;
  private mapProduct<T extends { variants: Array<{ price: bigint }> }>(p: T) { return { ...p, variants: p.variants.map(v => ({ ...v, price: safeRial(v.price) })) }; }
  async catalog() {
    const rows = await this.prisma.storeProduct.findMany({ where: { isActive: true, published: true }, orderBy: { createdAt: 'desc' }, include: { variants: this.variantsSelect } });
    return rows.map(p => this.mapProduct({ ...p, price: safeRial(p.variants.reduce((lowest, v) => v.price < lowest ? v.price : lowest, p.variants[0]?.price ?? 0n)), sizes: [...new Set(p.variants.map(v => Number(v.size)).filter(Number.isFinite))] }));
  }
  async detail(slug: string) {
    const product = await this.prisma.storeProduct.findFirst({ where: { slug, isActive: true, published: true }, include: { variants: this.variantsSelect } });
    if (!product) throw new NotFoundException('Product not found');
    const price = product.variants.reduce((lowest, v) => v.price < lowest ? v.price : lowest, product.variants[0]?.price ?? 0n);
    return this.mapProduct({ ...product, price: safeRial(price), sizes: [...new Set(product.variants.map(v => Number(v.size)).filter(Number.isFinite))] });
  }
  private validateProduct(dto: ProductInput, creating: boolean) {
    if (!dto || typeof dto !== 'object') throw new BadRequestException('Invalid product payload');
    if (typeof dto.slug !== 'string' || !slugPattern.test(dto.slug) || dto.slug.length > 180) throw new BadRequestException('Slug must use lowercase letters, numbers and hyphens');
    for (const [key, max] of [['name', 240], ['brand', 120], ['category', 120]] as const) if (typeof dto[key] !== 'string' || !dto[key].trim() || dto[key].length > max) throw new BadRequestException(`Valid ${key} is required`);
    if (dto.description != null && typeof dto.description !== 'string') throw new BadRequestException('Invalid description');
    if (!Array.isArray(dto.images) || dto.images.length > 8 || dto.images.some(x => typeof x !== 'string' || !x.trim() || x.length > 1000)) throw new BadRequestException('Images must contain at most 8 valid URLs');
    if (typeof dto.published !== 'boolean' || (dto.isActive !== undefined && typeof dto.isActive !== 'boolean')) throw new BadRequestException('Invalid publication state');
    if (!Array.isArray(dto.variants) || dto.variants.length < 1 || dto.variants.length > 100) throw new BadRequestException('At least one variant is required');
    const seen = new Set<string>();
    for (const v of dto.variants) {
      if (!v || (v.id !== undefined && (!Number.isInteger(v.id) || v.id < 1)) || typeof v.sku !== 'string' || !v.sku.trim() || v.sku.length > 100 || typeof v.size !== 'string' || !v.size.trim() || v.size.length > 20 || typeof v.color !== 'string' || !v.color.trim() || v.color.length > 60) throw new BadRequestException('Each variant needs a valid SKU, size and color');
      if (seen.has(v.sku.trim())) throw new BadRequestException('Variant SKUs must be unique'); seen.add(v.sku.trim());
      let price: bigint; try { if (!/^[0-9]+$/.test(String(v.price))) throw 0; price = BigInt(v.price); } catch { throw new BadRequestException('Variant price must be a non-negative integer Rial amount'); }
      if (price > BigInt(Number.MAX_SAFE_INTEGER) || !Number.isInteger(v.stock) || v.stock < 0 || v.stock > 2_000_000_000 || (v.isActive !== undefined && typeof v.isActive !== 'boolean')) throw new BadRequestException('Invalid variant price, stock or active state');
    }
    if (creating && dto.variants.some(v => v.id !== undefined)) throw new BadRequestException('New variants must not include IDs');
    if (dto.price !== undefined && (!Number.isSafeInteger(Number(dto.price)) || Number(dto.price) < 0)) throw new BadRequestException('Invalid product price');
  }
  private productData(dto: ProductInput) { return { slug: dto.slug.trim(), name: dto.name.trim(), brand: dto.brand.trim(), category: dto.category.trim(), description: dto.description?.trim() || null, images: dto.images, imageUrl: dto.images[0] ?? dto.imageUrl ?? null, published: dto.published, isActive: dto.isActive ?? true }; }
  async adminList() {
    const products = await this.prisma.storeProduct.findMany({ orderBy: { updatedAt: 'desc' }, include: { variants: { orderBy: { id: 'asc' } } } });
    return products.map(p => this.mapProduct({ ...p, price: safeRial(p.variants.reduce((low, v) => v.price < low ? v.price : low, p.variants[0]?.price ?? 0n)), sizes: [...new Set(p.variants.map(v => Number(v.size)).filter(Number.isFinite))] }));
  }
  async adminCreate(dto: ProductInput) {
    this.validateProduct(dto, true);
    try { const p = await this.prisma.storeProduct.create({ data: { ...this.productData(dto), variants: { create: dto.variants.map(v => ({ sku: v.sku.trim(), size: v.size.trim(), color: v.color.trim(), price: BigInt(v.price), stock: v.stock, isActive: v.isActive ?? true })) } }, include: { variants: true } }); return this.mapProduct({ ...p, price: safeRial(p.variants.reduce((low, v) => v.price < low ? v.price : low, p.variants[0]?.price ?? 0n)), sizes: [...new Set(p.variants.map(v => Number(v.size)).filter(Number.isFinite))] }); }
    catch (e) { if ((e as { code?: string })?.code === 'P2002') throw new BadRequestException('Slug or SKU is already in use'); throw e; }
  }
  async adminUpdate(id: number, dto: ProductInput) {
    if (!Number.isInteger(id) || id < 1) throw new BadRequestException('Invalid product ID'); this.validateProduct(dto, false);
    try { const p = await this.prisma.$transaction(async tx => {
      const exists = await tx.storeProduct.findUnique({ where: { id }, select: { id: true } }); if (!exists) throw new NotFoundException('Product not found');
      const existing = await tx.storeVariant.findMany({ where: { productId: id }, select: { id: true } }); const ids = new Set(existing.map(v => v.id));
      if (dto.variants.some(v => v.id !== undefined && !ids.has(v.id))) throw new BadRequestException('Variant does not belong to this product');
      for (const old of existing) if (!dto.variants.some(v => v.id === old.id)) await tx.storeVariant.update({ where: { id: old.id }, data: { isActive: false, stock: 0 } });
      for (const v of dto.variants) { const data = { sku: v.sku.trim(), size: v.size.trim(), color: v.color.trim(), price: BigInt(v.price), stock: v.stock, isActive: v.isActive ?? true }; if (v.id) await tx.storeVariant.update({ where: { id: v.id }, data }); else await tx.storeVariant.create({ data: { ...data, productId: id } }); }
      return tx.storeProduct.update({ where: { id }, data: this.productData(dto), include: { variants: { where: { isActive: true } } } });
    }); return this.mapProduct({ ...p, price: safeRial(p.variants.reduce((low, v) => v.price < low ? v.price : low, p.variants[0]?.price ?? 0n)), sizes: [...new Set(p.variants.map(v => Number(v.size)).filter(Number.isFinite))] }); }
    catch (e) { if ((e as { code?: string })?.code === 'P2002') throw new BadRequestException('Slug or SKU is already in use'); throw e; }
  }
  async createOrder(dto: { customerName: string; mobile: string; address: string; postalCode: string; items: { variantId: number; quantity: number }[] }, user?: Pick<User, 'id'>) {
    if (!dto || typeof dto.customerName !== 'string' || !dto.customerName.trim() || dto.customerName.length > 120 || typeof dto.mobile !== 'string' || !isValidIranianMobile(dto.mobile) || typeof dto.address !== 'string' || !dto.address.trim() || dto.address.length > 1000 || typeof dto.postalCode !== 'string' || !/^[0-9۰-۹٠-٩]{10}$/.test(dto.postalCode.trim())) throw new BadRequestException('نام، موبایل معتبر، نشانی و کد پستی ۱۰ رقمی لازم است');
    const mobile = normalizeIranianDigits(dto.mobile).replace(/[\s-]/g, '');
    const postalCode = normalizeIranianDigits(dto.postalCode.trim());
    const address = dto.address.trim();
    const customerName = dto.customerName.trim();
    if (!Array.isArray(dto.items) || dto.items.length < 1 || dto.items.length > 30) throw new BadRequestException('Order must contain 1-30 items');
    const merged = new Map<number, number>(); for (const i of dto.items) { if (!i || !Number.isInteger(i.variantId) || i.variantId < 1 || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 20) throw new BadRequestException('Invalid item quantity'); merged.set(i.variantId, (merged.get(i.variantId) || 0) + i.quantity); }
    const variants = await this.prisma.storeVariant.findMany({ where: { id: { in: [...merged.keys()] }, isActive: true, product: { isActive: true, published: true } }, include: { product: { select: { name: true } } } });
    if (variants.length !== merged.size) throw new BadRequestException('A product variant is unavailable'); let amount = 0n;
    const items = variants.map(v => { const quantity = merged.get(v.id)!; if (v.stock < quantity) throw new BadRequestException('Insufficient stock'); amount += v.price * BigInt(quantity); return { variantId: v.id, quantity, unitPrice: v.price, productName: v.product.name, sku: v.sku, size: v.size, color: v.color }; });
    validateSepalAmount(amount); safeRial(amount); const invoiceNumber = `SJ-${Date.now()}-${randomUUID().slice(0, 8)}`;
    const order = await this.prisma.$transaction(async tx => {
      for (const item of items) {
        const changed = await tx.storeVariant.updateMany({ where: { id: item.variantId, stock: { gte: item.quantity }, isActive: true, product: { isActive: true, published: true } }, data: { stock: { decrement: item.quantity } } });
        if (changed.count !== 1) throw new BadRequestException('Stock changed; please retry');
      }
      const created = await tx.storeOrder.create({
        data: { invoiceNumber, customerName, mobile, address, postalCode, userId: user?.id ?? null, amount, items: { create: items } },
        select: { id: true, invoiceNumber: true, amount: true },
      });
      if (user) {
        await tx.user.update({ where: { id: user.id }, data: { fullName: customerName } });
        await tx.userProfile.upsert({
          where: { userId: user.id },
          create: { userId: user.id, address, postalCode },
          update: { address, postalCode },
        });
      }
      return created;
    });
    return { id: order.id, orderId: order.id, invoiceNumber: order.invoiceNumber, amount: safeRial(order.amount) };
  }
  async startPayment(orderId: number) {
    const apiKey = this.config.get<string>('SEPAL_API_KEY'), callbackUrl = this.config.get<string>('SEPAL_CALLBACK_URL'); if (!apiKey || !callbackUrl) throw new ServiceUnavailableException('Sepal payment is not configured');
    const sandbox = this.config.get<string>('SEPAL_SANDBOX') === 'true', base = sandbox ? 'https://payment.sepal.ir/api/v1/sandbox' : 'https://payment.sepal.ir/api/v1';
    const order = await this.prisma.storeOrder.findFirst({ where: { id: orderId, status: 'PENDING_PAYMENT' }, select: { id: true, invoiceNumber: true, amount: true } }); if (!order) throw new NotFoundException('Pending order not found'); validateSepalAmount(order.amount); safeRial(order.amount);
    const attempt = await this.prisma.storePaymentAttempt.create({ data: { orderId: order.id, invoiceNumber: order.invoiceNumber, amount: order.amount } });
    try { const response = await fetch(`${base}/payment/request/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey, amount: safeRial(order.amount), callbackUrl, invoiceNumber: order.invoiceNumber, callbackMethod: 'get' }), signal: AbortSignal.timeout(12000) }); const data = await response.json() as { status?: unknown; paymentNumber?: string };
      if (!response.ok || data.status !== true || typeof data.paymentNumber !== 'string' || !data.paymentNumber) throw new Error('request rejected'); await this.prisma.storePaymentAttempt.update({ where: { id: attempt.id }, data: { paymentNumber: data.paymentNumber } }); return { paymentUrl: `${base}/payment/${encodeURIComponent(data.paymentNumber)}/` };
    } catch { await this.prisma.storePaymentAttempt.updateMany({ where: { id: attempt.id, status: 'PENDING' }, data: { status: 'FAILED' } }); throw new ServiceUnavailableException('Unable to start Sepal payment'); }
  }
  async callback(query: { status?: string | number | boolean; paymentNumber?: string; invoiceNumber?: string; cardNumber?: string; referenceNumber?: string }) {
    if (!query.paymentNumber || !query.invoiceNumber) throw new BadRequestException('Missing Sepal payment identity');
    const attempt = await this.prisma.storePaymentAttempt.findUnique({ where: { paymentNumber: query.paymentNumber }, include: { order: true } });
    if (!attempt || !paymentCallbackIdentityMatches({ paymentNumber: attempt.paymentNumber, invoiceNumber: attempt.invoiceNumber, orderInvoice: attempt.order.invoiceNumber }, query)) throw new BadRequestException('Payment identity mismatch');
    if (attempt.status === 'SUCCESS' && attempt.order.status === 'PAID') return { status: 'PAID', invoiceNumber: attempt.invoiceNumber };
    if (attempt.status !== 'PENDING' || attempt.order.status !== 'PENDING_PAYMENT') throw new BadRequestException('Payment attempt is no longer pending');
    if (!isSepalSuccess(query.status)) { await this.prisma.$transaction(async tx => { const won = await tx.storePaymentAttempt.updateMany({ where: { id: attempt.id, status: 'PENDING' }, data: { status: 'CANCELLED', callbackPayload: { callback: { status: query.status } } } }); if (!won.count) return; await tx.storeOrder.update({ where: { id: attempt.orderId, status: 'PENDING_PAYMENT' }, data: { status: 'CANCELLED' } }); for (const item of await tx.storeOrderItem.findMany({ where: { orderId: attempt.orderId }, select: { variantId: true, quantity: true } })) await tx.storeVariant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } }); }); return { status: 'CANCELLED', invoiceNumber: attempt.invoiceNumber }; }
    const apiKey = this.config.get<string>('SEPAL_API_KEY'); if (!apiKey) throw new ServiceUnavailableException('Sepal payment is not configured'); const base = this.config.get<string>('SEPAL_SANDBOX') === 'true' ? 'https://payment.sepal.ir/api/v1/sandbox' : 'https://payment.sepal.ir/api/v1';
    let verified: { status?: unknown; amount?: number | string; referenceNumber?: string };
    try { const response = await fetch(`${base}/payment/verify/`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ apiKey, paymentNumber: attempt.paymentNumber, invoiceNumber: attempt.invoiceNumber }), signal: AbortSignal.timeout(12000) }); verified = await response.json() as typeof verified; if (!response.ok) throw new Error(); } catch { throw new ServiceUnavailableException('Sepal payment verification unavailable'); }
    if (verified.status !== true || !verifiedAmountMatches(attempt.amount, verified.amount)) { await this.prisma.storePaymentAttempt.updateMany({ where: { id: attempt.id, status: 'PENDING' }, data: { status: 'FAILED', callbackPayload: { verified: { status: verified.status, amount: verified.amount } } as Prisma.InputJsonObject } }); return { status: 'FAILED', invoiceNumber: attempt.invoiceNumber }; }
    await this.prisma.$transaction(async tx => { const won = await tx.storePaymentAttempt.updateMany({ where: { id: attempt.id, status: 'PENDING', paymentNumber: query.paymentNumber, invoiceNumber: query.invoiceNumber, amount: attempt.order.amount }, data: { status: 'SUCCESS', verifiedAt: new Date(), referenceNumber: verified.referenceNumber ?? null, cardNumber: query.cardNumber?.slice(0, 40) ?? null, callbackPayload: { verified: { status: verified.status, amount: verified.amount, referenceNumber: verified.referenceNumber } } as Prisma.InputJsonObject } }); if (!won.count) { const fresh = await tx.storePaymentAttempt.findUnique({ where: { id: attempt.id } }); if (fresh?.status === 'SUCCESS') return; throw new BadRequestException('Payment attempt already finalized'); } const paid = await tx.storeOrder.updateMany({ where: { id: attempt.orderId, status: 'PENDING_PAYMENT', amount: attempt.amount }, data: { status: 'PAID' } }); if (!paid.count) throw new BadRequestException('Order could not be finalized'); });
    return { status: 'PAID', invoiceNumber: attempt.invoiceNumber };
  }
  async adminOrders() { const rows = await this.prisma.storeOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { items: true, attempts: { select: { id: true, status: true, referenceNumber: true, verifiedAt: true, createdAt: true } } } }); return rows.map(o => ({ ...o, amount: safeRial(o.amount), items: o.items.map(i => ({ ...i, unitPrice: safeRial(i.unitPrice) })) })); }
  async adminUpdateShipment(id: number, dto: { fulfillmentStatus: 'SHIPPED' | 'DELIVERED'; trackingCode?: string }) {
    if (!Number.isInteger(id) || id < 1) throw new BadRequestException('Invalid order ID');
    if (!dto || typeof dto !== 'object' || Array.isArray(dto) || !['SHIPPED', 'DELIVERED'].includes(dto.fulfillmentStatus) || (dto.trackingCode !== undefined && typeof dto.trackingCode !== 'string')) throw new BadRequestException('Invalid shipment payload');
    const trackingCode = typeof dto.trackingCode === 'string' ? dto.trackingCode.trim() : undefined;
    if (trackingCode !== undefined && (trackingCode.length < 1 || trackingCode.length > 120)) throw new BadRequestException('Tracking code must be 1-120 characters');
    if (dto.fulfillmentStatus === 'SHIPPED' && !trackingCode) throw new BadRequestException('Tracking code is required when shipping');

    const order = await this.prisma.storeOrder.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'PAID') throw new BadRequestException('Only paid orders can be shipped');
    if (order.fulfillmentStatus === 'DELIVERED') throw new BadRequestException('Delivered orders cannot be downgraded');
    if (dto.fulfillmentStatus === 'DELIVERED' && order.fulfillmentStatus !== 'SHIPPED') throw new BadRequestException('Order must be shipped before delivery');

    const where = { id, status: 'PAID' as const, fulfillmentStatus: order.fulfillmentStatus };
    const data = dto.fulfillmentStatus === 'SHIPPED'
      ? { fulfillmentStatus: 'SHIPPED' as const, trackingCode, shippedAt: order.shippedAt ?? new Date() }
      : { fulfillmentStatus: 'DELIVERED' as const };
    const changed = await this.prisma.storeOrder.updateMany({ where, data });
    if (!changed.count) throw new BadRequestException('Order shipment state changed; please retry');
    const updated = await this.prisma.storeOrder.findUnique({ where: { id }, include: { items: true } });
    if (!updated) throw new NotFoundException('Order not found');
    return { ...updated, amount: safeRial(updated.amount), items: updated.items.map(item => ({ ...item, unitPrice: safeRial(item.unitPrice) })) };
  }
}
