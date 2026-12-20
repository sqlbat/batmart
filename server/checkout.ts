import { and, eq, isNull } from "drizzle-orm";
import { db } from "../db/client";
import { orders, products, redemptions } from "../db/schema";

export class CheckoutError extends Error {}

export async function checkout(customerId: string, productId: string, coupon: string, giftWrap = false) {
  if (coupon && coupon !== "NIGHT20") throw new CheckoutError("Unknown coupon.");
  return db.transaction(async tx => {
    const [product] = await tx.select().from(products).where(eq(products.id, productId));
    if (!product) throw new CheckoutError("Product unavailable.");

    const totalCents = coupon ? Math.round(product.priceCents * 0.8) : product.priceCents;
    const [order] = await tx.insert(orders).values({ customerId, productId, totalCents, giftWrap }).returning();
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
