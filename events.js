import { notify } from "./mail.js";
import { Router } from "express";
import { bookings, packages } from "./database.js";
import { protect } from "./auth.js";
import { available, search } from "./catalog.js";
import { quote, id, transitions, text } from "./rules.js";
export const events = Router();
export function scope(req) {
  return req.user.role === "admin" ? {} : { [req.user.role]: req.uid };
}
events.post("/bookings", protect("customer"), async (req, res) => {
  const p = await packages.findOne({
    _id: id(req.body.packageId),
    ...(await available()),
  });
  if (!p) return res.sendStatus(404);
  const data = quote(req.body, p);
  const booking = {
    ...data,
    customer: req.uid,
    name: req.user.name,
    email: req.user.email,
    history: ["Pending"],
  };
  const result = await bookings.insertOne(booking);
  res.json(result);
  void notify(booking, "submitted");
});
events.get("/bookings", protect(), async (req, res) => {
  const filter = scope(req);
  if (req.query.search) filter.name = search(req.query.search);
  if (req.query.payment === "Failed" && req.query.history === "1")
    filter.$or = [
      { payment: "Failed" },
      { "previousAttempts.payment": "Failed" },
    ];
  else if (req.query.payment) filter.payment = String(req.query.payment);
  for (const key of ["manager", "date", "status"])
    if (req.query[key] && !filter[key]) filter[key] = String(req.query[key]);
  res.json(await bookings.find(filter).sort({ created: -1 }).toArray());
});
events.get("/bookings/:id", protect(), async (req, res) => {
  const item = await bookings.findOne({
    ...scope(req),
    _id: id(req.params.id),
  });
  if (!item) return res.sendStatus(404);
  res.json(item);
});
events.patch("/bookings/:id", protect(), async (req, res) => {
  const filter = { ...scope(req), _id: id(req.params.id) };
  const { status, from, review, issue, resolution } = req.body;
  let update;
  if (req.user.role === "admin" && req.body.moderation) {
    const reason = text.parse(req.body.reason);
    const hold = req.body.moderation === "hold";
    if (!hold && req.body.moderation !== "release") return res.sendStatus(400);
    Object.assign(filter, {
      status: { $in: ["Pending", "Confirmed", "Preparation", "In Progress"] },
      onHold: hold ? { $ne: true } : true,
    });
    update = {
      $set: { onHold: hold, moderationReason: reason },
      $push: { history: hold ? "On hold" : "Released" },
    };
  } else if (review && req.user.role === "customer") {
    Object.assign(filter, {
      status: "Completed",
      payment: "Paid",
      review: { $exists: false },
    });
    update = { $set: { review: text.parse(review) } };
  } else if (issue && req.user.role === "customer")
    update = { $set: { issue: text.parse(issue) } };
  else if (resolution && req.user.role === "admin")
    update = { $set: { resolution: text.parse(resolution) } };
  else {
    if (!transitions[req.user.role]?.[String(from)]?.includes?.(status))
      return res.sendStatus(403);
    if (req.user.role === "manager") filter.onHold = { $ne: true };
    filter.status = String(from);
    update = { $set: { status }, $push: { history: status } };
  }
  const changed = await bookings.findOneAndUpdate(filter, update, {
    returnDocument: "after",
  });
  res.sendStatus(changed ? 200 : 409);
  if (changed && update.$set.status === "Confirmed")
    void notify(changed, "approved");
});
events.get("/reviews", async (req, res) =>
  res.json(
    await bookings
      .find(
        { review: { $exists: true } },
        { projection: { name: 1, review: 1 } },
      )
      .sort({ _id: -1 })
      .limit(3)
      .toArray(),
  ),
);

import { approval } from "./approval.js";
import { db } from "./database.js";
events.get("/bookings/:id/pdf", protect("customer"), async (req, res) => {
  const b = await bookings.findOne({
    _id: id(req.params.id),
    customer: req.uid,
    onHold: { $ne: true },
    status: { $in: ["Confirmed", "Preparation", "In Progress", "Completed"] },
  });
  if (!b) return res.sendStatus(404);
  res
    .set("Cache-Control", "private, no-store")
    .attachment("CaterPro-" + b._id + ".pdf");
  approval(b).pipe(res);
});
const favorites = db.collection("favorites");
events.get("/wishlist", protect("customer"), async (req, res) => {
  const saved = await favorites.findOne({ _id: req.uid });
  res.json(
    await packages
      .find({ _id: { $in: saved?.items || [] }, ...(await available()) })
      .toArray(),
  );
});
events.put("/wishlist/:id", protect("customer"), async (req, res) => {
  const key = id(req.params.id);
  if (!(await packages.findOne({ _id: key, ...(await available()) })))
    return res.sendStatus(404);
  await favorites.updateOne(
    { _id: req.uid },
    { $addToSet: { items: key } },
    { upsert: true },
  );
  res.sendStatus(200);
});
events.delete("/wishlist/:id", protect("customer"), async (req, res) => {
  await favorites.updateOne(
    { _id: req.uid },
    { $pull: { items: id(req.params.id) } },
  );
  res.sendStatus(200);
});
