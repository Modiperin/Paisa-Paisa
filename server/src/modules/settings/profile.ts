import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import {
  model,
  models,
  name,
  note,
  id,
  amount,
  ensure,
  one,
  list,
  validators,
  write,
} from "../../db.js";
import { upi } from "../split/models.js";
model(
  "profile",
  "payment_profiles",
  z.object({
    name,
    upi,
    mode: z.enum(["Generated", "Static"]),
    image: id.or(z.literal("")).default(""),
    instructions: note,
    note,
  }),
);
model(
  "settings",
  "app_settings",
  z.object({ theme: z.enum(["dark", "light"]) }),
);
model(
  "files",
  "attachments",
  z.object({
    mime: z.enum(["image/png", "image/jpeg"]),
    content: z.string().base64(),
  }),
);
const limit =
  Math.min(8, Number(process.env.MAX_UPLOAD_SIZE_MB || 5)) * 1048576;
export function checkFile(content: string, mime: string) {
  const b = Buffer.from(content, "base64");
  ensure(
    b.length > 24 &&
      b.length <= limit &&
      (mime === "image/png"
        ? b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a" &&
          b.subarray(-8).toString("hex") === "49454e44ae426082"
        : b.subarray(0, 3).toString("hex") === "ffd8ff" &&
          b.subarray(-2).toString("hex") === "ffd9"),
    "Upload a valid PNG or JPEG within the size limit",
  );
}
export const settings = Router();
settings.post(
  "/files",
  multer({ limits: { fileSize: limit, files: 1 } }).single("file"),
  async (req, r) => {
    ensure(req.file, "Choose an image");
    const data = validators.files.parse({
      mime: req.file.mimetype,
      content: req.file.buffer.toString("base64"),
    });
    checkFile(data.content, data.mime);
    const file = await models.files.create(data);
    r.json({ _id: file._id });
  },
);
settings.get("/files/:id", async (req, r) => {
  const file = await one("files", req.params.id);
  r.type(file.mime).send(Buffer.from(file.content, "base64"));
});
for (const k of ["settings", "profile"]) {
  const path = k === "settings" ? "/" : "/payment-profile";
  settings.get(path, async (_, r) => {
    r.json((await list(k))[0] || {});
  });
  settings.patch(path, async (req, r) => {
    const data = validators[k].parse(req.body);
    if (data.mode === "Static") {
      ensure(data.image, "Upload your QR image");
      await one("files", data.image);
    }
    r.json(
      await write("update", k, () =>
        models[k]
          .findOneAndUpdate({}, data, { new: true, upsert: true })
          .exec(),
      ),
    );
  });
}
export async function qr(n: number, profile?: Record<string, any>) {
  const p = profile ?? (await list("profile"))[0];
  ensure(p?.upi, "Set your UPI ID in payment settings");
  const uri =
    "upi://pay?" +
    new URLSearchParams({
      pa: p.upi,
      pn: p.name,
      am: (n / 100).toFixed(2),
      cu: "INR",
      tn: p.note || "Settlement",
    })
      .toString()
      .replaceAll("+", "%20");
  const file =
    (profile && p.image) || p.mode === "Static"
      ? await one("files", p.image)
      : {
          mime: "image/png",
          content: await (
            await import("qrcode")
          ).default
            .toDataURL(uri)
            .then((x) => x.split(",")[1]),
        };
  return {
    uri,
    image: "data:" + file.mime + ";base64," + file.content,
    upi: p.upi,
    instructions: p.instructions,
    name: p.name,
  };
}
settings.post("/payment-profile/qr", async (req, r) => {
  r.json(await qr(amount.parse(req.body.amount)));
});
