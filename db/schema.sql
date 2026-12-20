CREATE SEQUENCE "public"."receipt_numbers" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1;
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tracking_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"receipt_number" integer DEFAULT nextval('receipt_numbers') NOT NULL,
	"customer_id" uuid NOT NULL,
	"product_id" text NOT NULL,
	"total_cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"canceled_at" timestamp with time zone
);

CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"detail" text NOT NULL,
	"price_cents" integer NOT NULL,
	CONSTRAINT "positive_price" CHECK ("products"."price_cents" > 0)
);

CREATE TABLE "coupon_redemptions" (
	"order_id" uuid PRIMARY KEY NOT NULL,
	"customer_id" uuid NOT NULL,
	"coupon" text NOT NULL,
	"released_at" timestamp with time zone
);

ALTER TABLE "orders" ADD CONSTRAINT "orders_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "coupon_redemptions" ADD CONSTRAINT "coupon_redemptions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;
CREATE UNIQUE INDEX "orders_receipt_number_unique" ON "orders" USING btree ("receipt_number");
CREATE UNIQUE INDEX "one_active_redemption_per_customer" ON "coupon_redemptions" USING btree ("customer_id","coupon") WHERE "coupon_redemptions"."released_at" is null;
