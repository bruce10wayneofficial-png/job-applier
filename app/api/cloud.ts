import { createServerClient } from "@supabase/ssr";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { empty, Data } from "../model";
const url = () =>
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = () =>
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export function cloudEnabled() {
  return !!(
    url() ||
    key() ||
    process.env.VERCEL ||
    process.env.SUPABASE_SECRET_KEY
  );
}
export function configured() {
  return !!(url() && key());
}
export async function connect() {
  const jar = await cookies();
  return createServerClient(url()!, key()!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values)
          jar.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            secure:
              process.env.NODE_ENV === "production" || !!process.env.VERCEL,
          });
      },
    },
  });
}
export function billing() {
  if (!process.env.SUPABASE_SECRET_KEY)
    throw Error("Missing billing configuration");
  return createClient(url()!, process.env.SUPABASE_SECRET_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
export async function workspace(db: SupabaseClient) {
  const { data, error } = await db
    .from("pilot_workspaces")
    .select("payload,revision")
    .maybeSingle();
  if (error) throw error;
  return {
    data: (data?.payload || empty()) as Data,
    revision: data?.revision || 0,
  };
}
const mime = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};
export function vault(db: SupabaseClient, user: string) {
  const storage = db.storage.from("pilot-documents");
  const path = (name: string) => {
    if (!/^[a-zA-Z0-9._-]+\.(pdf|docx|txt)$/i.test(name))
      throw Error("Invalid document");
    return user + "/" + name;
  };
  async function list() {
    const files: string[] = [];
    while (true) {
      const { data, error } = await storage.list(user, {
        limit: 100,
        offset: files.length,
        sortBy: { column: "created_at", order: "desc" },
      });
      if (error) throw error;
      files.push(...data.map((x) => x.name));
      if (data.length < 100) return files;
    }
  }
  return {
    list,
    async upload(name: string, bytes: Buffer) {
      const ext = name.split(".").pop()!.toLowerCase() as keyof typeof mime;
      const safe =
        randomUUID() +
        "-" +
        name
          .slice(0, name.lastIndexOf("."))
          .replace(/[^a-zA-Z0-9_-]/g, "_")
          .slice(0, 90) +
        "." +
        ext;
      const { error } = await storage.upload(path(safe), bytes, {
        contentType: mime[ext],
        upsert: false,
      });
      if (error) throw error;
      return safe;
    },
    async download(name: string) {
      const { data, error } = await storage.download(path(name));
      if (error) throw error;
      return new Response(data, {
        headers: {
          "Content-Disposition": "attachment",
          "Cache-Control": "private, no-store",
        },
      });
    },
    async remove(names: string[]) {
      for (let i = 0; i < names.length; i += 100) {
        const { error } = await storage.remove(
          names.slice(i, i + 100).map(path),
        );
        if (error) throw error;
      }
    },
  };
}
