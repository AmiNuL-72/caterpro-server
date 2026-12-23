import { Router } from "express";
import { packages, categories, users } from "./database.js";
import { protect } from "./auth.js";
import { id, offer, category } from "./rules.js";
export const catalog = Router();
export const search = (value) => ({
  $regex: String(value || "")
    .slice(0, 100)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  $options: "i",
});
export async function available() {
  const active = await users
    .find({ role: "manager", disabled: { $ne: true } })
    .toArray();
  return { visible: true, manager: { $in: active.map((u) => String(u._id)) } };
}
catalog.get("/categories", async (req, res) =>
  res.json(await categories.find().toArray()),
);
async function list(req, res) {
  const q = req.query,
    filter = req.user
      ? req.user.role === "manager"
        ? { manager: req.uid }
        : {}
      : await available();
  if (req.user?.role === "admin" && q.manager)
    filter.manager = String(q.manager);
  if (q.category) filter.category = String(q.category);
  if (q.search) filter.name = search(q.search);
  filter.price = { $gte: Number(q.min || 0), $lte: Number(q.max || 100000) };
  const size = q.featured ? 3 : 6;
  const items = await packages
    .find(filter)
    .sort(q.sort ? { price: q.sort === "asc" ? 1 : -1, _id: 1 } : { _id: -1 })
    .skip(Math.max(0, (parseInt(q.page) || 1) - 1) * size)
    .limit(size)
    .toArray();
  res.json({ items, total: await packages.countDocuments(filter) });
}
const staff = protect("admin", "manager");
catalog.get("/packages", list);
catalog.get("/manage", staff, list);
catalog.get("/packages/:id", async (req, res) => {
  const p = await packages.findOne({
    _id: id(req.params.id),
    ...(await available()),
  });
  if (!p) return res.sendStatus(404);
  const business = await users.findOne(
    { _id: id(p.manager) },
    {
      projection: {
        name: 1,
        business: 1,
        address: 1,
        phone: 1,
        bio: 1,
        logo: 1,
      },
    },
  );
  res.json({ ...p, business });
});
catalog.post("/packages", protect("manager"), async (req, res) => {
  const data = offer.parse(req.body);
  if (!(await categories.findOne({ _id: id(data.category) })))
    return res.sendStatus(400);
  res.json(await packages.insertOne({ ...data, manager: req.uid }));
});
catalog.put("/packages/:id", staff, async (req, res) => {
  const filter = { _id: id(req.params.id) };
  if (req.user.role === "manager") filter.manager = req.uid;
  const data = offer.parse(req.body);
  if (!(await categories.findOne({ _id: id(data.category) })))
    return res.sendStatus(400);
  const result = await packages.updateOne(filter, { $set: data });
  res.sendStatus(result.matchedCount ? 200 : 404);
});
catalog.delete("/packages/:id", staff, async (req, res) => {
  const filter = { _id: id(req.params.id) };
  if (req.user.role === "manager") filter.manager = req.uid;
  res.sendStatus((await packages.deleteOne(filter)).deletedCount ? 200 : 404);
});
catalog.post("/categories", protect("admin"), async (req, res) =>
  res.json(await categories.insertOne(category.parse(req.body))),
);
catalog.put("/categories/:id", protect("admin"), async (req, res) =>
  res.json(
    await categories.updateOne(
      { _id: id(req.params.id) },
      { $set: category.parse(req.body) },
    ),
  ),
);
catalog.delete("/categories/:id", protect("admin"), async (req, res) => {
  if (await packages.countDocuments({ category: req.params.id }))
    return res
      .status(409)
      .json({ message: "Move packages to another category first." });
  res.json(await categories.deleteOne({ _id: id(req.params.id) }));
});
