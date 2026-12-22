import { decode } from "he";
import { extract, Job } from "../model";
const base = "https://api.smartrecruiters.com/v1/companies/BoschGroup/postings";
const clean = (v = "") =>
  decode(v.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
async function get(path: string) {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok) throw Error("Source unavailable");
  return response.json();
}
export async function boschJob(id: string): Promise<Job> {
  if (!/^\d+$/.test(id)) throw Error("Invalid posting");
  const j = await get("/" + id);
  if (
    j.location.country !== "at" ||
    !j.postingUrl.startsWith("https://jobs.smartrecruiters.com/")
  )
    throw Error("Outside search");
  const s = j.jobAd.sections;
  const text = [
    s.companyDescription,
    s.jobDescription,
    s.qualifications,
    s.additionalInformation,
  ]
    .map((x) => clean(x?.text))
    .filter(Boolean)
    .join("\n\n");
  return {
    title: j.name,
    company: "Bosch",
    id: "bosch" + id,
    url: j.postingUrl,
    city: j.location.city,
    type: /praktik|intern\b/i.test(j.name)
      ? "Internship"
      : /student/i.test(j.name)
        ? "Working student"
        : "Other",
    text,
    required: "",
    preferred: extract(clean(s.qualifications?.text)),
    fact: "",
    date: new Date().toISOString(),
    de: /\b(und|oder|deine|wir)\b/i.test(text),
  };
}
export async function linz() {
  const { content } = await get("?city=Linz&limit=20");
  const results = await Promise.allSettled(
    content
      .filter((x: any) => x.location.country === "at")
      .map((x: any) => boschJob(x.id)),
  );
  const jobs = results.flatMap((r) =>
    r.status === "fulfilled" ? [r.value] : [],
  );
  if (content.length && !jobs.length) throw Error("Feed unavailable");
  return jobs;
}
