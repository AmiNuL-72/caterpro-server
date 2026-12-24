import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
export function approval(b) {
  const d = new PDFDocument({
    size: "A4",
    margin: 48,
    info: { Title: "CaterPro | Approved booking" },
  });
  d.registerFont(
    "bn",
    fileURLToPath(
      import.meta
        .resolve("@fontsource/noto-sans-bengali/files/noto-sans-bengali-bengali-400-normal.woff"),
    ),
  );
  function line(value) {
    const runs =
      String(value).match(
        /[\u0980-\u09ff\u200c\u200d]+|[^\u0980-\u09ff\u200c\u200d]+/gu,
      ) || [];
    runs.forEach((run, i) =>
      d
        .font(/[\u0980-\u09ff]/u.test(run) ? "bn" : "Helvetica")
        .text(run, { continued: i < runs.length - 1 }),
    );
    d.moveDown(0.55);
  }
  d.fillColor("#124637").font("Helvetica-Bold").fontSize(26).text("CaterPro");
  d.fontSize(15).text("Approved booking  /  Fixed-price quotation").moveDown();
  d.fontSize(11).fillColor("#36544b");
  line("Booking ID   " + b._id);
  line(
    "Event date   " +
      b.date +
      "     |     " +
      b.status +
      "     |     Payment " +
      b.payment,
  );
  d.fillColor("#934200").fontSize(16);
  line(b.guests + " guests x BDT " + b.package.price + "   =   BDT " + b.total);
  d.fillColor("#153e33").fontSize(12);
  for (const [label, value] of [
    ["Package", b.package.name],
    ["Customer", b.name],
    ["Event", b.type],
    ["Venue", b.location],
  ])
    line(label + "   /   " + value);
  d.moveDown().font("Helvetica-Bold").text("Included menu").moveDown(0.5);
  for (const m of b.package.menu) line("• " + m.name);
  d.moveDown()
    .fontSize(10)
    .text("Fixed price. Full payment is due after service completion.");
  d.end();
  return d;
}
