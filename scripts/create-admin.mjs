// Creates the admin login, or resets its password if the email already exists.
// Usage: DATABASE_URL=... node scripts/create-admin.mjs you@example.com "a-strong-password" "Your Name"
import { neon } from "@neondatabase/serverless";
import bcrypt from "bcrypt";

const [email, password, name = "Admin"] = process.argv.slice(2);
if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL first.");
if (!email || !password) {
  console.error('Usage: node scripts/create-admin.mjs <email> <password> ["Name"]');
  process.exit(1);
}
if (password.length < 8) throw new Error("Use a password of at least 8 characters.");

const sql = neon(process.env.DATABASE_URL);
const hash = await bcrypt.hash(password, 10);
await sql`
  INSERT INTO users (email, name, password_hash)
  VALUES (${email.trim().toLowerCase()}, ${name}, ${hash})
  ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, name = EXCLUDED.name`;
console.log(`Admin login ready for ${email}.`);
