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
