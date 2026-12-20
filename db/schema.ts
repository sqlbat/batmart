import { check, integer, pgSequence, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const products = pgTable("products", {
  id: text().primaryKey(),
  name: text().notNull(),
  detail: text().notNull(),
  priceCents: integer("price_cents").notNull(),
}, table => [check("positive_price", sql`${table.priceCents} > 0`)]);

export const receiptNumbers = pgSequence("receipt_numbers", { maxValue: 2147483647 });

export const orders = pgTable("orders", {
  id: uuid().defaultRandom().primaryKey(),
  trackingId: uuid("tracking_id").defaultRandom().notNull(),
  receiptNumber: integer("receipt_number").default(sql`nextval('receipt_numbers')`).notNull(),
  customerId: uuid("customer_id").notNull(),
  productId: text("product_id").notNull().references(() => products.id),
  totalCents: integer("total_cents").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  canceledAt: timestamp("canceled_at", { withTimezone: true }),
}, table => [
  uniqueIndex("orders_receipt_number_unique").on(table.receiptNumber),
]);

export const redemptions = pgTable("coupon_redemptions", {
  orderId: uuid("order_id").primaryKey().references(() => orders.id),
  customerId: uuid("customer_id").notNull(),
  coupon: text().notNull(),
  releasedAt: timestamp("released_at", { withTimezone: true }),
}, table => [
  uniqueIndex("one_active_redemption_per_customer")
    .on(table.customerId, table.coupon)
    .where(sql`${table.releasedAt} is null`),
]);
