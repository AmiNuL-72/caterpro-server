import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { fromNodeHeaders } from "better-auth/node";
import { createLocalJWKSet, jwtVerify } from "jose";
import { ObjectId } from "mongodb";
import { db, client, users } from "./database.js";
const env = process.env;
export const origin = env.ORIGIN || "http://localhost:3000";
export const google = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export const auth = betterAuth({
  baseURL: origin,
  secret: env.BETTER_AUTH_SECRET,
  database: mongodbAdapter(db, { client, transaction: false }),
  emailAndPassword: { enabled: true },
  socialProviders: google
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      }
    : {},
  user: {
    additionalFields: {
      role: { type: "string", input: false, defaultValue: "customer" },
    },
  },
  plugins: [jwt({ jwt: { issuer: origin, audience: origin } })],
});
export function protect(...roles) {
  return async (req, res, next) => {
    try {
      const headers = fromNodeHeaders(req.headers);
      const session = await auth.api.getSession({ headers });
      if (!session) throw Error();
      const { payload } = await jwtVerify(
        req.headers.authorization?.slice(7),
        createLocalJWKSet(await auth.api.getJwks()),
        { issuer: origin, audience: origin },
      );
      if (payload.sub !== session.user.id) throw Error();
      const user = await users.findOne({ _id: new ObjectId(payload.sub) });
      if (
        !user ||
        user.disabled ||
        (roles.length && !roles.includes(user.role))
      )
        return res.sendStatus(403);
      req.user = user;
      req.uid = payload.sub;
      next();
    } catch (e) {
      return res.sendStatus(401);
    }
  };
}
