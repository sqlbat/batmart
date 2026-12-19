import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, expect, test } from "vitest";
import { client, db } from "../db/client";
import { orders, redemptions } from "../db/schema";
import { cancel, checkout } from "./checkout";

const customer = randomUUID();

afterAll(async () => {
  await db.delete(redemptions).where(eq(redemptions.customerId, customer));
  await db.delete(orders).where(eq(orders.customerId, customer));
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
