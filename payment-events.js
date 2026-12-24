import { notify } from "./mail.js";
import { id } from "./rules.js";

export function paymentTags(bookingId) {
  const metadata = { app: "caterpro", booking: String(bookingId) };
  // Charges for refunds inherit their PaymentIntent metadata.
  return { metadata, payment_intent_data: { metadata } };
}

export async function handleWebhook(req, res, stripe, secret, bookings) {
  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      secret,
    );
  } catch {
    return res.sendStatus(400);
  }
  const s = event.data.object;
  // Stripe delivers all matching events from the shared sandbox.
  if (
    s.metadata?.app !== "caterpro" ||
    !/^[a-f0-9]{24}$/.test(s.metadata.booking)
  )
    return res.sendStatus(200);
  const bookingId = id(s.metadata.booking);
  if (event.type === "charge.refunded" && s.refunded && s.payment_intent)
    await bookings.updateOne(
      { _id: bookingId, intent: s.payment_intent, payment: "Paid" },
      { $set: { payment: "Refunded", refundedAt: new Date() } },
    );
  if (
    event.type === "checkout.session.completed" &&
    s.payment_status === "paid" &&
    s.currency === "bdt" &&
    s.payment_intent &&
    s.mode === "payment"
  ) {
    const result = await bookings.updateOne(
      {
        _id: bookingId,
        transaction: s.id,
        status: "Completed",
        total: s.amount_total / 100,
        payment: "Pending",
      },
      {
        $set: { payment: "Paid", intent: s.payment_intent, paidAt: new Date() },
      },
    );
    if (result.matchedCount && process.env.RESEND_API_KEY)
      void bookings
        .findOne({ _id: bookingId })
        .then((b) => notify(b, "paid"))
        .catch(() => console.warn("Payment email lookup failed"));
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
      { _id: bookingId, transaction: s.id, payment: "Pending" },
      {
        $set: { payment: "Failed", failedAt: new Date() },
        $inc: { attempt: 1 },
      },
    );
  return res.sendStatus(200);
}
