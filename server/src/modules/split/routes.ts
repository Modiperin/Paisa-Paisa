import { Router } from "express";
import { overview } from "./controller.js";
import { crud, list, one, models, uuid, write } from "../../db.js";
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
    for (const m of await list("members", { groupId: g._id })) {
      const key = uuid();
      if (m._id === g.me) g.me = key;
      await models.members.create({
        ...m,
        _id: key,
        groupId: id,
        createdAt: new Date(),
      });
    }
    await models.groups.create({
      ...g,
      name: g.name.slice(0, 140) + " copy",
      _id: id,
      createdAt: new Date(),
    });
  });
  r.json({ _id: id });
});
