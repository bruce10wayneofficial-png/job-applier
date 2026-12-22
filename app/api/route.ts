import { cloudEnabled, configured, connect, workspace, vault } from "./cloud";
import { totals } from "./budget";
export const runtime = "nodejs";
export const maxDuration = 60;
import { generate } from "./ai";
import { linz, boschJob } from "./bosch";
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import { decode } from "he";
import { z } from "zod";
import mammoth from "mammoth";
import { empty, fields, extract, Job } from "../model";
import { readPDF, render } from "./documents";
const json = (value: unknown, init?: ResponseInit) =>
  NextResponse.json(value, {
    ...init,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) => json({ error }, { status });
const sessions = new Map<string, { user: string; until: number }>();
const job = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string(),
  city: z.string(),
  type: z.string(),
  text: z.string(),
  url: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]),
  fact: z.string(),
  required: z.string(),
  preferred: z.string(),
  date: z.iso.datetime({ offset: true }),
  de: z.boolean(),
  saved: z.boolean().optional(),
  stage: z.string().optional(),
  cv: z.string().optional(),
  letter: z.string().optional(),
  notes: z.string().optional(),
  submitted: z.string().optional(),
  checks: z.boolean().optional(),
});
const schema = z.object({
  jobs: z.array(job),
  profile: z.record(
    z.enum(Object.keys(fields) as [string, ...string[]]),
    z.string(),
  ),
  watch: z.array(z.string()),
});
async function board(company: string) {
  const slug = company.toLowerCase();
  const res = await fetch(
    "https://boards-api.greenhouse.io/v1/boards/" + slug + "/jobs?content=true",
    { signal: AbortSignal.timeout(12000), cache: "no-store" },
  );
  if (!res.ok) throw Error("Feed unavailable");
  const { jobs } = await res.json();
  return jobs
    .filter((j: any) =>
      /Austria|Vienna|Linz|Graz|Wien|Salzburg|Hagenberg|Innsbruck/i.test(
        j.location.name,
      ),
    )
    .map((j: any) => {
      const text = decode(decode(j.content).replace(/<[^>]*>/g, " "))
        .replace(/\s+/g, " ")
        .slice(0, 16000);
      return job.parse({
        id: slug + j.id,
        title: j.title,
        company,
        city: j.location.name,
        type: /intern\b|praktikum/i.test(j.title)
          ? "Internship"
          : /student/i.test(j.title)
            ? "Working student"
            : "Other",
        text,
        url: j.absolute_url,
        fact: "",
        required: "",
        preferred: extract(text),
        date: new Date().toISOString(),
        de: /\b(und|oder|deine|wir)\b/i.test(text),
      });
    });
}
export async function POST(req: NextRequest) {
  if (
    req.headers.get("x-pilot") !== "1" ||
    (req.headers.get("origin") &&
      new URL(req.headers.get("origin")!).host !== req.headers.get("host"))
  )
    return fail("Invalid origin", 403);
  if (Number(req.headers.get("content-length")) > 4200000)
    return fail("4 MB maximum");
  const cloud = cloudEnabled();
  if (cloud && !configured())
    return fail("Configure both Supabase URL and publishable key.", 503);
  try {
    const db = cloud ? await connect() : null;
    const multipart = req.headers.get("content-type")?.includes("multipart");
    const {
      action,
      key,
      email,
      data,
      format,
      text,
      id,
      account,
      task,
      revision,
      archive,
    } = multipart ? { action: "upload" } : await req.json();
    const token = req.cookies.get("pilot")?.value || "";
    const session = sessions.get(token);
    let user = session && session.until > Date.now() ? session.user : "";
    if (db) {
      if (action === "login") {
        if (typeof email !== "string" || typeof key !== "string")
          return fail("Email and password required");
        const { error } = await db.auth.signInWithPassword({
          email,
          password: key,
        });
        if (error) return fail("Invalid email or password.", 401);
      }
      const { data: auth } = await db.auth.getUser();
      if (!auth.user)
        return action === "load"
          ? json({ cloud: true, user: "" })
          : fail("Sign in to your private workspace.", 401);
      user = auth.user.id;
      const member = await db
        .from("pilot_members")
        .select("slot")
        .eq("user_id", user)
        .maybeSingle();
      if (member.error)
        return fail("Check Supabase migration and permissions.", 503);
      if (!member.data) {
        await db.auth.signOut({ scope: "local" });
        return fail("Account has no workspace membership.", 403);
      }
      if (action === "login") return json({ ok: true });
      if (action === "load")
        return json({
          user,
          cloud: true,
          email: auth.user.email,
          ...(await workspace(db)),
          ai: !!process.env.OPENAI_API_KEY && !!process.env.SUPABASE_SECRET_KEY,
        });
      if (!multipart && account !== user)
        return fail("Account changed. Reload this tab.", 409);
      if (action === "logout") {
        const { error } = await db.auth.signOut({ scope: "local" });
        if (error) throw error;
        return json({ ok: true });
      }
    }
    const file = ".private/" + user + ".json";
    const files = db ? vault(db, user) : null;
    if (files && action === "files") return json({ files: await files.list() });
    if (files && action === "download") return await files.download(id);
    if (files && action === "remove") {
      await files.remove([id]);
      return json({ ok: true });
    }
    if (multipart) {
      const form = await req.formData();
      if (db && form.get("account") !== user)
        return fail("Account changed. Reload this tab.", 409);
      const f = form.get("file");
      if (!(f instanceof File) || f.size > 4000000)
        return fail("Choose a file up to 4 MB");
      const buffer = Buffer.from(await f.arrayBuffer());
      const text = /\.pdf$/i.test(f.name)
        ? await readPDF(buffer)
        : /\.docx$/i.test(f.name)
          ? (await mammoth.extractRawText({ buffer })).value
          : /\.txt$/i.test(f.name)
            ? buffer.toString()
            : "";
      if (text.trim() && files && form.get("archive") === "yes")
        await files.upload(f.name, buffer);
      return text.trim()
        ? json({ text: text.slice(0, 30000) })
        : fail("No readable text. Use a text-based PDF, DOCX or TXT.");
    }

    if (action === "login") {
      const account = ["A", "B"].find((k) => {
        const secret = process.env["PILOT_" + k];
        return (
          secret &&
          secret.length >= 32 &&
          typeof key === "string" &&
          Buffer.byteLength(key) === Buffer.byteLength(secret) &&
          timingSafeEqual(Buffer.from(key), Buffer.from(secret))
        );
      });
      if (!account) return fail("Invalid access key");
      const sid = randomBytes(32).toString("hex");
      sessions.set(sid, { user: account, until: Date.now() + 86400000 });
      const r = json({ ok: true });
      r.cookies.set("pilot", sid, {
        httpOnly: true,
        sameSite: "strict",
        maxAge: 86400,
        secure: req.nextUrl.protocol === "https:",
      });
      return r;
    }
    if (action === "load")
      return json({
        user,
        data: user
          ? existsSync(file)
            ? JSON.parse(readFileSync(file, "utf8"))
            : empty()
          : null,
        ai: !!user && !!process.env.OPENAI_API_KEY,
      });
    if (["save", "delete", "ai", "logout"].includes(action) && user !== account)
      return fail("Account changed. Reload this tab.", 409);
    if (action === "logout") {
      sessions.delete(token);
      const r = json({ ok: true });
      r.cookies.delete("pilot");
      return r;
    }
    if (action === "lookup") {
      const url = new URL(text);
      const parts = url.pathname.split("/");
      if (
        url.hostname === "jobs.smartrecruiters.com" &&
        parts[1] === "BoschGroup"
      )
        return json({ job: await boschJob(parts[2].split("-")[0]) });
      if (
        [
          "job-boards.eu.greenhouse.io",
          "boards.greenhouse.io",
          "job-boards.greenhouse.io",
          "www.gostudent.org",
        ].includes(url.hostname)
      ) {
        const company =
          url.hostname === "www.gostudent.org"
            ? "GoStudent"
            : ["Bitpanda", "GoStudent"].find(
                (x) => x.toLowerCase() === parts[1],
              );
        const num = url.searchParams.get("gh_jid") || parts.at(-1);
        if (company) {
          const listing = (await board(company)).find(
            (x: Job) => x.id === company.toLowerCase() + num,
          );
          if (listing) return json({ job: listing });
        }
      }
      return fail(
        "Unsupported or inactive listing. Paste the description instead.",
      );
    }
    if (action === "discover") {
      const results = await Promise.allSettled([
        linz(),
        board("Bitpanda"),
        board("GoStudent"),
      ]);
      const jobs = results.flatMap((r) =>
        r.status === "fulfilled" ? r.value : [],
      );
      return results.every((r) => r.status === "rejected")
        ? fail("Feeds unavailable. Check network access or import a listing.")
        : json({ jobs, partial: results.some((r) => r.status === "rejected") });
    }
    if (
      action === "export" &&
      typeof text === "string" &&
      text.trim() &&
      text.length <= 30000
    ) {
      const pdf = format === "pdf";
      const bytes = await render(text, pdf);
      if (files && archive)
        await files.upload(
          String(archive) + "." + (pdf ? "pdf" : "docx"),
          bytes,
        );
      return new Response(new Uint8Array(bytes), {
        headers: {
          "Content-Type": pdf
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Cache-Control": "no-store",
        },
      });
    }
    if (!user) return fail("Sign in again to save changes.", 401);
    if (action === "usage" && user === account)
      return json(await totals(cloud));
    if (db && (action === "save" || action === "delete")) {
      if (!Number.isSafeInteger(revision))
        return fail("Reload this workspace.", 409);
      const valid = schema.safeParse(data);
      if (action === "save" && !valid.success)
        return fail("Check listing fields and source URL.");
      const result = await db.rpc("pilot_save", {
        expected: revision,
        body: action === "delete" ? null : valid.data,
      });
      if (result.error)
        return result.error.code === "P0002"
          ? fail(
              "Workspace changed elsewhere. Export edits before reloading.",
              409,
            )
          : fail("Database write failed.", 500);
      if (action === "delete" && files) {
        await files.remove(await files.list());
        await db.auth.signOut({ scope: "local" });
      }
      return json({ revision: result.data });
    }
    if (action === "delete") {
      if (existsSync(file)) unlinkSync(file);
      for (const [k, v] of sessions) if (v.user === user) sessions.delete(k);
      return json({ ok: true });
    }
    if (action === "save") {
      const valid = schema.safeParse(data);
      if (!valid.success) return fail("Check listing fields and source URL.");
      mkdirSync(".private", { recursive: true, mode: 0o700 });
      writeFileSync(file + ".tmp", JSON.stringify(valid.data), { mode: 0o600 });
      renameSync(file + ".tmp", file);
      return json({ ok: true });
    }
    if (action === "ai" && process.env.OPENAI_API_KEY) {
      try {
        return json(
          await generate(
            db
              ? (await workspace(db)).data
              : existsSync(file)
                ? JSON.parse(readFileSync(file, "utf8"))
                : empty(),
            id,
            task,
            text,
            db ? user : undefined,
          ),
        );
      } catch (e) {
        return fail(
          e instanceof Error && e.message.startsWith("Monthly")
            ? e.message
            : "OpenAI request failed. Check your model and billing settings.",
        );
      }
    }
    return fail("Action unavailable");
  } catch (e) {
    return fail(
      e instanceof Error && e.message.startsWith("Text recovery")
        ? e.message
        : "Could not process this request. Check the file or connection.",
    );
  }
}
