import { client } from "./client";
import { prepareOrderColumn } from "./prepare-order-column";

try {
  await prepareOrderColumn("receipt_number", "db/prepare-receipts.sql");
} finally {
  await client.end();
}
