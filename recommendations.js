// Read explicit numeric limits from customer turns, never from generated answers.
export function limits(message) {
  const s = message
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/(\d+(?:\.\d+)?)\s*(?:k\b|হাজার|thousand\b)/g, (_, n) =>
      String(Number(n) * 1000),
    );
  const last = (re) =>
    Array.from(s.matchAll(re)).at(-1)?.slice(1).find(Boolean);
  const guests = last(
    /(\d+)\s*(?:guests?|persons?|people|pax|জন|অতিথি|jon|লোক)|(?:guest count|guests|অতিথি সংখ্যা)\s*[:=]?\s*(\d+)/g,
  );
  const amount =
    /(\d+(?:\.\d+)?)\s*(?:bdt|tk\b|টাকা|taka)|(?:৳|bdt|tk\b|বাজেট|budget|under|up to|maximum|within)\s*(?:(?:is|of|হলো|[:=])\s*)?(?:৳|bdt|tk)?\s*(\d+(?:\.\d+)?)(?![\d.]|\s*(?:guests?|people|জন|jon))/g;
  let budget, perGuest;
  for (const m of s.matchAll(amount)) {
    const n = Number(m[1] ?? m[2]);
    const after = s.slice(m.index + m[0].length);
    if (
      /^\s*(?:bdt|tk|টাকা|taka)?\s*(?:per (?:guest|person|head)|\/(?:person|guest)|জনপ্রতি)/.test(
        after,
      ) ||
      /(?:জনপ্রতি|per (?:guest|person|head))\s*$/.test(s.slice(0, m.index))
    )
      perGuest = n;
    else budget = n;
  }
  return {
    guests: guests === undefined ? undefined : Number(guests),
    budget,
    perGuest,
  };
}
export function eligible(items, { guests, budget, perGuest }) {
  return items.filter(
    (p) =>
      (guests == null || guests >= p.min) &&
      (budget == null || p.price * (guests ?? p.min) <= budget) &&
      (perGuest == null || p.price <= perGuest),
  );
}
