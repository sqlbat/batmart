SET LOCAL lock_timeout = '2s';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_id uuid;
ALTER TABLE public.orders ALTER COLUMN tracking_id SET DEFAULT gen_random_uuid();
