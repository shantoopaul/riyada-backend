import { connectDB, disconnectDB } from "../config/db.js";
import { hashPassword } from "../common/utils/password.js";
import { User } from "../modules/users/users.model.js";

/**
 * Idempotent bootstrap for the first manager account.
 * Usage:
 *   SEED_MANAGER_EMAIL=manager@example.com SEED_MANAGER_PASSWORD=ChangeMe123! npm run seed:manager
 */
async function seedManager() {
  const email = process.env.SEED_MANAGER_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_MANAGER_PASSWORD;
  const name = process.env.SEED_MANAGER_NAME?.trim() || "مدير النظام";
  const contactNumber = process.env.SEED_MANAGER_CONTACT?.trim() || "0500000000";

  if (!email || !password) {
    throw new Error(
      "SEED_MANAGER_EMAIL and SEED_MANAGER_PASSWORD are required to seed a manager",
    );
  }
  if (password.length < 8) {
    throw new Error("SEED_MANAGER_PASSWORD must be at least 8 characters");
  }

  await connectDB();
  try {
    const existing = await User.findOne({ email }).select("+passwordHash");
    if (existing) {
      if (existing.role !== "MANAGER") {
        existing.role = "MANAGER";
        existing.hasAccess = true;
        existing.tokenVersion += 1;
        await existing.save();
        console.log(`Promoted existing account ${email} to MANAGER.`);
      } else {
        console.log(`Manager ${email} already exists; nothing to do.`);
      }
      return;
    }

    await User.create({
      userName: name,
      email,
      passwordHash: await hashPassword(password),
      role: "MANAGER",
      hasAccess: true,
      contactNumber,
    });
    console.log(`Created manager ${email}.`);
  } finally {
    await disconnectDB();
  }
}

seedManager().catch((error) => {
  console.error("Failed to seed manager:", error);
  process.exitCode = 1;
});
