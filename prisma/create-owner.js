import bcrypt from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
const allowOwnerSeed = process.env.ALLOW_OWNER_SEED;
const ownerName = process.env.OWNER_NAME?.trim();
const ownerUsername = process.env.OWNER_USERNAME?.trim();
const ownerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
const ownerPassword = process.env.OWNER_PASSWORD;

function validatePassword(password) {
  const commonPasswords = new Set([
    "password",
    "password123",
    "admin123",
    "changeme",
  ]);

  return (
    typeof password === "string" &&
    password.length >= 12 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password) &&
    !commonPasswords.has(password.toLowerCase())
  );
}

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required.");
}

if (allowOwnerSeed !== "true") {
  throw new Error("Set ALLOW_OWNER_SEED=true to create the first OWNER.");
}

if (!ownerName || !ownerUsername || !ownerEmail || !ownerPassword) {
  throw new Error(
    "OWNER_NAME, OWNER_USERNAME, OWNER_EMAIL, and OWNER_PASSWORD are required.",
  );
}

if (!ownerEmail.includes("@")) {
  throw new Error("OWNER_EMAIL must be a valid email address.");
}

if (!validatePassword(ownerPassword)) {
  throw new Error(
    "OWNER_PASSWORD must be at least 12 characters and include uppercase, lowercase, number, and symbol.",
  );
}

const adapter = new PrismaMariaDb(databaseUrl);
const prisma = new PrismaClient({ adapter });

async function createOwner() {
  const existingUser = await prisma.user.findUnique({
    where: { email: ownerEmail },
    select: {
      id: true,
      role: true,
    },
  });

  if (existingUser && existingUser.role !== "OWNER") {
    throw new Error(
      "The OWNER_EMAIL already belongs to a non-OWNER account.",
    );
  }

  const passwordHash = await bcrypt.hash(ownerPassword, 12);

  if (existingUser) {
    await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        name: ownerName,
        username: ownerUsername,
        email: ownerEmail,
        passwordHash,
        sessionVersion: { increment: 1 },
        role: "OWNER",
        active: true,
      },
    });
  } else {
    await prisma.user.create({
      data: {
        name: ownerName,
        username: ownerUsername,
        email: ownerEmail,
        passwordHash,
        role: "OWNER",
        active: true,
      },
    });
  }
}

try {
  await createOwner();
  console.log(`OWNER account is ready for ${ownerEmail}.`);
} catch (error) {
  console.error("OWNER account creation failed.", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
