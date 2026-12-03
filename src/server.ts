import { app } from "./app.js";
import { env } from "./config/env.js";
import { startExpirationScheduler } from "./workers/scheduler.js";

app.listen(env.PORT, () => {
  console.log(
    `Inventory Reservation Engine running at http://localhost:${env.PORT}`
  );

  startExpirationScheduler();
});