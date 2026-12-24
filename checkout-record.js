export function recordCheckout(bookings, filter, b, session) {
  return bookings.updateOne(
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
}
