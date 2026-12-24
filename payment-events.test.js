import test from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { paymentTags, handleWebhook } from "./payment-events.js";

const stripe = new Stripe("sk_test_fixture");
const secret = "whsec_fixture";
const booking = "abc123abc123abc123abc123";
const tags = paymentTags(booking);
const session = {
  id: "cs_test_fixture",
  metadata: tags.metadata,
  mode: "payment",
  currency: "bdt",
  amount_total: 525000,
  payment_status: "paid",
  payment_intent: "pi_fixture",
};
const completed = "checkout.session.completed";
function fixture() {
  const record = {
    _id: booking,
    status: "Completed",
    payment: "Pending",
    transaction: session.id,
    total: 5250,
  };
  const matches = (filter) =>
    Object.entries(filter).every(([k, v]) => String(record[k]) === String(v));
  let calls = 0;
  const db = {
    findOne: (filter) => (matches(filter) ? record : null),
    updateOne(filter, update) {
      calls++;
      if (!matches(filter)) return { matchedCount: 0 };
      Object.assign(record, update.$set);
      if (update.$inc)
        record.attempt = (record.attempt || 0) + update.$inc.attempt;
      return { matchedCount: 1 };
    },
  };
  async function send(type, overrides = {}, valid = true) {
    const payload = JSON.stringify({
      type,
      data: { object: { ...session, ...overrides } },
    });
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: valid ? secret : "wrong",
    });
    return handleWebhook(
      {
        body: Buffer.from(payload),
        headers: { "stripe-signature": signature },
      },
      { sendStatus: (n) => n },
      stripe,
      secret,
      db,
    );
  }
  return { record, send, calls: () => calls };
}
test("Signed unrelated sandbox events never write to CaterPro", async () => {
  const f = fixture();
  for (const type of [
    completed,
    "charge.refunded",
    "checkout.session.expired",
    "checkout.session.async_payment_failed",
  ])
    for (const metadata of [
      undefined,
      { booking },
      { app: "other", booking },
      { app: "caterpro", booking: "invalid" },
    ])
      assert.equal(await f.send(type, { metadata, refunded: true }), 200);
  assert.equal(f.calls(), 0);
});
test("Reject bad signatures, amounts, currency and mismatched bookings", async () => {
  const f = fixture();
  assert.equal(await f.send(completed, {}, false), 400);
  for (const change of [
    { amount_total: 1 },
    { currency: "usd" },
    { id: "wrong" },
    { metadata: paymentTags("a".repeat(24)).metadata },
    { payment_status: "unpaid" },
  ])
    await f.send(completed, change);
  assert.equal(f.record.payment, "Pending");
});
test("Verified checkout settles once and only a matching full refund reverses it", async () => {
  const f = fixture();
  assert.equal(await f.send(completed), 200);
  assert.equal(f.record.payment, "Paid");
  const date = f.record.paidAt;
  assert.equal(await f.send(completed), 200);
  assert.equal(f.record.paidAt, date);
  await f.send("charge.refunded", { refunded: false });
  await f.send("charge.refunded", { refunded: true, payment_intent: "other" });
  assert.equal(f.record.payment, "Paid");
  await f.send("charge.refunded", {
    refunded: true,
    metadata: tags.payment_intent_data.metadata,
  });
  assert.equal(f.record.payment, "Refunded");
});
test("Expiration and payment failure allow only one retry increment", async () => {
  for (const type of [
    "checkout.session.expired",
    "checkout.session.async_payment_failed",
  ]) {
    const f = fixture();
    await f.send(type);
    await f.send(type);
    assert.equal(f.record.payment, "Failed");
    assert.equal(f.record.attempt, 1);
  }
});
import { recordCheckout } from "./checkout-record.js";
test("retry preserves failed session and rejects stale updates", async () => {
  const f = fixture();
  await f.send("checkout.session.expired");
  const original = { ...f.record };
  const db = {
    updateOne(filter, update) {
      if (
        filter.payment !== f.record.payment ||
        filter.transaction !== f.record.transaction
      )
        return { matchedCount: 0 };
      Object.assign(f.record, update.$set);
      (f.record.previousAttempts ??= []).push(update.$push.previousAttempts);
      return { matchedCount: 1 };
    },
  };
  for (let count of [1, 0])
    assert.equal(
      recordCheckout(db, {}, original, { id: "retry" }).matchedCount,
      count,
    );
  await f.send(completed, { id: "retry" });
  assert.equal(f.record.payment, "Paid");
  assert.equal(f.record.previousAttempts.length, 1);
  assert.equal(f.record.previousAttempts[0].transaction, session.id);
  assert.equal(f.record.previousAttempts[0].payment, "Failed");
});
