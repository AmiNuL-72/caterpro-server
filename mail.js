const notices = {
  submitted: "Booking request received",
  approved: "Booking confirmed · Your fixed-price PDF is ready",
  paid: "Payment received",
};
export async function notify(b, event, env = process.env, send = fetch) {
  const {
    RESEND_API_KEY: key,
    RESEND_FROM: from,
    RESEND_TEST_TO: test,
    ORIGIN: origin,
  } = env;
  if (!key || !from || !origin || !b?.email || !notices[event]) return false;
  const email = b.email.trim().toLowerCase();
  // Never forward another customer's booking to a test mailbox.
  if (test && email !== test.trim().toLowerCase()) return false;
  if (!test && from.includes("resend.dev")) return false;
  if (
    !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(email) ||
    email.endsWith(".test")
  )
    return false;
  const body = JSON.stringify({
    from,
    to: [email],
    subject: "CaterPro · " + notices[event],
    text: [
      notices[event],
      "Event date: " + b.date,
      "Guests: " + b.guests,
      "Total: BDT " + b.total,
      "View booking: " + origin + "/dashboard/customer/bookings/" + b._id,
    ].join("\n"),
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await send("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": "caterpro/" + b._id + "/" + event,
        },
        body,
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) return true;
      if (r.status < 500 && r.status !== 429) break;
    } catch {}
    if (attempt < 2)
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
  }
  console.warn("CaterPro email delivery request failed", event);
  return false;
}
