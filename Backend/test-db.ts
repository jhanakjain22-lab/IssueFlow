
import prisma from "./src/lib/prisma";

async function main() {
  const userCount = await prisma.user.count();

  console.log("Database connected successfully!");
  console.log("User count:", userCount);
}

main()
  .catch((error) => {
    console.error("Database connectivity check failed.");
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
