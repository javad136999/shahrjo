CREATE TYPE "StoreOrderStatus" AS ENUM ('PENDING_PAYMENT', 'PAID', 'CANCELLED', 'FAILED');
CREATE TYPE "StorePaymentStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED');
CREATE TABLE "store_products" (
  "id" SERIAL NOT NULL, "slug" VARCHAR(180) NOT NULL, "name" VARCHAR(240) NOT NULL,
  "brand" VARCHAR(120) NOT NULL, "category" VARCHAR(120) NOT NULL,
  "description" TEXT, "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "image_url" VARCHAR(1000), "is_active" BOOLEAN NOT NULL DEFAULT true,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "store_products_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "store_variants" (
  "id" SERIAL NOT NULL, "product_id" INTEGER NOT NULL, "sku" VARCHAR(100) NOT NULL, "size" VARCHAR(20) NOT NULL,
  "color" VARCHAR(60) NOT NULL, "price" BIGINT NOT NULL, "stock" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "store_variants_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "store_orders" (
  "id" SERIAL NOT NULL, "invoice_number" VARCHAR(80) NOT NULL, "status" "StoreOrderStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
  "customer_name" VARCHAR(120) NOT NULL, "mobile" VARCHAR(15) NOT NULL, "address" VARCHAR(1000) NOT NULL,
  "amount" BIGINT NOT NULL, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL, CONSTRAINT "store_orders_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "store_order_items" (
  "id" SERIAL NOT NULL, "order_id" INTEGER NOT NULL, "variant_id" INTEGER NOT NULL, "quantity" INTEGER NOT NULL,
  "unit_price" BIGINT NOT NULL, "product_name" VARCHAR(240) NOT NULL, "sku" VARCHAR(100) NOT NULL,
  "size" VARCHAR(20) NOT NULL, "color" VARCHAR(60) NOT NULL, CONSTRAINT "store_order_items_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "store_payment_attempts" (
  "id" SERIAL NOT NULL, "order_id" INTEGER NOT NULL, "provider" VARCHAR(20) NOT NULL DEFAULT 'SEPAL',
  "status" "StorePaymentStatus" NOT NULL DEFAULT 'PENDING', "payment_number" VARCHAR(120),
  "invoice_number" VARCHAR(80) NOT NULL, "amount" BIGINT NOT NULL, "reference_number" VARCHAR(120),
  "card_number" VARCHAR(40), "callback_payload" JSONB, "verified_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "store_payment_attempts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "store_products_slug_key" ON "store_products"("slug");
CREATE INDEX "store_products_is_active_created_at_idx" ON "store_products"("is_active", "created_at");
CREATE UNIQUE INDEX "store_variants_sku_key" ON "store_variants"("sku");
CREATE INDEX "store_variants_product_id_is_active_idx" ON "store_variants"("product_id", "is_active");
CREATE UNIQUE INDEX "store_orders_invoice_number_key" ON "store_orders"("invoice_number");
CREATE INDEX "store_orders_status_created_at_idx" ON "store_orders"("status", "created_at");
CREATE INDEX "store_order_items_order_id_idx" ON "store_order_items"("order_id");
CREATE UNIQUE INDEX "store_payment_attempts_payment_number_key" ON "store_payment_attempts"("payment_number");
CREATE INDEX "store_payment_attempts_order_id_status_idx" ON "store_payment_attempts"("order_id", "status");
ALTER TABLE "store_variants" ADD CONSTRAINT "store_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "store_products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "store_order_items" ADD CONSTRAINT "store_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "store_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "store_order_items" ADD CONSTRAINT "store_order_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "store_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "store_payment_attempts" ADD CONSTRAINT "store_payment_attempts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "store_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
