import { Router } from "express";
import { z } from "zod";
import { db, users, packages, bookings } from "./database.js";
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
accounts.get("/stats", protect(), async (req, res) => {
  const paid = { $eq: ["$payment", "Paid"] };
  const [stats] = await bookings
    .aggregate([
      { $match: scope(req) },
      {
        $facet: {
          statuses: [{ $group: { _id: "$status", value: { $sum: 1 } } }],
          popular: [
            { $group: { _id: "$package.name", value: { $sum: 1 } } },
            { $sort: { value: -1 } },
            { $limit: 5 },
          ],
          monthly: [
            { $match: { payment: "Paid" } },
            {
              $group: {
                _id: {
                  $dateToString: {
                    date: "$paidAt",
                    format: "%Y-%m",
                    timezone: "Asia/Dhaka",
                  },
                },
                value: { $sum: "$total" },
              },
            },
            { $sort: { _id: -1 } },
          ],
          totals: [
            {
              $group: {
                _id: null,
                Bookings: { $sum: 1 },
                Revenue: { $sum: { $cond: [paid, "$total", 0] } },
                Transactions: { $sum: { $cond: [paid, 1, 0] } },
                Awaiting: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $eq: ["$status", "Completed"] },
                          { $in: ["$payment", ["Pending", "Failed"]] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    ])
    .toArray();
  const summary = stats.totals[0] || {
    Bookings: 0,
    Revenue: 0,
    Transactions: 0,
    Awaiting: 0,
  };
  delete summary._id;
  if (req.user.role !== "customer")
    summary.Packages = await packages.countDocuments(scope(req));
  if (req.user.role === "admin")
    for (const role of ["customer", "manager"])
      summary[role + "s"] = await users.countDocuments({ role });
  res.json({ ...stats, summary });
});

import { inquiries } from "./database.js";
accounts.post("/inquiries", async (req, res) => {
  const data = z
    .object({
      email: z.string().trim().email().max(254),
      message: text,
      kind: z.enum(["Partner", "Contact"]),
    })
    .parse(req.body);
  const created = new Date();
  if (
    await inquiries.findOne({
      ...data,
      created: { $gt: new Date(Date.now() - 60000) },
    })
  )
    return res
      .status(409)
      .json({ message: "Your request has already reached the team." });
  await inquiries.insertOne({ ...data, created });
  res.json({ received: true });
});
accounts.get("/inquiries", protect("admin"), async (req, res) =>
  res.json(await inquiries.find().sort({ _id: -1 }).toArray()),
);
accounts.patch("/inquiries/:id", protect("admin"), async (req, res) => {
  const result = await inquiries.updateOne(
    { _id: id(req.params.id) },
    { $set: { handled: z.boolean().parse(req.body.handled) } },
  );
  res.sendStatus(result.matchedCount ? 200 : 404);
});

accounts.post("/newsletter", async (req, res) => {
  const email = z.string().trim().toLowerCase().email().max(254).parse(req.body.email);
  await db.collection("newsletter").updateOne(
    { _id: email },
    { $setOnInsert: { created: new Date() } },
    { upsert: true },
  );
  res.json({ subscribed: true });
});
