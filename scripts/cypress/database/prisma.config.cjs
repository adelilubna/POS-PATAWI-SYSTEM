const path = require("node:path");
const { defineConfig } = require("prisma/config");
const { assertTarget } = require("./guard.cjs");
const url = process.env.PATAWI_CYPRESS_DATABASE_URL;
assertTarget(url);
module.exports = defineConfig({
  schema: path.resolve(__dirname, "../../../prisma/schema.prisma"),
  migrations: { path: path.resolve(__dirname, "../../../prisma/migrations") },
  datasource: { url },
});
