import { billing } from "./cloud";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
export function limits() {
  const requests = Number(process.env.PILOT_MONTHLY_REQUESTS || 40);
  const cap = Math.floor(Number(process.env.PILOT_MONTHLY_EUR || 10) * 1e6);
  const input = Number(process.env.PILOT_INPUT_EUR_PER_MILLION || 1);
  const output = Number(process.env.PILOT_OUTPUT_EUR_PER_MILLION || 4);
  if (
    ![requests, cap].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    requests > 2147483647 ||
    ![input, output].every((n) => Number.isFinite(n) && n > 0 && n < 1e6)
  )
    throw Error("Monthly budget configuration invalid.");
  return { requests, cap, input, output };
}
function local() {
  const file =
    ".private/usage-" + new Date().toISOString().slice(0, 7) + ".json";
  const read = () =>
    existsSync(file)
      ? JSON.parse(readFileSync(file, "utf8"))
      : { requests: 0, input: 0, output: 0, micro: 0, pending: 0 };
  const write = (u: any) => {
    mkdirSync(".private", { recursive: true, mode: 0o700 });
    writeFileSync(file, JSON.stringify(u), { mode: 0o600 });
  };
  return { read, write };
}
export async function totals(cloud: boolean) {
  const config = limits();
  if (cloud) {
    const { data, error } = await billing().rpc("pilot_totals");
    if (error) throw error;
    return { ...data, config };
  }
  const u = local().read();
  return {
    config,
    requests: u.requests,
    micro:
      u.micro ?? Math.ceil(u.input * config.input + u.output * config.output),
    tokens: u.input + u.output,
    pending: u.pending || 0,
  };
}
export async function reserve(
  user: string | undefined,
  task: string,
  model: string,
  bytes: number,
) {
  const cfg = limits();
  const cost = (n: number, m: number) =>
    Math.ceil(n * cfg.input + m * cfg.output);
  const amount = cost(bytes + 2048, 1000);
  const denied = () =>
    Error("Monthly AI request or estimated spending limit reached.");
  let settle: (n: number, m: number) => Promise<void>;
  if (user) {
    const db = billing();
    const { data: rid, error } = await db.rpc("pilot_reserve", {
      owner_id: user,
      operation: task,
      engine: model,
      amount,
      cap: cfg.cap,
      request_cap: cfg.requests,
    });
    if (error) throw error;
    if (!rid) throw denied();
    settle = async (n, m) => {
      const { error } = await db.rpc("pilot_settle", {
        rid,
        n_in: n,
        n_out: m,
        amount: cost(n, m),
      });
      if (error) throw error;
    };
  } else {
    const { read, write } = local(),
      u = read();
    u.micro ??= cost(u.input, u.output);
    if (u.requests >= cfg.requests || u.micro + amount > cfg.cap)
      throw denied();
    u.micro += amount;
    u.requests++;
    u.pending = (u.pending || 0) + 1;
    write(u);
    settle = async (n, m) => {
      const v = read();
      v.input += n;
      v.output += m;
      v.micro += cost(n, m) - amount;
      v.pending--;
      write(v);
    };
  }
  return async (tokens: any) => {
    const n = tokens?.input_tokens,
      m = tokens?.output_tokens;
    if ([n, m].every((i) => Number.isSafeInteger(i) && i >= 0))
      await settle(n, m);
  };
}
