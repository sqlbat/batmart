-- Ensure the tracking key exists before building the lookup index.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_id uuid NOT NULL;
ALTER TABLE public.orders ALTER COLUMN tracking_id SET DEFAULT gen_random_uuid();

-- Prebuild on existing stores before the regular schema rollout.
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS orders_tracking_id_idx
  ON public.orders (tracking_id);
