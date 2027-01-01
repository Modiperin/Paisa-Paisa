import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { z } from "zod";
import { Router } from "express";
import { overview } from "./controller.js";
import { crud, name, list, one, models, uuid, write } from "../../db.js";
import { validate, ledger } from "./service.js";
export const split = Router(),
  groupPath = "/groups/:groupId";
for (const k of ["groups", "members", "expenses", "settlements"])
  crud(
    split,
    (k === "groups" ? "" : groupPath) + "/" + k,
    k,
    (...a) => validate(k, ...a),
    k !== "groups",
  );
split.get("/dashboard", overview);
const contacts = z.array(
  z.object({
    name,
    email: z.string().email().or(z.literal("")).default(""),
  }),
);
async function configuredContacts() {
  let source = process.env.SPLIT_CONTACTS_JSON;
  if (
    !source &&
    process.env.NODE_ENV !== "test" &&
    process.env.VERCEL !== "1"
  ) {
    const directory = basename(process.cwd()) === "server" ? "." : "server";
    try {
      source = await readFile(
        resolve(directory, ".env.split-contacts.json"),
        "utf8",
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  try {
    return contacts.parse(JSON.parse(source || "[]"));
  } catch {
    console.warn("Invalid split contacts configuration. Using saved members.");
    return [];
  }
}
split.get("/contacts", async (_, res) => {
  const [configured, owners, members] = await Promise.all([
    configuredContacts(),
    models.groups.distinct("me"),
    models.members
      .find({ archived: false }, "name email")
      .sort({ updatedAt: -1 })
      .lean<{ _id: string; name: string; email?: string }[]>(),
  ]);
  const self = new Set(owners);
  const saved = members
    .filter((m) => !self.has(m._id))
    .map((m) => ({
      name: m.name,
      email: m.email || "",
    }));
  const people = [...configured, ...saved];
  const withEmail = new Set(
    people.filter((p) => p.email).map((p) => p.name.toLowerCase()),
  );
  const seen = new Set<string>();
  res.json(
    people.filter(({ name, email }) => {
      if (!email && withEmail.has(name.toLowerCase())) return false;
      const key = email
        ? "email:" + email.toLowerCase()
        : "name:" + name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  );
});
split.get(
  [groupPath + "/balances", groupPath + "/suggested-settlements"],
  async (req, r) => {
    const d = await ledger(String(req.params.groupId));
    r.json(req.path.endsWith("balances") ? d.balances : d.suggestions);
  },
);
split.post(groupPath + "/duplicate", async (req, r) => {
  const id = uuid();
  await write("duplicate", id, async () => {
    const g = await one("groups", String(req.params.groupId));
    const members = await list("members", { groupId: g._id });
    const copies = members.map((m) => {
      const key = uuid();
      if (m._id === g.me) g.me = key;
      return {
        ...m,
        _id: key,
        groupId: id,
        createdAt: new Date(),
      };
    });
    await models.members.insertMany(copies);
    await models.groups.create({
      ...g,
      name: g.name.slice(0, 140) + " copy",
      _id: id,
      createdAt: new Date(),
    });
  });
  r.json({ _id: id });
});
