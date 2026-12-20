import { client } from "./client";
import { prepareOrderColumn } from "./prepare-order-column";

try {
  await prepareOrderColumn("tracking_id", "db/prepare-tracking.sql");
} finally {
  await client.end();
}
