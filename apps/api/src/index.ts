import { createApp } from "./app.js";
import { env } from "./config.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`Letwell API listening on http://localhost:${env.PORT}`);
  if (env.AUTH_FILE_MODE) {
    console.log("AUTH_FILE_MODE=true (dev only). Demo accounts: apps/api/data/demo-accounts.json");
  }
});
