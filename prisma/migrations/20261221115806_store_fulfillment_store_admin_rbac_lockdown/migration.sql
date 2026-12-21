DO $$ BEGIN
  CREATE TYPE public."StoreFulfillmentStatus" AS ENUM ('PENDING', 'SHIPPED', 'DELIVERED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS fulfillment_status public."StoreFulfillmentStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS tracking_code VARCHAR(120),
  ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMP(3);

-- Close direct PostgREST access to the authorization tables. The NestJS API
-- uses its trusted PostgreSQL connection and performs RBAC checks server-side.
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.admin_users, public.roles, public.permissions, public.role_permissions FROM anon, authenticated, PUBLIC;
REVOKE ALL PRIVILEGES ON SEQUENCE public.admin_users_id_seq, public.roles_id_seq, public.permissions_id_seq FROM anon, authenticated, PUBLIC;

INSERT INTO public.roles (code, title)
VALUES ('STORE_ADMIN', 'مدیر فروشگاه')
ON CONFLICT (code) DO UPDATE SET title = EXCLUDED.title;

INSERT INTO public.permissions (code, title)
VALUES
  ('store.products.manage', 'مدیریت محصولات فروشگاه'),
  ('store.orders.manage', 'مدیریت سفارش‌ها و ارسال')
ON CONFLICT (code) DO UPDATE SET title = EXCLUDED.title;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
JOIN public.permissions p ON p.code IN ('store.products.manage', 'store.orders.manage')
WHERE r.code = 'STORE_ADMIN'
ON CONFLICT (role_id, permission_id) DO NOTHING;
