SET LOCAL lock_timeout = '2s';
CREATE SEQUENCE IF NOT EXISTS public.receipt_numbers MAXVALUE 2147483647;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS receipt_number integer;
ALTER TABLE public.orders ALTER COLUMN receipt_number SET DEFAULT nextval('public.receipt_numbers');
