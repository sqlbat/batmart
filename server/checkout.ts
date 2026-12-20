import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db/client";
import { orders, products, redemptions } from "../db/schema";

export class CheckoutError extends Error {}

export async function checkout(customerId: string, productId: string, coupon: string, quantity = 1) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new CheckoutError("Choose a quantity from 1 to 10.");
  }
  if (coupon && coupon !== "NIGHT20") throw new CheckoutError("Unknown coupon.");
  return db.transaction(async tx => {
    const [product] = await tx.select().from(products).where(eq(products.id, productId));
    if (!product) throw new CheckoutError("Product unavailable.");

    const subtotal = product.priceCents * quantity;
    const totalCents = coupon ? Math.round(subtotal * 0.8) : subtotal;
    const [order] = await tx.insert(orders).values({ customerId, productId, quantity, totalCents }).returning();
    if (coupon) {
      const [claim] = await tx.insert(redemptions)
        .values({ customerId, coupon, orderId: order.id })
        .onConflictDoNothing({
          target: [redemptions.customerId, redemptions.coupon],
          where: isNull(redemptions.releasedAt),
        })
        .returning();
      if (!claim) throw new CheckoutError("This coupon is in use. Cancel the original order to use it again.");
    }
    return order;
  });
}

export async function cancel(customerId: string, orderId: string) {
  await db.transaction(async tx => {
    const [order] = await tx.update(orders).set({ canceledAt: new Date() })
      .where(and(eq(orders.id, orderId), eq(orders.customerId, customerId), isNull(orders.canceledAt)))
      .returning();
    if (!order) throw new CheckoutError("Order unavailable for cancellation.");

    await tx.update(redemptions).set({ releasedAt: order.canceledAt })
      .where(eq(redemptions.orderId, order.id));
  });
}
