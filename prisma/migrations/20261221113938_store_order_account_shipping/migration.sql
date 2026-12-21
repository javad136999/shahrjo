ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS address character varying(1000),
  ADD COLUMN IF NOT EXISTS postal_code character varying(20);

ALTER TABLE public.store_orders
  ADD COLUMN IF NOT EXISTS user_id integer,
  ADD COLUMN IF NOT EXISTS postal_code character varying(20);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'store_orders_user_id_fkey'
      AND conrelid = 'public.store_orders'::regclass
  ) THEN
    ALTER TABLE public.store_orders
      ADD CONSTRAINT store_orders_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES public.users(id)
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS store_orders_user_id_created_at_idx
  ON public.store_orders (user_id, created_at);
