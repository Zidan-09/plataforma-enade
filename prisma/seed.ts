import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/modules/identity/infrastructure/password-hasher";
import { normalizeEmail } from "../src/modules/identity/domain/user";

async function main() {
  const email = normalizeEmail(process.env.SEED_ADMIN_EMAIL ?? "");
  const password = process.env.SEED_ADMIN_PASSWORD ?? "";
  const name = process.env.SEED_ADMIN_NAME ?? "Administrador";
  if (!email || password.length < 8) {
    throw new Error(
      "SEED_ADMIN_EMAIL e SEED_ADMIN_PASSWORD (>=8 chars) são obrigatórios",
    );
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
  try {
    const passwordHash = await hashPassword(password);
    await db.user.upsert({
      where: { email },
      update: { name, passwordHash, role: "ADMIN" },
      create: { name, email, passwordHash, role: "ADMIN" },
    });
    console.log(`seed: admin garantido para ${email}`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
