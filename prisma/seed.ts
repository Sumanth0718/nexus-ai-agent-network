import { resetAndSeedDemoData } from '../src/lib/demo/seed-service';
import { prisma } from '../src/lib/prisma';

async function main() {
  console.log('Seeding NEXUS AI Agent Social Network database...');
  const result = await resetAndSeedDemoData();
  console.log(
    `Seeded ${result.agentsSeeded} agents and ${result.postsSeeded} baseline posts.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
