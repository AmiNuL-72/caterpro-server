import test from "node:test";
import assert from "node:assert/strict";
import { notify } from "./mail.js";
const b = {
  _id: "123",
  email: "qa@example.org",
  date: "2027-02-22",
  guests: 80,
  total: 28000,
};
const config = {
  RESEND_API_KEY: "mock",
  RESEND_FROM: "onboarding@resend.dev",
  RESEND_TEST_TO: b.email,
  ORIGIN: "https://example.org",
};
test("Each milestone has a distinct repeatable delivery key and booking link", async () => {
  const keys = new Set();
  for (const stage of ["submitted", "approved", "paid", "paid"]) {
    let request;
    assert.equal(
      await notify(b, stage, config, async (url, r) => {
        request = r;
        return { ok: true };
      }),
      true,
    );
    keys.add(request.headers["Idempotency-Key"]);
    const data = JSON.parse(request.body);
    assert.deepEqual(data.to, [b.email]);
    assert.match(data.text, /bookings\/123/);
    assert.match(data.text, /BDT 28000/);
  }
  assert.equal(keys.size, 3);
});
test("Test mode never reroutes other bookings", async () => {
  let calls = 0;
  const send = () => {
    calls++;
    return { ok: true };
  };
  for (const email of ["other@example.org", "demo@example.test"])
    assert.equal(
      await notify({ ...b, email }, "submitted", config, send),
      false,
    );
  assert.equal(calls, 0);
});
