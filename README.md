# BatMart

A coffee equipment store that shows how [SQLBat](https://sqlbat.com) reviews Postgres changes alongside the application code that depends on them.

## [Can a canceled order give you your coupon back?](https://github.com/sqlbat/batmart/pull/2)

The first version of [the coupon change](https://github.com/sqlbat/batmart/commit/b95ff9be1b284634627b460ab1f735088ef1a9b7) passes the migration step but breaks checkout for **every** coupon user. Can you spot why?

- [Read the migration plan and failing test](https://github.com/sqlbat/batmart/actions/runs/50460056275). Look for the partial unique index on active coupons.
- [See the Drizzle fix](https://github.com/sqlbat/batmart/commit/3148873cf4e3a9a8c6456a94834085f66281543a). Postgres needs the same predicate in the conflict target to infer which index to use.
- [Open the first revision](https://github.com/sqlbat/batmart/tree/demo/coupon-start) to replay the failure on a disposable database.

## [Can checkout stay open while a million orders get tracking IDs?](https://github.com/sqlbat/batmart/pull/4)

The first migration passed CI. On a busy store, generating a UUID for every existing order in one `ADD COLUMN` would block reads and writes for the entire table rewrite.

1. Read [SQLBat’s first review](https://github.com/sqlbat/batmart/pull/4#pullrequestreview-6424816580). The linked demo database held one million synthetic orders.
2. Compare the [staged change](https://github.com/sqlbat/batmart/commit/6b4899dc97dbbda74761872e0883007531ef1559). New orders get IDs immediately. Older orders display their IDs as each batch commits.
3. Inspect the [executed migration plan](https://github.com/sqlbat/batmart/actions/runs/50510855463). Both revisions declare the same final Drizzle schema. After the backfill, pgschema 2.0.2 adds the Postgres 18 constraint with `NOT VALID`, commits, then runs `VALIDATE CONSTRAINT`. The scan allows ordinary reads and writes.
4. Read [SQLBat’s review of the staged rollout](https://github.com/sqlbat/batmart/pull/4#pullrequestreview-6424959910). It explains why separating the default from column creation avoids a rewrite and reports **Low Risk · 0 findings**.

## Follow a checkout change

1. Edit the [Drizzle tables](db/schema.ts) and [checkout logic](server/checkout.ts) together.
2. Run `npm run schema:export` and commit [the generated SQL](db/schema.sql) with the TypeScript changes. SQLBat starts a review when a pull request changes a SQL file.
3. Open the **BatMart** workflow summary on the PR to read the [pgschema](https://github.com/pgplex/pgschema) migration plan. CI checks the export, applies the plan to a disposable Postgres database initialized from the base branch, and runs the [checkout tests](server/checkout.test.ts).

Drizzle defines the desired schema. pgschema computes and applies the changes needed to reach it.

## Run locally

Install Node.js 24, Docker Compose, and [pgschema 2.0.2](https://github.com/pgplex/pgschema/releases/tag/v2.0.2). Run these commands in Bash from the repository root.

```bash
npm ci
docker compose up -d --wait
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=batmart PGPASSWORD=batmart PGDATABASE=batmart PGSSLMODE=disable
export PGSCHEMA_PLAN_HOST="$PGHOST" PGSCHEMA_PLAN_PORT="$PGPORT" PGSCHEMA_PLAN_DB=postgres
export PGSCHEMA_PLAN_USER="$PGUSER" PGSCHEMA_PLAN_PASSWORD="$PGPASSWORD" PGSCHEMA_PLAN_SSLMODE=disable
npm run db:prepare-tracking
npm run db:prepare-receipts
npm run db:plan
npm run db:apply -- --auto-approve
npm run db:backfill
npm run db:seed
npm test
npm run dev
```

For existing stores, run `npm run db:prepare-tracking` **before** planning or applying the final schema. It adds a nullable UUID column, sets the default for future orders, then fills missing IDs in batches of 5,000. You can rerun it after an interruption. Then run `npm run db:prepare-receipts` to set a sequence default for new orders and fill existing receipts in the same batch sizes. The final pgschema plan enforces non-null values and builds the unique index concurrently. On a fresh database, pgschema creates the table directly.

When upgrading from the original checkout, stop the app before applying the schema. Run `npm run db:backfill` after a successful apply with the same Postgres environment to release previously canceled coupons. The backfill is safe to repeat.

Open [BatMart](http://127.0.0.1:3000), select a product, and use **NIGHT20** for 20% off. Try placing another order with the same coupon. Each browser session is a guest customer. Orders are simulated and require no payment.

Run `npm run build` to type-check and bundle the React and StyleX storefront. Use `npm start` to serve the build with the Node.js API. Stop Postgres with `docker compose down`.
