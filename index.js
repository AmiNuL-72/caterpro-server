import express from "express";
import { toNodeHandler } from "better-auth/node";
import { auth, protect, google } from "./auth.js";
import { catalog } from "./catalog.js";
import { events } from "./events.js";
import { accounts } from "./accounts.js";
import { assistant } from "./assistant.js";
import { checkout, webhook } from "./payments.js";
import { seed } from "./seed.js";
await seed();
const app = express();
app.all("/api/auth/*path", toNodeHandler(auth));
app.post("/api/webhook", express.raw({ type: "application/json" }), webhook);
app.use(express.json());
app.get("/api/config", (req, res) => res.json({ google }));
app.use("/api", catalog, events, accounts);
app.post("/api/chat", assistant);
app.post("/api/pay/:id", protect("customer"), checkout);
app.use((err, req, res, next) => {
  if (err.issues)
    return res
      .status(400)
      .json({
        message: err.issues[0].path.join(" ") + " " + err.issues[0].message,
      });
  if (err.code === 11000)
    return res.status(409).json({ message: "Already exists." });
  console.error(err.message);
  res
    .status(500)
    .json({ message: "Could not complete this request. Please retry." });
});
app.listen(process.env.PORT || 4000, () => console.log("CaterPro API ready"));
