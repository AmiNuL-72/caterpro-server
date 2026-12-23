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
  res.json(
    await bookings.insertOne({
      ...data,
      customer: req.uid,
      name: req.user.name,
      email: req.user.email,
      history: ["Pending"],
    }),
  );
});
events.get("/bookings", protect(), async (req, res) => {
  const filter = scope(req);
  if (req.query.search) filter.name = search(req.query.search);
  for (const key of ["manager", "date", "status", "payment"])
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
  if (review && req.user.role === "customer") {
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
    filter.status = String(from);
    update = { $set: { status }, $push: { history: status } };
  }
  res.sendStatus(
    (await bookings.updateOne(filter, update)).matchedCount ? 200 : 409,
  );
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
