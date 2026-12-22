import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { empty } from "./app/model";
import { POST } from "./app/api/route";
test("private storage, cross-tab guard and session invalidation", async () => {
  const cwd = process.cwd();
  process.chdir(mkdtempSync(tmpdir() + "/pilot-test-"));
  try {
    const keyA = (process.env.PILOT_A = randomUUID()),
      keyB = (process.env.PILOT_B = randomUUID());
    const call = (action: string, cookie = "", data = {}) =>
      POST(
        new NextRequest("http://localhost/api", {
          method: "POST",
          headers: { cookie, "x-pilot": "1" },
          body: JSON.stringify({ action, ...data }),
        }),
      );
    const login = async (key: string) =>
      (await call("login", "", { key })).headers
        .get("set-cookie")!
        .split(";")[0];
    const a = await login(keyA),
      b = await login(keyB);
    const data = empty();
    data.profile.name = "Only A";
    assert.equal((await call("save", a, { data, account: "A" })).status, 200);
    assert.equal((await call("save", b, { data, account: "A" })).status, 409);
    assert.equal(
      (await (await call("load", a)).json()).data.profile.name,
      "Only A",
    );
    assert.equal((await (await call("load", b)).json()).data.profile.name, "");
    assert.equal((await call("delete", a, { account: "A" })).status, 200);
    assert.equal((await (await call("load", a)).json()).data, null);
  } finally {
    process.chdir(cwd);
  }
});
