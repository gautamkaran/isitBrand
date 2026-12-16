import { createApp } from "./app.js";
import { env } from "./config/env.js";
import {
  closeMongo,
  connectMongo,
  ensureIndexes,
} from "./database/mongo.js";
import {
  MongoSessionRepository,
  MongoUserRepository,
} from "./database/repositories.js";
import { MongoSavedUsernameRepository } from "./database/saved.repository.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { createDefaultCheckService } from "./app.js";
import { SavedUsernameService } from "./modules/saved/saved.service.js";

async function main(): Promise<void> {
  const db = await connectMongo();
  await ensureIndexes(db);

  const authService = new AuthService(
    new MongoUserRepository(db),
    new MongoSessionRepository(db),
    env.session.ttlSeconds,
  );

  const checkService = createDefaultCheckService();
  const savedService = new SavedUsernameService(
    new MongoSavedUsernameRepository(db),
    checkService,
  );

  const app = createApp({ authService, checkService, savedService });

  const server = app.listen(env.port, () => {
    console.log(`IsItBrand API listening on http://localhost:${env.port}`);
  });

  function shutdown(signal: string): void {
    console.log(`${signal} received, shutting down.`);
    server.close(async (error) => {
      if (error) {
        console.error("Failed to close the server cleanly.", error);
        process.exitCode = 1;
      }
      await closeMongo();
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((error: unknown) => {
  console.error("Failed to start the IsItBrand API.", error);
  process.exitCode = 1;
});
