import assert from "node:assert/strict";
import { mock, test } from "node:test";

let clientsCreated = 0;
let adaptersCreated = 0;

mock.module("@prisma/client", {
  namedExports: {
    PrismaClient: class {
      constructor() {
        clientsCreated += 1;
        this.user = { client: clientsCreated };
        this.product = { client: clientsCreated };
      }
      $transaction(callback) {
        return callback(this);
      }
    },
  },
});
mock.module("@prisma/adapter-mariadb", {
  namedExports: {
    PrismaMariaDb: class {
      constructor() {
        adaptersCreated += 1;
      }
    },
  },
});

const { prisma } = await import("../../lib/database/prisma.js");

test("production reuses one Prisma client and keeps lazy initialization", async () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  try {
    process.env.NODE_ENV = "production";
    process.env.DATABASE_URL = "mysql://unused:unused@localhost/unused";
    assert.equal(clientsCreated, 0);
    const user = prisma.user;
    assert.equal(prisma.product.client, user.client);
    assert.equal(prisma.user, user);
    await prisma.$transaction((client) => {
      assert.equal(client.user, user);
    });
    assert.equal(clientsCreated, 1);
    assert.equal(adaptersCreated, 1);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
  }
});
