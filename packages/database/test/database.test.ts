import assert from "node:assert/strict";
import { test } from "node:test";
import { createDatabaseClient } from "../src";

test("requires a database URL", () => {
  assert.throws(() => createDatabaseClient(""), /DATABASE_URL is required/);
});

test("constructs and closes a client without connecting to a database", async () => {
  const client = createDatabaseClient(
    "postgresql://test:test@localhost:5432/test",
  );

  assert.equal(typeof client.connect, "function");
  await client.close();
  await client.close();
});
