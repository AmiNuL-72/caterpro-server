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

// Model output ranks a constrained set. It cannot add prices, IDs or extra
// numeric restrictions when the customer has already supplied those limits.
export function selectPackages(items, explicit, result, message) {
  const guests =
    explicit.guests ??
    (Number.isSafeInteger(result.guests) && result.guests > 0
      ? result.guests
      : undefined);
  const constraints = { ...explicit, guests };
  if (explicit.budget == null && explicit.perGuest == null) {
    for (const k of ["budget", "perGuest"])
      if (Number.isSafeInteger(result[k]) && result[k] > 0)
        constraints[k] = result[k];
  }
  const pool = eligible(items, constraints);
  const latest = message.trim().split("\n").at(-1);
  const faq =
    /pay(?:ment|ing)?\b|advance|refund|how (?:can|do) i book|পেমেন্ট|অগ্রিম/i.test(
      latest,
    ) && !/suggest|recommend|package for|সাজেস্ট/i.test(latest);
  const ids = new Set(result.ids.map(String));
  let choices = faq ? [] : pool.filter((p) => ids.has(String(p._id)));
  let answer = result.answer;
  if (
    !faq &&
    choices.length === 0 &&
    pool.length &&
    guests &&
    (constraints.budget != null || constraints.perGuest != null)
  ) {
    choices = pool
      .slice()
      .sort((a, b) => a.price - b.price)
      .slice(0, 4);
    answer = /[ঀ-৿]/.test(message)
      ? "এই প্যাকেজগুলোর দাম ও অতিথিসীমা মিলেছে। বুকিংয়ের আগে মেনুতে আপনার পছন্দের খাবার আছে কি না দেখে নিন।"
      : "These options fit your budget and group size. Check the included menus for your food preferences before booking.";
  }
  if (!faq && !pool.length)
    answer =
      "No package meets those limits. Try a different guest count or budget.";
  return {
    answer,
    guests,
    matches: choices.map(({ _id, name, price, min }) => ({
      _id,
      name,
      price,
      min,
      total: guests ? price * guests : undefined,
    })),
  };
}

export function catalogReply(items, constraints, message) {
  const payment = /payment|pay\b|advance|পেমেন্ট|অগ্রিম/i.test(
    message.split("\n").at(-1),
  );
  if (
    !payment &&
    !(
      constraints.guests &&
      (constraints.budget != null || constraints.perGuest != null)
    )
  )
    return null;
  const fallback = selectPackages(
    items,
    constraints,
    {
      answer:
        "After the manager marks the event Completed, pay the full amount via Stripe in My Bookings. No advance is required.",
      ids: [],
    },
    message,
  );
  const notice = /[ঀ-৿]/.test(message)
    ? "AI সাময়িকভাবে অনুপলব্ধ। ক্যাটালগ থেকে দেখানো হচ্ছে। "
    : "AI temporarily unavailable. From the catalog: ";
  return { ...fallback, answer: notice + fallback.answer, source: "catalog" };
}
