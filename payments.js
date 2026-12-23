import Stripe from "stripe";
import { bookings } from "./database.js";
import { origin } from "./auth.js";
import { id } from "./rules.js";
const stripe =
  process.env.STRIPE_SECRET_KEY && new Stripe(process.env.STRIPE_SECRET_KEY);
export async function checkout(req, res) {
  const filter = {
    _id: id(req.params.id),
    customer: req.uid,
    status: "Completed",
    payment: { $in: ["Pending", "Failed"] },
  };
  const b = await bookings.findOne(filter);
  if (!b) return res.sendStatus(409);
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET)
    return res
      .status(503)
      .json({ message: "Stripe checkout is not configured yet." });
  if (b.transaction && b.payment === "Pending") {
    const existing = await stripe.checkout.sessions.retrieve(b.transaction);
    if (existing.status === "open") return res.json({ url: existing.url });
    return res
      .status(409)
      .json({
        message: "Waiting for payment confirmation. Please refresh shortly.",
      });
  }
  const url = origin + "/dashboard/customer/bookings/" + b._id;
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      payment_method_types: ["card"],
      metadata: { booking: String(b._id) },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "bdt",
            unit_amount: b.total * 100,
            product_data: { name: b.package.name },
          },
        },
      ],
      success_url: url + "?returned=1",
      cancel_url: url,
    },
    { idempotencyKey: "booking-" + b._id + "-" + (b.attempt || 0) },
  );
  await bookings.updateOne(
    { ...filter, attempt: b.attempt ?? null },
    {
      $set: {
        transaction: session.id,
        method: "Stripe card",
        payment: "Pending",
      },
    },
  );
  res.json({ url: session.url });
}
export async function webhook(req, res) {
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      process.env.STRIPE_WEBHOOK_SECRET,
    );
  } catch {
    return res.sendStatus(400);
  }
  const s = event.data.object;
  if (event.type === "charge.refunded" && s.refunded)
    await bookings.updateOne(
      { intent: s.payment_intent, payment: "Paid" },
      { $set: { payment: "Refunded" } },
    );
  if (
    event.type === "checkout.session.completed" &&
    s.payment_status === "paid" &&
    s.currency === "bdt"
  ) {
    const result = await bookings.updateOne(
      {
        _id: id(s.metadata.booking),
        transaction: s.id,
        status: "Completed",
        total: s.amount_total / 100,
        payment: "Pending",
      },
      {
        $set: { payment: "Paid", intent: s.payment_intent, paidAt: new Date() },
      },
    );
    if (
      !result.matchedCount &&
      !(await bookings.findOne({ transaction: s.id, intent: s.payment_intent }))
    )
      return res.sendStatus(409);
  }
  if (
    [
      "checkout.session.expired",
      "checkout.session.async_payment_failed",
    ].includes(event.type)
  )
    await bookings.updateOne(
      { transaction: s.id, payment: "Pending" },
      { $set: { payment: "Failed" }, $inc: { attempt: 1 } },
    );
  res.sendStatus(200);
}
