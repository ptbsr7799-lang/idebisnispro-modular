
require("dotenv/config");

const { PrismaClient } = require("@prisma/client");
const {
  randomBytes,
  randomUUID,
  scrypt: scryptCallback,
} = require("node:crypto");
const { promisify } = require("node:util");
const readline = require("node:readline/promises");

const prisma = new PrismaClient();
const scrypt = promisify(scryptCallback);

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `${salt}:${key.toString("hex")}`;
}

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    console.log("\n=== BUAT AKUN ADMIN IDEBISNISPRO ===\n");

    const name = (await rl.question("Nama Admin: ")).trim();
    const email = (
      await rl.question("Email Admin baru: ")
    ).trim().toLowerCase();

    const password = await rl.question(
      "Password Admin baru (input terlihat): "
    );

    if (!name || !email || !password) {
      throw new Error("Nama, email, dan password wajib diisi.");
    }

    if (password.length < 8 || password.length > 128) {
      throw new Error("Password harus 8-128 karakter.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Format email tidak valid.");
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      throw new Error(
        "Email sudah terdaftar. Gunakan email baru; akun lama tidak diubah."
      );
    }

    const referralCode = `ADM${randomBytes(6)
      .toString("hex")
      .toUpperCase()}`;

    const user = await prisma.user.create({
      data: {
        id: `usr_${randomUUID()}`,
        name,
        email,
        passwordHash: await hashPassword(password),
        role: "ADMIN",
        memberStatus: "FREE",
        agentLevel: "FREE",
        referralCode,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    console.log("\nAkun berhasil dibuat:");
    console.log(JSON.stringify(user, null, 2));
    console.log("\nSimpan email dan password Anda dengan aman.");
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nGAGAL:", error.message || error);
  process.exitCode = 1;
});
