-- Prebuild on existing stores before the regular schema rollout.
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS orders_tracking_id_idx
  ON public.orders (tracking_id);
