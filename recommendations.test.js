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
import { selectPackages } from "./recommendations.js";
test("missing or invented model ids cannot hide the last affordable option", () => {
  const q = "80 guests budget 40000\nChange budget to 30000 BDT";
  const catalog = items.map((p, i) => ({ ...p, _id: String(i) }));
  for (const ids of [[], ["invalid"], ["1", "2", "4"]]) {
    const data = selectPackages(
      catalog,
      limits(q),
      { answer: "None", ids, perGuest: 1 },
      q,
    );
    assert.deepEqual(
      data.matches.map((p) => p.total),
      [28000],
    );
  }
  const faq = q + "\nWhen do I pay?";
  assert.equal(
    selectPackages(
      catalog,
      limits(faq),
      { answer: "After completion", ids: ["0"] },
      faq,
    ).matches.length,
    0,
  );
});
import { catalogReply } from "./recommendations.js";
test("provider outage still respects exact budget and group minimum", () => {
  const q = "15 guests budget 5250 BDT";
  const result = catalogReply(items, limits(q), q);
  assert.equal(result.source, "catalog");
  assert.deepEqual(
    result.matches.map((p) => p.total),
    [5250],
  );
  assert.equal(catalogReply(items, {}, "Allergies?"), null);
});
