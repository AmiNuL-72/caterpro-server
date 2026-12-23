import { Router } from "express";
import { z } from "zod";
import { users, packages, bookings } from "./database.js";
import { protect } from "./auth.js";
import { scope } from "./events.js";
import { id, text, image } from "./rules.js";
export const accounts = Router();
accounts.get("/me", protect(), (req, res) => res.json(req.user));
accounts.put("/me", protect(), async (req, res) => {
  const optional = z.string().trim().max(500).optional();
  const photo = image.or(z.literal("")).optional();
  const data = z
    .object({
      name: text,
      image: photo,
      phone: optional,
      business: optional,
      address: optional,
      bio: optional,
      logo: photo,
    })
    .parse(req.body);
  res.json(await users.updateOne({ _id: req.user._id }, { $set: data }));
});
accounts.get("/users", protect("admin"), async (req, res) =>
  res.json(await users.find().toArray()),
);
accounts.patch("/users/:id", protect("admin"), async (req, res) => {
  const filter = { _id: id(req.params.id) };
  const data = req.body.role
    ? { role: z.enum(["manager", "admin"]).parse(req.body.role) }
    : { disabled: z.boolean().parse(req.body.disabled) };
  filter.role = data.role ? "customer" : "manager";
  res.sendStatus(
    (await users.updateOne(filter, { $set: data })).matchedCount ? 200 : 409,
  );
});
