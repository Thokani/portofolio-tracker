import { seedDatabase } from "../src/lib/seed";

seedDatabase()
  .then(() => {
    console.log("Database seeded.");
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
