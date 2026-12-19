import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
if (!process.stdin.isTTY) throw Error("Run setup from an interactive terminal");
const terminal = createInterface({
  input: process.stdin,
  terminal: true,
  output: new Writable({
    write(chunk, encoding, done) {
      done();
    },
  }),
});
try {
  console.log(
    "Choose your local password (hidden, 8 characters minimum, 72 UTF-8 bytes maximum)",
  );
  const password = await terminal.question("");
  if (password.length < 8 || Buffer.byteLength(password) > 72)
    throw Error("Invalid length");
  console.log("Repeat password");
  if ((await terminal.question("")) !== password)
    throw Error("Passwords differ");
  const hash = await bcrypt.hash(password, 12);
  const env = (await readFile("server/.env.example", "utf8"))
    .replace("APP_PASSWORD_HASH=", () => "APP_PASSWORD_HASH=" + hash)
    .replace("JWT_SECRET=", "JWT_SECRET=" + randomBytes(48).toString("hex"));
  await writeFile("server/.env", env, { flag: "wx", mode: 0o600 });
  console.log("Created server/.env with a bcrypt hash and random JWT secret.");
} finally {
  terminal.close();
}
