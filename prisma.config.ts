import "dotenv/config";
import { defineConfig, env } from "prisma/config";

const useTestDatabase = process.env.PRISMA_TEST_DB === "1";
const databaseUrl = useTestDatabase
  ? process.env.TEST_DATABASE_URL
  : process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    useTestDatabase
      ? "TEST_DATABASE_URL não definido"
      : "DATABASE_URL não definido",
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
    shadowDatabaseUrl: env("SHADOW_DATABASE_URL"),
  },
});
