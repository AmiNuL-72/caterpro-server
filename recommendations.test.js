import test from "node:test";
import assert from "node:assert/strict";
import { limits, eligible } from "./recommendations.js";
const items = [
  [350, 15],
  [650, 25],
  [460, 20],
  [520, 25],
  [300, 81],
].map(([price, min]) => ({ price, min }));
for (const msg of [
  "80 guests, total budget 40000 BDT",
  "৮০ জন, বাজেট ৪০,০০০ টাকা",
  "80 jon budget 40k",
  "80 guests, ৳500 per guest",
  "Budget: 40000 for 80 people",
  "20 guests budget 70000\n80 guests under 40000",
])
  test(msg, () =>
    assert.deepEqual(
      eligible(items, limits(msg)).map((p) => p.price),
      [350, 460],
    ),
  );
test("inclusive and impossible limits", () => {
  assert.equal(eligible(items, limits("15 guests budget 5250")).length, 1);
  for (const q of ["15 guests budget 5249", "9 guests", "80 guests budget 0"])
    assert.equal(eligible(items, limits(q)).length, 0);
});
