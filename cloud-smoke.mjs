import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const user = {
  id: randomUUID(),
  email: "pilot@example.org",
  role: "authenticated",
  aud: "authenticated",
  app_metadata: {},
  user_metadata: {},
};
const encode = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
const jwt = [
  encode({ alg: "HS256", typ: "JWT" }),
  encode({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 }),
  encode("test"),
].join(".");
let row, doc;
const mock = createServer(async (req, res) => {
  const body = [];
  for await (const chunk of req) body.push(chunk);
  const send = (v) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(v));
  };
  const path = req.url.split("?")[0];
  if (path === "/auth/v1/token")
    return send({
      access_token: jwt,
      token_type: "bearer",
      refresh_token: "mock-refresh",
      expires_in: 3600,
      user,
    });
  if (req.headers.authorization !== "Bearer " + jwt) {
    res.statusCode = 401;
    return send({ error: "unauthorized" });
  }
  if (path === "/auth/v1/user") return send(user);
  if (path === "/auth/v1/logout") return send({});
  if (path === "/rest/v1/pilot_members") return send([{ slot: 1 }]);
  if (path === "/rest/v1/pilot_workspaces") return send(row ? [row] : []);
  if (path === "/rest/v1/rpc/pilot_save") {
    const { expected, body: payload } = JSON.parse(Buffer.concat(body));
    row = { revision: expected + 1, payload };
    return send(row.revision);
  }
  if (path.startsWith("/storage/v1/object/pilot-documents/" + user.id + "/")) {
    doc = path.split("/").pop();
    return send({ Key: doc });
  }
  if (path === "/storage/v1/object/list/pilot-documents")
    return send([{ name: doc }]);
  res.statusCode = 404;
  send({ error: path });
});
mock.listen(0, "127.0.0.1");
await once(mock, "listening");
const env = {
  ...process.env,
  SUPABASE_URL: "http://127.0.0.1:" + mock.address().port,
  SUPABASE_PUBLISHABLE_KEY: "test-publishable",
  OPENAI_API_KEY: "",
  SUPABASE_SECRET_KEY: "",
};
const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0"],
  { env, stdio: ["ignore", "pipe", "inherit"] },
);
try {
  const url = await Promise.race([
    new Promise((resolve) =>
      app.stdout.on("data", (chunk) => {
        const m = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
        if (m) resolve(m[0]);
      }),
    ),
    delay(10000, null, { ref: false }),
  ]);
  assert.ok(url);
  let cookie = "";
  async function call(action, data = {}) {
    const res = await fetch(url + "/api", {
      method: "POST",
      headers: {
        "x-pilot": "1",
        origin: url,
        cookie,
        "content-type": "application/json",
      },
      body: JSON.stringify({ action, ...data }),
    });
    if (res.headers.getSetCookie().length)
      cookie = res.headers
        .getSetCookie()
        .map((c) => c.split(";")[0])
        .join("; ");
    if (!res.ok) throw Error(res.status + " " + (await res.text()));
    return action === "export" ? res.arrayBuffer() : res.json();
  }
  assert.equal((await call("load")).cloud, true);
  await call("login", { email: user.email, key: "test-only" });
  assert.ok(cookie);
  const { user: account, data, revision } = await call("load");
  assert.equal(account, user.id);
  data.profile.name = "Tester";
  await call("save", { account, data, revision });
  assert.equal((await call("load")).data.profile.name, "Tester");
  assert.ok(
    (
      await call("export", {
        account,
        text: "Test document",
        format: "pdf",
        archive: "Example",
      })
    ).byteLength > 500,
  );
  assert.ok(
    (await call("files", { account })).files[0].endsWith("Example.pdf"),
  );
  await call("logout", { account });
  assert.equal((await call("load")).user, "");
  console.log(
    "Production server passed mock Supabase login, persistence, file archive and logout",
  );
} finally {
  app.kill();
  mock.close();
}
