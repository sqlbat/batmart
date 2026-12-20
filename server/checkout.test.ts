import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, expect, test } from "vitest";
import { client, db } from "../db/client";
import { orders, redemptions } from "../db/schema";
import { cancel, checkout } from "./checkout";

const customer = randomUUID();
const returningCustomer = randomUUID();

afterAll(async () => {
  for (const id of [customer, returningCustomer]) {
    await db.delete(redemptions).where(eq(redemptions.customerId, id));
    await db.delete(orders).where(eq(orders.customerId, id));
  }
  await client.end();
});

test("only one concurrent checkout can redeem NIGHT20 and the loser rolls back", async () => {
  const results = await Promise.allSettled([
    checkout(customer, "cup", "NIGHT20"),
    checkout(customer, "cup", "NIGHT20"),
  ]);
  expect(results.filter(result => result.status === "rejected")).toHaveLength(1);
  const saved = await db.select().from(orders).where(eq(orders.customerId, customer));
  expect(saved).toHaveLength(1);
  expect(saved[0].totalCents).toBe(1920);
});

test("gift wrapping is opt-in and free", async () => {
  const wrapped = await checkout(customer, "cup", "", true);
  const plain = await checkout(customer, "cup", "");
  expect(wrapped.giftWrap).toBe(true);
  expect(plain.giftWrap).toBe(false);
  expect(wrapped.totalCents).toBe(plain.totalCents);
});

test("older checkout writers can omit gift_wrap", async () => {
  const [order] = await client`
    INSERT INTO orders (customer_id, product_id, total_cents)
    VALUES (${customer}, 'cup', 2400)
    RETURNING gift_wrap
  `;
  expect(order.gift_wrap).toBe(false);
});

test("only the owner can cancel an order", async () => {
  const order = await checkout(customer, "pot", "");
  await expect(cancel(randomUUID(), order.id)).rejects.toThrow("Order unavailable");
  await cancel(customer, order.id);
  await expect(cancel(customer, order.id)).rejects.toThrow("Order unavailable");
});

test("canceling an order releases its coupon exactly once", async () => {
  const first = await checkout(returningCustomer, "cup", "NIGHT20");
  await expect(checkout(returningCustomer, "pot", "NIGHT20")).rejects.toThrow("in use");
  await cancel(returningCustomer, first.id);

  const replacement = await checkout(returningCustomer, "pot", "NIGHT20");
  expect(replacement.totalCents).toBe(5440);
  await expect(checkout(returningCustomer, "cup", "NIGHT20")).rejects.toThrow("in use");
});
