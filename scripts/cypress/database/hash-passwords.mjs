import { hashPassword, verifyPassword } from "../../../lib/auth/password.js";
let text = "";
for await (const chunk of process.stdin) text += chunk;
const input = JSON.parse(text);
if (input.operation === "verifyStored") {
  for (const record of input.records) {
    if (!/^\$2[ab]\$12\$/.test(record.hash) || !await verifyPassword(record.password, record.hash)) throw new Error("Stored application password verification failed");
  }
  process.stdout.write(JSON.stringify({ verified: input.records.length }));
  process.exit(0);
}
const { owner, cashier } = input;
const hashes = { owner: await hashPassword(owner), cashier: await hashPassword(cashier) };
if (!await verifyPassword(owner, hashes.owner) || !await verifyPassword(cashier, hashes.cashier)) throw new Error("Application password verification failed");
process.stdout.write(JSON.stringify(hashes));
