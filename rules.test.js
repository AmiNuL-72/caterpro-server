import test from "node:test";
import assert from "node:assert/strict";
import { quote } from "./rules.js";
const p = { min: 10, price: 500, manager: "test" };
const event = {
  guests: 100,
  date: "2099-12-12",
  type: "Wedding",
  location: "Dhaka",
  notes: "",
};
test("Ignores supplied amount and status", () => {
  const result = quote(
    { ...event, total: 0, status: "Completed", payment: "Paid" },
    p,
  );
  assert.equal(result.total, 50000);
  assert.equal(result.status, "Pending");
  assert.equal(result.payment, "Pending");
});
test("Rejects invalid event data", () => {
  for (const bad of [
    { guests: 9 },
    { guests: 11.5 },
    { date: "2000-01-01" },
    { date: "2099-02-30" },
    { location: " " },
  ])
    assert.throws(() => quote({ ...event, ...bad }, p));
});
