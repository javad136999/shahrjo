import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { User } from '@prisma/client';
import { CurrentUser, Public, RequirePermissions } from '../common/decorators';
import { StoreService } from './store.service';

@Controller('store')
export class StoreController {
  constructor(private readonly store: StoreService) {}
  @Public() @Get('products') catalog() { return this.store.catalog(); }
  @Public() @Get('products/:slug') detail(@Param('slug') slug: string) { return this.store.detail(slug); }
  @Public() @Post('orders') order(@Body() dto: { customerName: string; mobile: string; address: string; postalCode: string; items: { variantId: number; quantity: number }[] }, @CurrentUser() user?: User) { return this.store.createOrder(dto, user); }
  @Public() @Post('orders/:id/payment') payment(@Param('id', ParseIntPipe) id: number) { return this.store.startPayment(id); }
  @Public() @Get('payments/sepal/callback') async callback(@Query() query: { status?: string; paymentNumber?: string; invoiceNumber?: string; cardNumber?: string; referenceNumber?: string }, @Res({ passthrough: true }) response: Response) {
    const result = await this.store.callback(query);
    const webUrl = process.env.WEB_URL;
    if (webUrl) { const target = new URL('/order/result', webUrl); target.searchParams.set('state', String(result.status).toLowerCase()); target.searchParams.set('invoiceNumber', result.invoiceNumber); response.redirect(303, target.toString()); return; }
    return result;
  }
  @Get('admin/products') @RequirePermissions('store.products.manage') adminProducts() { return this.store.adminList(); }
  @Post('admin/products') @RequirePermissions('store.products.manage') createProduct(@Body() dto: Parameters<StoreService['adminCreate']>[0]) { return this.store.adminCreate(dto); }
  @Patch('admin/products/:id') @RequirePermissions('store.products.manage') updateProduct(@Param('id', ParseIntPipe) id: number, @Body() dto: Parameters<StoreService['adminCreate']>[0]) { return this.store.adminUpdate(id, dto); }
  @Get('admin/orders') @RequirePermissions('store.orders.manage') adminOrders() { return this.store.adminOrders(); }
  @Patch('admin/orders/:id/shipment') @RequirePermissions('store.orders.manage') updateShipment(@Param('id', ParseIntPipe) id: number, @Body() dto: { fulfillmentStatus: 'SHIPPED' | 'DELIVERED'; trackingCode?: string }) { return this.store.adminUpdateShipment(id, dto); }
}
