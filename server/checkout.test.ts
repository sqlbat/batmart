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

test("only the owner can cancel an order", async () => {
  const order = await checkout(customer, "pot", "");
  await expect(cancel(randomUUID(), order.id)).rejects.toThrow("Order unavailable");
  await cancel(customer, order.id);
  await expect(cancel(customer, order.id)).rejects.toThrow("Order unavailable");
});

test("concurrent orders get distinct receipt numbers that survive cancellation", async () => {
  const [first, second] = await Promise.all([
    checkout(customer, "cup", ""),
    checkout(customer, "cup", ""),
  ]);
  expect(first.receiptNumber).toBeGreaterThan(0);
  expect(second.receiptNumber).toBeGreaterThan(0);
  expect(first.receiptNumber).not.toBe(second.receiptNumber);

  await cancel(customer, first.id);
  const [saved] = await db.select().from(orders).where(eq(orders.id, first.id));
  expect(saved.receiptNumber).toBe(first.receiptNumber);
});

test("canceling an order releases its coupon exactly once", async () => {
  const first = await checkout(returningCustomer, "cup", "NIGHT20");
  await expect(checkout(returningCustomer, "pot", "NIGHT20")).rejects.toThrow("in use");
  await cancel(returningCustomer, first.id);

  const replacement = await checkout(returningCustomer, "pot", "NIGHT20");
  expect(replacement.totalCents).toBe(5440);
  await expect(checkout(returningCustomer, "cup", "NIGHT20")).rejects.toThrow("in use");
});
