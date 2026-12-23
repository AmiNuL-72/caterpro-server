import { users, packages, categories } from "./database.js";
import { auth } from "./auth.js";
import { randomBytes } from "node:crypto";
import { appendFile } from "node:fs/promises";
export async function seed() {
  if (process.env.MONGODB_URI || process.env.NODE_ENV === "production") return;
  for (const role of ["admin", "manager", "customer"]) {
    const email = role + "@caterpro.test";
    if (await users.findOne({ email })) continue;
    const password = randomBytes(14).toString("hex");
    await auth.api.signUpEmail({
      body: {
        name: role === "manager" ? "Sadia Rahman" : "Demo " + role,
        email,
        password,
      },
    });
    await users.updateOne(
      { email },
      { $set: { role, business: role === "manager" ? "Saffron Kitchen" : "" } },
    );
    await appendFile(".env.demo", email + " " + password + "\n", {
      mode: 0o600,
    });
  }
  const manager = String((await users.findOne({ role: "manager" }))._id);
  await seedCatalog(manager);
}

export async function seedCatalog(manager) {
  if (!manager) throw Error("Manager required");
  const photos = [
    "1519225421980-715cb0215aed",
    "1555244162-803834f70033",
    "1578985545062-69928b1d9587",
    "1555939594-58d7cb561ad1",
    "1512621776951-a57141f2eefd",
    "1476224203421-9ac39bcb3327",
  ].map((x) => "/" + x + ".jpg");
  const names = [
    "Wedding",
    "Corporate",
    "Birthday",
    "Outdoor",
    "Family",
    "Private dining",
  ];
  if (await categories.countDocuments()) return;
  const ids = [];
  for (const [i, name] of names.entries())
    ids.push(
      String(
        (
          await categories.insertOne({
            name,
            image: photos[i],
            description: name + " catering",
          })
        ).insertedId,
      ),
    );
  const offers = [
    ["Garden Lunch", 4, 350, 15, "Garden salad", "Mint lemonade"],
    ["Executive Lunch", 1, 650, 25, "Roast chicken", "Herbed rice"],
    ["Dinner for Friends", 5, 720, 10, "Tomato pasta", "Garlic bread"],
    ["Garden Wedding", 0, 980, 80, "Chicken roast", "Saffron pulao"],
    ["Birthday Brunch", 2, 460, 20, "Chocolate cake", "Chicken sliders"],
    ["Harvest Table", 4, 520, 25, "Seasonal greens", "Lemon rice"],
    ["Fire & Smoke", 3, 850, 30, "Grilled chicken", "Charred peppers"],
    ["Celebration Feast", 0, 1150, 50, "Mutton kacchi", "Shahi firni"],
  ];
  for (const [name, c, price, min, a, b] of offers)
    await packages.insertOne({
      name,
      category: ids[c],
      image: photos[c],
      price,
      min,
      description: a + " and " + b.toLowerCase() + " served family style.",
      extra: "Includes serving staff and tableware in Dhaka.",
      manager,
      visible: true,
      menu: [
        {
          name: a,
          category: c === 2 ? "Dessert" : "Main course",
          description: "House specialty prepared fresh on the event day.",
        },
        {
          name: b,
          category: b.includes("firni") ? "Dessert" : "Accompaniment",
          description: "Served individually for each guest.",
        },
      ],
    });
}
