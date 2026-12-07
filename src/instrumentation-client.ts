// src/instrumentation-client.ts
// Vercel BotID: adjunta el desafío invisible a los envíos del formulario de contacto.
import { initBotId } from "botid/client/core";

initBotId({
  protect: [{ path: "/api/contact", method: "POST" }],
});
