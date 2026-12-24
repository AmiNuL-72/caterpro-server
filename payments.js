import { paymentTags, handleWebhook } from "./payment-events.js";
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
    return res.status(409).json({
      message: "Waiting for payment confirmation. Please refresh shortly.",
    });
  }
  const url = origin + "/dashboard/customer/bookings/" + b._id;
  const session = await stripe.checkout.sessions.create(
    {
      mode: "payment",
      allowed_payment_method_types: ["card"],
      ...paymentTags(b._id),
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
    { idempotencyKey: "caterpro-booking-" + b._id + "-" + (b.attempt || 0) },
  );
  const saved = await bookings.updateOne(
    {
      ...filter,
      payment: b.payment,
      transaction: b.transaction ?? null,
      attempt: b.attempt ?? null,
    },
    {
      ...(b.payment === "Failed" && b.transaction
        ? {
            $push: {
              previousAttempts: {
                transaction: b.transaction,
                payment: b.payment,
                total: b.total,
                method: b.method,
                at: b.failedAt ?? b.startedAt ?? null,
              },
            },
          }
        : {}),
      $unset: { failedAt: "" },
      $set: {
        startedAt: new Date(),
        transaction: session.id,
        method: "Stripe card",
        payment: "Pending",
      },
    },
  );
  if (
    !saved.matchedCount &&
    !(await bookings.findOne({
      ...filter,
      transaction: session.id,
      payment: "Pending",
    }))
  )
    return res.sendStatus(409);
  res.json({ url: session.url });
}
export function webhook(req, res) {
  return handleWebhook(
    req,
    res,
    stripe,
    process.env.STRIPE_WEBHOOK_SECRET,
    bookings,
  );
}
