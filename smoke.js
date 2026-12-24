import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const base = "http://127.0.0.1:4000/api";
async function login(role, credentials) {
  const [email, password] =
    credentials ||
    readFileSync(".env.demo", "utf8")
      .split("\n")
      .find((line) => line.startsWith(role + "@"))
      .split(" ");
  const headers = {
    "content-type": "application/json",
    origin: "http://localhost:3000",
  };
  const response = await fetch(base + "/auth/sign-in/email", {
    method: "POST",
    headers,
    body: JSON.stringify({ email, password }),
  });
  assert.equal(response.status, 200);
  headers.cookie = response.headers
    .getSetCookie()
    .map((x) => x.split(";")[0])
    .join("; ");
  const { token } = await (
    await fetch(base + "/auth/token", { headers })
  ).json();
  headers.authorization = "Bearer " + token;
  return async (path, method = "GET", data, status = 200) => {
    const r = await fetch(base + path, {
      headers,
      method,
      body: JSON.stringify(data),
    });
    assert.equal(r.status, status, path + " returned " + r.status);
    if (r.headers.get("content-type")?.includes("json")) return r.json();
  };
}
const customer = await login("customer"),
  manager = await login("manager"),
  admin = await login("admin");
await customer("/users", "GET", undefined, 403);
await admin("/users");
const p = (await customer("/packages?sort=asc")).items[0];
const { insertedId } = await customer("/bookings", "POST", {
  packageId: p._id,
  total: 1,
  guests: p.min,
  date: "2099-01-01",
  type: "Test",
  location: "Dhaka",
  notes: "Smoke test",
});
const path = "/bookings/" + insertedId;
assert.equal((await customer(path)).total, p.price * p.min);
await customer(path, "PATCH", { from: "Pending", status: "Confirmed" }, 403);
await manager(path, "PATCH", { from: "Pending", status: "Completed" }, 403);
await customer(path, "PATCH", { from: "Pending", status: "Cancelled" });
await manager("/stats");
console.log("Role, pricing, transition and aggregation checks passed");
const email = "test-" + crypto.randomUUID() + "@caterpro.test";
const password = crypto.randomUUID();
const signup = await fetch(base + "/auth/sign-up/email", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    origin: "http://localhost:3000",
  },
  body: JSON.stringify({ name: "Test guest", email, password, role: "admin" }),
});
assert.equal(signup.status, 200);
const guest = await login("guest", [email, password]);
assert.equal((await guest("/me")).role, "customer");
await guest(path, "GET", undefined, 404);
const event = await guest("/bookings", "POST", {
  packageId: p._id,
  guests: p.min,
  date: "2099-01-02",
  type: "Demo",
  location: "Dhaka",
  notes: "Event workflow test",
});
const detail = "/bookings/" + event.insertedId;
await guest(detail + "/pdf", "GET", undefined, 404);
await guest("/wishlist/" + p._id, "PUT");
await guest("/wishlist/" + p._id, "PUT");
assert.equal((await guest("/wishlist")).length, 1);
assert.equal((await customer("/wishlist")).length, 0);
await manager("/wishlist", "GET", undefined, 403);
await guest("/wishlist/" + p._id, "DELETE");
assert.equal((await guest("/wishlist")).length, 0);
await guest("/pay/" + event.insertedId, "POST", {}, 409);
let from = "Pending";
for (const status of ["Confirmed", "Preparation", "In Progress", "Completed"]) {
  await manager(detail, "PATCH", { from, status });
  from = status;
}
await guest(detail + "/pdf");
await customer(detail + "/pdf", "GET", undefined, 404);
await manager(detail, "PATCH", { from, status: "Paid" }, 403);
assert.equal((await guest(detail)).payment, "Pending");
console.log("Signup, ownership, completion and payment controls passed");
const created = await manager("/packages", "POST", {
  ...p,
  name: "No photo test",
});
await manager("/packages/" + created.insertedId, "PUT", {
  ...p,
  name: "Edited without photo",
});
const testBooking = await guest("/bookings", "POST", {
  packageId: created.insertedId,
  guests: p.min,
  date: "2099-02-01",
  type: "Test",
  location: "Dhaka",
  notes: "",
});
const testPath = "/bookings/" + testBooking.insertedId;
const hold = { moderation: "hold", reason: "Review report" };
await guest(testPath, "PATCH", hold, 403);
await admin(testPath, "PATCH", hold);
await manager(testPath, "PATCH", { from: "Pending", status: "Confirmed" }, 409);
await admin(testPath, "PATCH", { ...hold, moderation: "release" });
await manager(testPath, "PATCH", { from: "Pending", status: "Confirmed" });
await manager("/packages/" + created.insertedId, "DELETE");
assert.equal((await guest(testPath)).package.name, "Edited without photo");
await guest("/inquiries", "POST", {
  kind: "Partner",
  email,
  message: "Please review",
});
await guest("/inquiries", "GET", undefined, 403);
const inquiry = (await admin("/inquiries"))[0];
await admin("/inquiries/" + inquiry._id, "PATCH", { handled: true });
assert.equal((await admin("/inquiries"))[0].handled, true);
console.log(
  "Menu CRUD, booking preservation, moderation and admin inbox passed",
);
await guest("/newsletter", "POST", { email: "invalid" }, 400);
for (const address of [email, email.toUpperCase()]) {
  const result = await guest("/newsletter", "POST", { email: address });
  assert.equal(result.subscribed, true);
}
