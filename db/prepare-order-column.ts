import { client } from "./client";

export async function prepareOrderColumn(column: "tracking_id" | "receipt_number", file: string) {
  const [orders] = await client`
    SELECT a.attnotnull AS required
    FROM pg_class c
    LEFT JOIN pg_attribute a ON a.attrelid = c.oid
      AND a.attname = ${column} AND NOT a.attisdropped
    WHERE c.oid = to_regclass('public.orders')
  `;
  if (!orders || orders.required) return;

  await client.begin(async tx => {
    await tx.file(file);
  });

  // Each batch commits independently. A retry skips completed rows.
  let cursor: string | null = null;
  while (true) {
    const after = cursor ? client`AND id > ${cursor}` : client``;
    const rows: { id: string }[] = await client`
      WITH batch AS (
        SELECT id FROM public.orders
        WHERE ${client(column)} IS NULL ${after}
        ORDER BY id LIMIT 5000
      ), updated AS (
        UPDATE public.orders SET ${client(column)} = DEFAULT
        WHERE id IN (SELECT id FROM batch) AND ${client(column)} IS NULL
      )
      SELECT id FROM batch ORDER BY id DESC LIMIT 1
    `;
    if (!rows.length) return;
    cursor = rows[0].id;
  }
}
