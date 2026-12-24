// Validate formats only. Never print credential values.
export function missingSettings(env) {
  const rules = {
    ORIGIN: /^https:\/\/[^/\s]+$/,
    BETTER_AUTH_SECRET: /^.{32,}$/,
    MONGODB_URI: /^mongodb(\+srv)?:\/\/.+/,
    GOOGLE_CLIENT_ID: /\.apps\.googleusercontent\.com$/,
    GOOGLE_CLIENT_SECRET: /\S/,
    STRIPE_SECRET_KEY: /^[sr]k_test_.+/,
    STRIPE_WEBHOOK_SECRET: /^whsec_.+/,
    GEMINI_API_KEY: /\S/,
  };
  return Object.keys(rules).filter((key) => !rules[key].test(env[key] || ""));
}
if (import.meta.main) {
  const missing = missingSettings(process.env);
  if (missing.length) {
    console.log(
      "Submission settings missing or invalid (Stripe test mode):",
      missing.join(", "),
    );
    process.exitCode = 1;
  } else console.log("Formats passed. Test the live services separately.");
}
