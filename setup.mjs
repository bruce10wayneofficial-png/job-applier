import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
writeFileSync(
  ".env.local",
  ["A", "B"]
    .map((i) => "PILOT_" + i + "=" + randomBytes(32).toString("hex"))
    .join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Two private sign-in keys saved in .env.local. Keep each key private.",
);
