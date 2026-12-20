import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import express, { type ErrorRequestHandler } from "express";
import { db } from "../db/client";
import { orders, products } from "../db/schema";
import { cancel, checkout, CheckoutError } from "./checkout";

const app = express();
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

app.use("/api", express.json(), (req, res, next) => {
  const guest = req.headers.cookie?.split(/; */).find(value => value.startsWith("guest="))?.slice(6);
  if (guest && uuid.test(guest)) {
    res.locals.customerId = guest;
  } else {
    if (req.method !== "GET") return res.status(400).json({ error: "Refresh to start a session." });
    res.locals.customerId = randomUUID();
    res.cookie("guest", res.locals.customerId, { httpOnly: true, sameSite: "strict" });
  }
  res.set("Cache-Control", "no-store");
  next();
});

app.get("/api/store", async (_, res) => {
  const catalog = await db.select().from(products).orderBy(products.priceCents);
  const recent = await db.select().from(orders).where(eq(orders.customerId, res.locals.customerId))
    .orderBy(desc(orders.createdAt)).limit(10);
  res.json({ products: catalog, orders: recent });
});

app.get("/api/tracking/:trackingId", async (req, res) => {
  const { trackingId } = req.params;
  if (!uuid.test(trackingId)) return res.sendStatus(400);
  const [order] = await db.select().from(orders).where(and(
    eq(orders.trackingId, trackingId),
    eq(orders.customerId, res.locals.customerId),
  ));
  if (!order) return res.sendStatus(404);
  res.json(order);
});

app.post("/api/orders", async (req, res) => {
  const { productId, coupon } = req.body ?? {};
  if (typeof productId !== "string" || typeof coupon !== "string") throw new CheckoutError("Invalid order.");
  const order = await checkout(res.locals.customerId, productId, coupon.trim().toUpperCase());
  res.status(201).json(order);
});

app.post("/api/orders/:id/cancel", async (req, res) => {
  if (!uuid.test(req.params.id)) throw new CheckoutError("Invalid order ID.");
  await cancel(res.locals.customerId, req.params.id);
  res.sendStatus(204);
});

const handleError: ErrorRequestHandler = (error, _, res, _next) => {
  if (error instanceof CheckoutError) return res.status(409).json({ error: error.message });
  console.error(error);
  res.status(500).json({ error: "Could not process your request. Refresh to check your orders." });
};
app.use("/api", handleError);

if (process.argv.includes("--production")) {
  app.use(express.static("dist"));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({ server: { middlewareMode: true } });
  app.use(vite.middlewares);
}
const port = Number(process.env.PORT ?? 3000);
app.listen(port, "127.0.0.1", () => console.log(`BatMart at http://127.0.0.1:${port}`));
