import { client } from "./client";

try {
  await client.file("db/release-canceled.sql");
} finally {
  await client.end();
}
