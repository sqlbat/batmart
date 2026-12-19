UPDATE coupon_redemptions AS redemption
SET released_at = orders.canceled_at
FROM orders
WHERE orders.id = redemption.order_id
  AND orders.canceled_at IS NOT NULL
  AND redemption.released_at IS NULL;
