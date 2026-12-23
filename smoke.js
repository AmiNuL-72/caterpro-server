import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const base = "http://127.0.0.1:4000/api";
async function login(role) {
  const [email, password] = readFileSync(".env.demo", "utf8")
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
