import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });  // <-- IMPORTANT

import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!, // will now be defined
  },
});