import { client, db } from "./client";
import { products } from "./schema";

try {
  await db.insert(products).values([
    { id: "cup", name: "Dawn mug", detail: "Speckled stoneware · 320 ml", priceCents: 2400 },
    { id: "pot", name: "Orbit kettle", detail: "Enamel steel · 1.2 L", priceCents: 6800 },
    { id: "mill", name: "Dusk grinder", detail: "Walnut · Ceramic burr", priceCents: 5400 },
    { id: "dripper", name: "Ridge dripper", detail: "Glazed ceramic · 2 cups", priceCents: 3200 },
  ]).onConflictDoNothing();
} finally {
  await client.end();
}
