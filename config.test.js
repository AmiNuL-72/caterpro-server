import test from "node:test";
import assert from "node:assert/strict";
import { missingSettings } from "./check-config.js";
test("Reject local defaults and live payment keys in assignment configuration", () => {
  assert.equal(missingSettings({}).length, 8);
  const env = {
    ORIGIN: "https://catering.example",
    BETTER_AUTH_SECRET: "x".repeat(32),
    MONGODB_URI: "mongodb+srv://example",
    GOOGLE_CLIENT_ID: "example.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "example",
    STRIPE_SECRET_KEY: "sk_test_example",
    STRIPE_WEBHOOK_SECRET: "whsec_example",
    GEMINI_API_KEY: "example",
  };
  assert.deepEqual(missingSettings(env), []);
  assert.deepEqual(
    missingSettings({
      ...env,
      STRIPE_SECRET_KEY: "sk_live_example",
      ORIGIN: "http://localhost:3000",
    }),
    ["ORIGIN", "STRIPE_SECRET_KEY"],
  );
});
