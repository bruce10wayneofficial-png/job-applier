"use client";
import { useEffect, useState, useRef, ReactNode } from "react";
import {
  LayoutDashboard,
  Compass,
  Bookmark,
  BriefcaseBusiness,
  ClipboardCheck,
  Files,
  UserRound,
  Building2,
  ChartNoAxesCombined,
  Settings,
  PanelLeft,
  CalendarDays,
  Bell,
  Plus,
  ArrowRight,
  ArrowUpRight,
  MapPin,
  Search,
  Sparkles,
  Send,
  ChevronRight,
  ChevronDown,
  X,
  Upload,
  Download,
  Check,
  MessagesSquare,
  ScanSearch,
  Globe2,
  ExternalLink,
} from "lucide-react";
import {
  demo,
  empty,
  fields,
  Data,
  Profile,
  Job,
  match,
  docs,
  stages,
  extract,
  split,
} from "./model";
const pages = [
  "Dashboard",
  "Discover jobs",
  "Saved jobs",
  "Applications",
  "Review queue",
  "Documents",
  "My profile",
  "Companies",
  "Career insights",
  "Settings",
];
const icons = [
  LayoutDashboard,
  Compass,
  Bookmark,
  BriefcaseBusiness,
  ClipboardCheck,
  Files,
  UserRound,
  Building2,
  ChartNoAxesCombined,
  Settings,
];
const colors = [
  "#97abbd",
  "#f2af49",
  "#4285eb",
  "#18b39c",
  "#9264dd",
  "#e37779",
];
async function api(action: string, params: any = {}) {
  const res = await fetch("/api", {
    method: "POST",
    headers: {
      "x-pilot": "1",
      ...(params instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body:
      params instanceof FormData
        ? params
        : JSON.stringify({ action, ...params }),
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => ({}))).error ||
        "Request failed. Check file size and connection.",
    );
  return action === "export" || action === "download" ? res.blob() : res.json();
}
function download(file: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function Logo({ company: c }: { company: string }) {
  return (
    <span
      className="logo"
      style={{
        color:
          (
            {
              Tractive: "#116cef",
              Bosch: "#db192c",
              Fabasoft: "#145bc4",
              KEBA: "#00924e",
              Siemens: "#008989",
            } as any
          )[c] || "#156765",
      }}
    >
      {c === "Dynatrace" ? (
        <svg width="32" height="32" viewBox="0 0 32 32">
          <path fill="#79bd22" d="M4 5L25 1l4 6-21 5z" />
          <path fill="#16a8dc" d="M4 5l6 5-2 17-6-4z" />
          <path fill="#7540a5" d="M2 23l21 2 5 6-20-2z" />
          <path fill="#139ed3" d="M25 1l6 6-3 24-6-7z" />
        </svg>
      ) : c === "Tractive" ? (
        <MapPin strokeWidth={3} size={29} />
      ) : c === "Bosch" ? (
        "Ⓗ"
      ) : c === "KEBA" ? (
        "K"
      ) : (
        c[0]?.toUpperCase()
      )}
    </span>
  );
}
function age(j: Job) {
  const h = Math.max(
    0,
    Math.floor((Date.now() - Date.parse(j.date)) / 3600000),
  );
  return h < 1
    ? "Just now"
    : h < 24
      ? h + "h ago"
      : Math.floor(h / 24) + "d ago";
}
function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
export default function App() {
  const [data, set] = useState<Data>(empty),
    [user, setUser] = useState(""),
    [ai, setAi] = useState(false),
    [ready, readySet] = useState(false);
  const [page, P] = useState(0),
    [modal, M] = useState(""),
    [mobile, toggle] = useState(false),
    [q, Q] = useState(""),
    [filter, F] = useState(""),
    [id, I] = useState(""),
    [msg, T] = useState(""),
    [busy, B] = useState(false);
  const [profile, A] = useState<Profile>(data.profile),
    [raw, R] = useState(""),
    [draft, D] = useState<Job>(),
    [tab, H] = useState("Overview"),
    [template, L] = useState("Student");
  const [cloud, C] = useState(false),
    [email, E] = useState(""),
    [files, V] = useState<string[]>([]),
    [usage, U] = useState<any>(),
    [archive, storeFile] = useState(true);
  const version = useRef(0);
  useEffect(() => {
    if (page === 5 && cloud && user)
      api("files", { account: user })
        .then((r) => V(r.files))
        .catch((e) => toast(e.message));
    if (page === 9 && user && (!cloud || ai))
      api("usage", { account: user })
        .then(U)
        .catch((e) => toast(e.message));
  }, [page, user, cloud, ai]);
  const timer = useRef<any>(null);
  function toast(s: string) {
    T(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => T(""), 4800);
  }
  async function run(fn: () => Promise<void>) {
    B(true);
    try {
      await fn();
    } catch (e: any) {
      toast(e.message || "Try again");
    } finally {
      B(false);
    }
  }
  async function load() {
    const res = await api("load");
    C(!!res.cloud);
    E(res.email || "");
    version.current = res.revision || 0;
    setUser(res.user);
    setAi(res.ai);
    const d =
      res.data ||
      (res.cloud ? empty() : null) ||
      JSON.parse(sessionStorage.getItem("pilotDemo") || "null") ||
      demo();
    set(d);
    A(d.profile);
    readySet(true);
  }
  useEffect(() => {
    run(load);
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        M("");
        toggle(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const { jobs, profile: p, watch } = data;
  const queue = useRef(Promise.resolve());
  const pending = useRef(0);
  const [sync, status] = useState("");
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current || sync === "Unsaved") {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sync]);
  function save(next: Data) {
    set(next);
    if (!user) {
      try {
        sessionStorage.setItem("pilotDemo", JSON.stringify(next));
      } catch {
        toast("Demo storage full. Changes are temporary.");
      }
      return;
    }
    const revision = ++pending.current;
    status("Saving…");
    queue.current = queue.current.then(async () => {
      if (revision !== pending.current) return;
      try {
        const result = await api("save", {
          data: next,
          account: user,
          revision: version.current,
        });
        version.current = result.revision || 0;
        if (revision === pending.current) status("Saved");
      } catch (e: any) {
        status("Unsaved");
        toast("Unsaved · " + e.message);
      } finally {
        if (revision === pending.current) pending.current = 0;
      }
    });
  }
  const update = (j: Job) =>
    save({ ...data, jobs: jobs.map((x) => (x.id === j.id ? j : x)) });
  function go(n: number, f = "") {
    P(n);
    F(f);
    Q("");
    M("");
    toggle(false);
    A(data.profile);
    R("");
    window.scrollTo(0, 0);
  }
  function open(j: Job, t = "Overview") {
    I(j.id);
    H(t);
    M("job");
    L("Student");
  }
  const current = jobs.find((j) => j.id === id);
  const apps = jobs.filter((j) => j.stage),
    saved = jobs.filter((j) => j.saved),
    review = apps.filter((j) => j.stage === "In review");
  const ranked = jobs
    .filter((j) => !j.stage)
    .sort((a, b) => match(b, p).score - match(a, p).score);
  const strong = ranked.filter((j) => match(j, p).score >= 80);
  const counts = stages.map((s) => apps.filter((j) => j.stage === s).length);
  const metrics = [
    ["Discovered jobs", jobs, ScanSearch, 1, ""],
    ["Strong matches", strong, Sparkles, 1, "80%+ match"],
    ["Applications", apps, Send, 3, ""],
    [
      "Interviews",
      apps.filter((j) => j.stage === "Interview"),
      MessagesSquare,
      3,
      "Interview",
    ],
  ] as const;
  const active =
    page === 1 ? jobs : page === 2 ? saved : page === 4 ? review : apps;
  const filtered = active
    .filter(
      (j) =>
        (!filter ||
          (filter === "80%+ match" && strong.includes(j)) ||
          j.stage === filter ||
          j.type === filter ||
          (filter === "Watchlist" && watch.includes(j.company))) &&
        [j.company, j.city, j.title, j.text, j.required, j.preferred]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => match(b, p).score - match(a, p).score);
  function nav(n: number) {
    const Icon = icons[n];
    return (
      <button
        key={n}
        className={"nav " + (page === n ? "selected" : "")}
        onClick={() => go(n)}
      >
        <Icon />
        {pages[n]}
        {n === 4 && review.length > 0 && <b>{review.length}</b>}
      </button>
    );
  }
  function row(j: Job) {
    const m = match(j, p);
    return (
      <div className="job" key={j.id}>
        <button
          className="open"
          onClick={() => open(j, page === 5 ? "CV" : "Overview")}
        >
          <Logo company={j.company} />
          <span className="grow">
            <strong>{j.title}</strong>
            <small>
              {j.company} <i>·</i> {j.city} <i>·</i> {j.type}
            </small>
          </span>
          {j.stage ? (
            <span
              className="pill"
              style={{ color: colors[stages.indexOf(j.stage)] }}
            >
              {j.stage}
            </span>
          ) : (
            <span className={"pill " + (m.score < 80 ? "neutral" : "")}>
              {m.score}% match
            </span>
          )}
          <small className="age">{age(j)}</small>
        </button>
        <button
          className={"icon " + (j.saved ? "marked" : "")}
          aria-label={j.saved ? "Remove bookmark" : "Save job"}
          onClick={() => update({ ...j, saved: !j.saved })}
        >
          <Bookmark fill={j.saved ? "currentColor" : "none"} />
        </button>
      </div>
    );
  }
  function listing(j: Job) {
    D(j);
    M("import");
  }
  const fresh = () =>
    listing({
      title: "",
      company: "",
      city: "Linz",
      type: "Internship",
      text: "",
      required: "",
      preferred: "",
      url: "",
      fact: "",
      date: new Date().toISOString(),
      de: false,
      id: crypto.randomUUID(),
    });
  function discover() {
    run(async () => {
      const res = await api("discover", { account: user });
      const added: Job[] = res.jobs.filter(
        (j: Job) => !jobs.some((x) => x.id === j.id || x.url === j.url),
      );
      save({ ...data, jobs: [...added, ...jobs] });
      go(1);
      toast(
        added.length +
          " new Austrian jobs" +
          (res.partial ? " · Some sources unavailable" : ""),
      );
    });
  }
  function prepare(j: Job) {
    if (
      !p.name ||
      !p.source ||
      !p.contact ||
      !(p.projects || p.experience || p.education)
    ) {
      toast("Confirm your contact details, evidence and background first.");
      go(6);
      return;
    }
    update({ ...j, ...docs(j, p, template), stage: j.stage || "Draft" });
    H("CV");
  }
  const initials = (p.name || "Private User")
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("");
  if (!ready)
    return (
      <main style={{ padding: 60 }}>
        {msg || "Opening ApplyPilot…"}
        {!busy && <button onClick={() => run(load)}>Retry</button>}
      </main>
    );
  if (cloud && !user)
    return (
      <div className="signin">
        <section className="pad stack">
          <div className="brand">
            <span>
              <Send size={23} />
            </span>
            ApplyPilot <em>AI</em>
          </div>
          <h1>Sign in</h1>
          <p>Use your invited account to open your private workspace.</p>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(async () => {
                await api("login", {
                  email: f.get("email"),
                  key: f.get("password"),
                });
                location.reload();
              });
            }}
          >
            <label>
              Email
              <input type="email" autoComplete="email" name="email" required />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                name="password"
                required
              />
            </label>
            {msg && (
              <p role="alert" className="warning">
                {msg}
              </p>
            )}
            <button disabled={busy} className="primary">
              Sign in <ArrowRight />
            </button>
          </form>
        </section>
      </div>
    );
  return (
    <div className={mobile ? "shell flip" : "shell"}>
      {mobile && <div className="shade" onClick={() => toggle(false)} />}
      <aside>
        <div className="brand">
          <span>
            <Send size={23} strokeWidth={2.2} />
          </span>
          ApplyPilot <em>AI</em>
        </div>
        <div className="label">Workspace</div>
        {[0, 1, 2, 3, 4].map(nav)}
        <div className="label">Career tools</div>
        {[5, 6, 7, 8].map(nav)}
        <div className="bottom">
          {nav(9)}
          <button className="account" onClick={() => go(9)}>
            <span className="avatar">{initials}</span>
            <span className="grow">
              <strong>{p.name || "Private user"}</strong>
              <small>{user ? "Private workspace" : "Demo workspace"}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="icon"
            aria-label="Toggle navigation"
            onClick={() => toggle(!mobile)}
          >
            <PanelLeft />
          </button>
          <div className="divider" />
          <strong>{pages[page]}</strong>
          <span className="spacer" />
          {user && sync && <small>{sync}</small>}
          <span className="date">
            <CalendarDays />
            {new Date().toLocaleDateString("en-GB", {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "Europe/Vienna",
            })}
          </span>
          <button
            aria-label="Notifications"
            className="icon bell"
            onClick={() => M("alerts")}
          >
            <Bell />
            {!!review.length && <u />}
          </button>
          <button className="primary" onClick={fresh}>
            <Plus />
            Add job
          </button>
        </header>
        <article>
          {page === 0 ? (
            <>
              <div className="hero">
                <h1>
                  {p.name
                    ? "Welcome back, " + p.name.split(" ")[0]
                    : "Welcome to ApplyPilot"}
                  !
                </h1>
                <p>
                  {strong.length
                    ? "You have " +
                      strong.length +
                      " strong match" +
                      (strong.length === 1 ? "" : "es") +
                      " and " +
                      review.length +
                      " application" +
                      (review.length === 1 ? "" : "s") +
                      " to review."
                    : "Find your next opportunity in Austria."}
                </p>
                <button className="primary" onClick={() => go(1)}>
                  <Compass />
                  Discover jobs
                  <ArrowRight />
                </button>
              </div>
              <div className="metrics">
                {metrics.map(([name, list, Icon, n, f], i) => (
                  <button key={name} onClick={() => go(n, f)}>
                    <span className={"tile c" + i}>
                      <Icon />
                    </span>
                    <span>
                      <small>{name}</small>
                      <b>{list.length}</b>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
              </div>
              <div className="columns">
                <div>
                  <Panel
                    title="Top matches"
                    action={
                      <button className="link" onClick={() => go(1)}>
                        View all jobs <ArrowRight />
                      </button>
                    }
                  >
                    {ranked.slice(0, 6).map(row)}
                    {!ranked.length && (
                      <div className="pad">
                        Add a listing or refresh Austrian feeds in Discover
                        jobs.
                      </div>
                    )}
                  </Panel>
                </div>
                <div className="stack">
                  <Panel
                    title="Application pipeline"
                    action={
                      <button
                        className="icon"
                        aria-label="View applications"
                        onClick={() => go(3)}
                      >
                        <ArrowUpRight />
                      </button>
                    }
                  >
                    <div className="chart">
                      <div
                        className="ring"
                        style={{
                          background: apps.length
                            ? "conic-gradient(" +
                              counts
                                .map(
                                  (c, i) =>
                                    colors[i] +
                                    " " +
                                    (100 *
                                      counts
                                        .slice(0, i)
                                        .reduce((a, b) => a + b, 0)) /
                                      apps.length +
                                    "% " +
                                    (100 *
                                      counts
                                        .slice(0, i + 1)
                                        .reduce((a, b) => a + b, 0)) /
                                      apps.length +
                                    "%",
                                )
                                .join(",") +
                              ")"
                            : "#eaf0f3",
                        }}
                      >
                        <div>
                          <b>{apps.length}</b>
                          <small>Total</small>
                        </div>
                      </div>
                      <div className="legend">
                        {stages.map((s, i) =>
                          i === 5 && !counts[i] ? null : (
                            <button key={s} onClick={() => go(3, s)}>
                              <u style={{ background: colors[i] }} />
                              {s}
                              <b>{counts[i]}</b>
                            </button>
                          ),
                        )}
                      </div>
                    </div>
                  </Panel>
                  <Panel
                    title="Review queue"
                    action={
                      <button className="link" onClick={() => go(4)}>
                        View all <ArrowRight />
                      </button>
                    }
                  >
                    {review.slice(0, 3).map((j) => (
                      <button
                        key={j.id}
                        className="review"
                        onClick={() => open(j, "CV")}
                      >
                        <Logo company={j.company} />
                        <span className="grow">
                          <strong>{j.company}</strong>
                          <small>{j.title}</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                    {!review.length && <p className="pad">All caught up.</p>}
                  </Panel>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="title">
                <h1>{pages[page]}</h1>
                {page === 1 && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={discover}
                  >
                    <Globe2 />
                    {busy ? "Checking…" : "Refresh Austrian feeds"}
                  </button>
                )}
              </div>
              {cloud && page === 5 && (
                <div style={{ marginBottom: 20 }}>
                  <Panel
                    title="Private files"
                    action={<small>{files.length} stored</small>}
                  >
                    {!files.length && (
                      <p className="pad">
                        Import your CV in My profile or export an application
                        document to keep a private copy.
                      </p>
                    )}
                    {files.map((id) => (
                      <div className="review" key={id}>
                        <button
                          className="grow"
                          onClick={() =>
                            run(async () =>
                              download(
                                await api("download", { id, account: user }),
                                id.slice(37),
                              ),
                            )
                          }
                        >
                          <Download size={16} />{" "}
                          <span style={{ overflowWrap: "anywhere" }}>
                            {id.slice(37)}
                          </span>
                        </button>
                        <button
                          className="link"
                          onClick={() => {
                            if (confirm("Permanently remove this file?"))
                              run(async () => {
                                await api("remove", { account: user, id });
                                V(files.filter((x) => x !== id));
                              });
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </Panel>
                </div>
              )}
              {page >= 1 && page <= 5 && (
                <>
                  <div className="tools">
                    <Search />
                    <input
                      placeholder="Search role, company or location"
                      value={q}
                      onChange={(e) => Q(e.target.value)}
                    />
                    <select value={filter} onChange={(e) => F(e.target.value)}>
                      <option value="">
                        All {page < 3 ? "jobs" : "stages"}
                      </option>
                      {(page < 3
                        ? [
                            "80%+ match",
                            "Internship",
                            "Working student",
                            "Watchlist",
                          ]
                        : stages
                      ).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <Panel
                    title={
                      filtered.length +
                      " " +
                      (page === 5 ? "document sets" : "results")
                    }
                    action={
                      page === 1 ? (
                        <small>Bosch Linz · Bitpanda · GoStudent</small>
                      ) : null
                    }
                  >
                    {filtered.map(row)}
                    {!filtered.length && (
                      <p className="pad">
                        No results here yet.{" "}
                        <button className="link" onClick={() => go(1)}>
                          Browse jobs
                        </button>
                      </p>
                    )}
                  </Panel>
                </>
              )}
              {page === 6 && (
                <Panel title="Candidate knowledge base">
                  <div className="pad stack">
                    <p>
                      Review every claim before confirming. Only confirmed
                      profile fields are used in documents.
                    </p>
                    {cloud && (
                      <label className="archive">
                        <input
                          type="checkbox"
                          checked={archive}
                          onChange={(e) => storeFile(e.target.checked)}
                        />
                        Keep a private copy of imported files in Documents
                      </label>
                    )}
                    <label className="secondary">
                      <Upload /> Import CV or certificate · PDF, DOCX, TXT
                      <input
                        hidden
                        type="file"
                        accept=".docx,.pdf,.txt"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file)
                            run(async () => {
                              const f = new FormData();
                              if (file.size > 4000000)
                                throw Error("Choose a file up to 4 MB.");
                              f.append("file", file);
                              f.append("account", user);
                              if (archive) f.append("archive", "yes");
                              const { text } = await api("", f);
                              R(text);
                              A({
                                ...profile,
                                skills: [
                                  ...new Set([
                                    ...split(profile.skills),
                                    ...split(extract(text)),
                                  ]),
                                ].join(", "),
                                contact:
                                  profile.contact ||
                                  text.match(
                                    /[\w.+-]+@[\w.-]+\.[A-Za-z]+/,
                                  )?.[0] ||
                                  "",
                                source: file.name,
                              });
                            });
                        }}
                      />
                    </label>
                    {raw && ai && (
                      <button
                        className="link"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              "Send the first 10,000 characters of the edited CV text to OpenAI? Remove sensitive details first.",
                            )
                          )
                            run(async () => {
                              const suggestions = await api("ai", {
                                task: "profile",
                                text: raw,
                                account: user,
                              });
                              A({
                                ...profile,
                                ...Object.fromEntries(
                                  Object.entries(suggestions).filter(
                                    ([k, v]) =>
                                      v && !profile[k as keyof Profile],
                                  ),
                                ),
                              });
                              toast(
                                "Review suggested evidence in the empty fields.",
                              );
                            });
                        }}
                      >
                        <Sparkles />
                        Suggest evidence for blank fields
                      </button>
                    )}
                    {raw && (
                      <label>
                        Extracted text · check suggested skills and contact,
                        then copy relevant evidence below
                        <textarea
                          onChange={(e) => R(e.target.value)}
                          value={raw}
                        />
                      </label>
                    )}
                    <div className="form">
                      {(Object.keys(fields) as (keyof Profile)[]).map((k) => (
                        <label key={k}>
                          {fields[k]}
                          {k === "eligibility" ? (
                            <select
                              value={profile[k]}
                              onChange={(e) =>
                                A({ ...profile, [k]: e.target.value })
                              }
                            >
                              <option>Unknown</option>
                              <option>Confirmed</option>
                              <option>Needs review</option>
                            </select>
                          ) : (
                            <textarea
                              rows={2}
                              value={profile[k]}
                              onChange={(e) =>
                                A({ ...profile, [k]: e.target.value })
                              }
                            />
                          )}
                        </label>
                      ))}
                    </div>
                    <button
                      className="primary"
                      onClick={() => {
                        if (!profile.source.trim())
                          return toast("Add the evidence source first.");
                        save({ ...data, profile });
                        R("");
                        toast("Profile confirmed. Matches updated.");
                      }}
                    >
                      <Check />
                      Confirm and save profile
                    </button>
                  </div>
                </Panel>
              )}
              {page === 7 && (
                <Panel title="Employer watchlist">
                  <form
                    className="tools pad"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const x = e.currentTarget.company.value.trim();
                      if (x && !watch.includes(x))
                        save({ ...data, watch: [...watch, x] });
                      e.currentTarget.reset();
                    }}
                  >
                    <input
                      name="company"
                      required
                      placeholder="Employer name"
                    />
                    <button className="primary">Add</button>
                  </form>
                  {watch.map((c) => (
                    <div className="review" key={c}>
                      <Logo company={c} />
                      <button
                        className="grow"
                        onClick={() => {
                          go(1);
                          Q(c);
                        }}
                      >
                        {c} · {jobs.filter((j) => j.company === c).length} jobs
                      </button>
                      <button
                        aria-label="Remove company"
                        onClick={() =>
                          save({ ...data, watch: watch.filter((x) => x !== c) })
                        }
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </Panel>
              )}
              {page === 8 && (
                <Panel title="Skills to explore">
                  <div className="pad stack">
                    Unconfirmed requirements and preferences across{" "}
                    {jobs.length} listings.
                    {Object.entries(
                      jobs
                        .flatMap((j) => [
                          ...match(j, p).nice,
                          ...split(j.required).filter(
                            (x) => !match(j, p).matched.includes(x),
                          ),
                        ])
                        .reduce<Record<string, number>>(
                          (a, x) => ({ ...a, [x]: (a[x] || 0) + 1 }),
                          {},
                        ),
                    )
                      .sort((a, b) => b[1] - a[1])
                      .map(([s, c]) => (
                        <button
                          className="review"
                          key={s}
                          onClick={() => {
                            go(1);
                            Q(s);
                          }}
                        >
                          <strong>{s}</strong>
                          <progress value={c} max={jobs.length} />
                          {c} listings
                        </button>
                      ))}
                  </div>
                </Panel>
              )}
              {page === 9 && (
                <Panel
                  title={
                    cloud
                      ? "Private workspace"
                      : user
                        ? "Private workspace " + user
                        : "Demo workspace"
                  }
                >
                  <div className="pad stack">
                    {!user ? (
                      <>
                        <p>
                          Sample jobs and candidate details are fictional. Demo
                          edits last for this tab. Use a private key from
                          .env.local before adding personal information.
                        </p>
                        <form
                          className="tools"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const key = e.currentTarget.access.value.trim();
                            run(async () => {
                              await api("login", { key });
                              location.reload();
                            });
                          }}
                        >
                          <input
                            type="password"
                            name="access"
                            placeholder="Private access key"
                            required
                          />
                          <button className="primary">Sign in</button>
                        </form>
                      </>
                    ) : (
                      <>
                        <p>
                          {cloud
                            ? "Signed in as " +
                              email +
                              ". Your files and applications are private in Supabase. "
                            : "Private data stays on this server. "}
                          {ai
                            ? "OpenAI letter drafting enabled."
                            : "Local templates active. AI drafting is not configured."}
                        </p>
                        <button
                          className="secondary"
                          onClick={() =>
                            run(async () => {
                              await queue.current;
                              await api("logout", { account: user });
                              location.reload();
                            })
                          }
                        >
                          Sign out
                        </button>
                      </>
                    )}
                    {usage && (
                      <div className="budget stack">
                        <h2>Shared AI budget</h2>
                        <p>Current UTC month · both accounts</p>
                        <strong>
                          €{(usage.micro / 1e6).toFixed(4)} estimated of €
                          {usage.config.cap / 1e6}
                        </strong>
                        <progress
                          value={usage.micro}
                          max={usage.config.cap || 1}
                        />
                        <span>
                          {usage.requests} of {usage.config.requests} requests ·{" "}
                          {usage.tokens} recorded tokens · {usage.pending}{" "}
                          unsettled
                        </span>
                        <small>
                          Estimates use €{usage.config.input} per million input
                          tokens and €{usage.config.output} per million output
                          tokens. Unsettled calls count at their reserved cost.
                        </small>
                      </div>
                    )}
                    <button
                      className="secondary"
                      onClick={() =>
                        download(
                          new Blob([JSON.stringify(data, null, 2)]),
                          "applypilot.json",
                        )
                      }
                    >
                      <Download />
                      Export workspace
                    </button>
                    <button
                      className="link"
                      onClick={() => {
                        if (
                          confirm(
                            "Erase workspace data and private files? Sign-in and AI usage records remain.",
                          )
                        )
                          run(async () => {
                            await queue.current;
                            if (user)
                              await api("delete", {
                                account: user,
                                revision: version.current,
                              });
                            else sessionStorage.removeItem("pilotDemo");
                            location.reload();
                          });
                      }}
                    >
                      {user ? "Erase private data" : "Reset demo"}
                    </button>
                  </div>
                </Panel>
              )}
            </>
          )}
        </article>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M("");
          }}
        >
          <section className="dialog" role="dialog" aria-modal>
            <div className="head">
              <h2>
                {modal === "alerts"
                  ? "Notifications"
                  : modal === "import"
                    ? "Job details"
                    : current?.company}
              </h2>
              <button className="icon" aria-label="Close" onClick={() => M("")}>
                <X />
              </button>
            </div>
            {modal === "alerts" && (
              <div className="pad stack">
                <button className="link" onClick={() => go(4)}>
                  {review.length} applications awaiting review <ArrowRight />
                </button>
                <button className="link" onClick={() => go(1, "80%+ match")}>
                  {strong.length} strong matches <ArrowRight />
                </button>
              </div>
            )}
            {modal === "import" && draft && (
              <form
                className="pad stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const j = {
                    ...draft,
                    title: draft.title.trim(),
                    company: draft.company.trim(),
                  };
                  if (
                    !j.title ||
                    !j.company ||
                    (j.url && !/^https?:\/\//i.test(j.url))
                  )
                    return toast("Check the title, employer and URL.");
                  const dupe = jobs.find(
                    (x) =>
                      x.id !== j.id &&
                      ((j.url && j.url === x.url) ||
                        [j.title, j.company, j.city].join().toLowerCase() ===
                          [x.title, x.company, x.city].join().toLowerCase()),
                  );
                  if (dupe)
                    return toast("This vacancy is already in your workspace.");
                  if (jobs.some((x) => x.id === j.id)) update(j);
                  else save({ ...data, jobs: [j, ...jobs] });
                  open(j);
                }}
              >
                <div className="form">
                  {(["title", "company", "city", "url"] as const).map(
                    (k, i) => (
                      <label key={k}>
                        {["Job title", "Company", "Location", "Source URL"][i]}
                        <input
                          required={k !== "url"}
                          type={k === "url" ? "url" : "text"}
                          value={draft[k]}
                          onChange={(e) => D({ ...draft, [k]: e.target.value })}
                        />
                      </label>
                    ),
                  )}
                  <label>
                    Job type
                    <select
                      value={draft.type}
                      onChange={(e) => D({ ...draft, type: e.target.value })}
                    >
                      {[
                        "Internship",
                        "Working student",
                        "Part-time",
                        "Full-time",
                        "Other",
                      ].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Document language
                    <select
                      value={draft.de ? "German" : "English"}
                      onChange={(e) =>
                        D({ ...draft, de: e.target.value === "German" })
                      }
                    >
                      <option>English</option>
                      <option>German</option>
                    </select>
                  </label>
                </div>
                {draft.url && !jobs.some((j) => j.id === draft.id) && (
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const r = await api("lookup", {
                          account: user,
                          text: draft.url,
                        });
                        if (jobs.some((j) => j.id === r.job.id))
                          return toast("Already imported.");
                        D(r.job);
                      })
                    }
                  >
                    Load from Bosch, Bitpanda or GoStudent URL
                  </button>
                )}
                <label>
                  Job description
                  <textarea
                    required
                    value={draft.text}
                    onChange={(e) => D({ ...draft, text: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    D({
                      ...draft,
                      preferred: extract(draft.text),
                      de: /\b(und|oder|deine|wir)\b/i.test(draft.text),
                    })
                  }
                >
                  <ScanSearch />
                  Suggest skills and language from description
                </button>
                {ai && draft.text && (
                  <button
                    className="link"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Send the job description to OpenAI and replace skill and employer suggestions?",
                        )
                      )
                        run(async () => {
                          const suggestions = await api("ai", {
                            task: "listing",
                            text: draft.text,
                            account: user,
                          });
                          D({ ...draft, ...suggestions });
                          toast("Check suggested quotes before saving.");
                        });
                    }}
                  >
                    <Sparkles />
                    Identify requirements and employer facts
                  </button>
                )}
                <label>
                  Required skills · comma separated
                  <input
                    value={draft.required}
                    onChange={(e) => D({ ...draft, required: e.target.value })}
                  />
                </label>
                <label>
                  Preferred or unclassified skills
                  <input
                    value={draft.preferred}
                    onChange={(e) => D({ ...draft, preferred: e.target.value })}
                  />
                </label>
                <label>
                  Employer research · verified sentence from source
                  <textarea
                    rows={2}
                    value={draft.fact}
                    onChange={(e) => D({ ...draft, fact: e.target.value })}
                  />
                </label>
                <button className="primary">Save job and analyze</button>
              </form>
            )}
            {modal === "job" &&
              current &&
              (() => {
                const j = current,
                  m = match(j, p),
                  k = tab === "CV" ? "cv" : "letter",
                  body = j[k] || "",
                  locked = !!j.submitted || stages.indexOf(j.stage || "") >= 2;
                return (
                  <div className="pad stack">
                    <h2>{j.title}</h2>
                    <small>
                      {j.city} · {j.type} · {j.de ? "German" : "English"}
                    </small>
                    <div className="tabs">
                      {[
                        "Overview",
                        ...(j.stage ? ["CV", "Cover letter", "Tracker"] : []),
                      ].map((t) => (
                        <button
                          key={t}
                          className={tab === t ? "selected" : ""}
                          onClick={() => H(t)}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    {tab === "Overview" ? (
                      <>
                        <h2>{m.score}% match</h2>
                        <div className="form">
                          {[
                            "Skills",
                            "Project overlap",
                            "Education",
                            "Role",
                            "Language",
                            "Location",
                            "Availability",
                            "Interests",
                          ].map((x, i) => (
                            <small key={x}>
                              {x} · {m.factors[i]} /{" "}
                              {[25, 20, 15, 10, 10, 10, 5, 5][i]}
                            </small>
                          ))}
                        </div>
                        <p>
                          Matched ·{" "}
                          {m.matched.join(", ") || "No confirmed skills"}
                          <br />
                          Other skills to review · {m.nice.join(", ") || "None"}
                        </p>
                        {!!m.flags.length && (
                          <div className="warning">{m.flags.join(" • ")}</div>
                        )}
                        <strong>Job description</strong>
                        <p className="description">{j.text}</p>
                        <strong>Employer research</strong>
                        {!j.fact && j.url && (
                          <div className="warning">
                            Source excerpt ·{" "}
                            {j.text.split("\n")[0].slice(0, 480)}…
                          </div>
                        )}
                        <p>
                          {j.fact ||
                            "Review the original listing and add a verified employer detail before drafting."}
                        </p>
                        {j.url && (
                          <a
                            className="link"
                            href={j.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Source · {new Date(j.date).toLocaleDateString()}{" "}
                            <ExternalLink size={16} />
                          </a>
                        )}
                        <div className="actions">
                          {!locked && (
                            <button
                              className="secondary"
                              onClick={() => listing(j)}
                            >
                              Edit job
                            </button>
                          )}
                          <button
                            className="secondary"
                            onClick={() => update({ ...j, saved: !j.saved })}
                          >
                            <Bookmark />
                            {j.saved ? "Unsave" : "Save job"}
                          </button>
                          <button
                            className="primary"
                            onClick={() => (j.stage ? H("CV") : prepare(j))}
                          >
                            {j.stage ? "View documents" : "Prepare application"}{" "}
                            <ArrowRight />
                          </button>
                        </div>
                      </>
                    ) : tab === "Tracker" ? (
                      <>
                        <label>
                          Application status
                          <select
                            value={j.stage}
                            onChange={(e) => {
                              const stage = e.target.value;
                              if (
                                stages.indexOf(stage) >= 2 &&
                                !locked &&
                                !confirm(
                                  "Record a submission you made yourself? This locks the documents. No application will be sent.",
                                )
                              )
                                return;
                              update({
                                ...j,
                                stage,
                                submitted:
                                  stages.indexOf(stage) >= 2
                                    ? j.submitted || new Date().toISOString()
                                    : undefined,
                              });
                            }}
                          >
                            {stages.map((s, i) => (
                              <option disabled={locked && i < 2} key={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </label>
                        {j.submitted && (
                          <p>
                            Submission recorded{" "}
                            {new Date(j.submitted).toLocaleString()}
                          </p>
                        )}
                        <label>
                          Notes, channel and confirmation
                          <textarea
                            value={j.notes || ""}
                            onChange={(e) =>
                              update({ ...j, notes: e.target.value })
                            }
                          />
                        </label>
                        <p>
                          Changes save automatically. Submit directly with the
                          employer.
                        </p>
                      </>
                    ) : (
                      <>
                        {!locked && (
                          <div className="actions">
                            {k === "cv" ? (
                              <>
                                <select
                                  value={template}
                                  onChange={(e) => L(e.target.value)}
                                >
                                  <option>Student</option>
                                  <option>Technical</option>
                                  <option>Professional</option>
                                </select>
                                <button
                                  className="secondary"
                                  onClick={() => {
                                    if (
                                      confirm(
                                        "Replace the CV with this template?",
                                      )
                                    )
                                      update({
                                        ...j,
                                        cv: docs(j, p, template).cv,
                                      });
                                  }}
                                >
                                  Rebuild CV
                                </button>
                              </>
                            ) : ai ? (
                              <button
                                disabled={busy}
                                className="secondary"
                                onClick={() => {
                                  if (
                                    confirm(
                                      "Send background, skills, availability and job details to OpenAI and replace this draft?",
                                    )
                                  )
                                    run(async () => {
                                      await queue.current;
                                      const res = await api("ai", {
                                        id: j.id,
                                        account: user,
                                        task: "letter",
                                      });
                                      update({
                                        ...j,
                                        letter: res.letter + "\n" + p.name,
                                      });
                                    });
                                }}
                              >
                                <Sparkles />
                                Draft with OpenAI
                              </button>
                            ) : (
                              <small>
                                Local draft · Edit for specificity and verify
                                all claims.
                              </small>
                            )}
                          </div>
                        )}
                        <textarea
                          className="paper"
                          readOnly={locked || busy}
                          value={body}
                          onChange={(e) =>
                            update({ ...j, [k]: e.target.value })
                          }
                        />
                        <small>
                          {body.trim().split(/\s+/).length} words ·{" "}
                          {locked
                            ? "Locked"
                            : user
                              ? sync || "Saved"
                              : "Demo session"}{" "}
                          · Exports checked for text recovery
                          {cloud
                            ? " · Exports also saved to private files"
                            : ""}
                        </small>
                        {k === "letter" && (
                          <small>
                            Review ·{" "}
                            {[
                              !j.fact
                                ? "Add a verified employer detail"
                                : "Check the employer connection",
                              body.trim().split(/\s+/).length < 120 ||
                              body.trim().split(/\s+/).length > 180
                                ? "Aim for 120–180 words"
                                : "Length on target",
                              !body.includes(j.company)
                                ? "Check company name"
                                : "Verify every claim",
                              j.de
                                ? "Check German throughout"
                                : "Check English throughout",
                            ].join(" · ")}
                          </small>
                        )}
                        <div className="actions">
                          {["pdf", "docx"].map((format) => (
                            <button
                              disabled={busy || !body.trim()}
                              key={format}
                              className="secondary"
                              onClick={() =>
                                run(async () => {
                                  download(
                                    await api("export", {
                                      text: body,
                                      format,
                                      account: user,
                                      archive: cloud
                                        ? j.company + "-" + k
                                        : undefined,
                                    }),
                                    j.company + "-" + k + "." + format,
                                  );
                                  if (cloud) {
                                    V(
                                      (await api("files", { account: user }))
                                        .files,
                                    );
                                    toast("Private copy saved to Documents.");
                                  }
                                })
                              }
                            >
                              <Download />
                              {format.toUpperCase()}
                            </button>
                          ))}
                          <button
                            className="primary"
                            onClick={() => {
                              if (j.stage === "Draft")
                                update({ ...j, stage: "In review" });
                              H("Tracker");
                            }}
                          >
                            {j.stage === "Draft"
                              ? "Queue for review"
                              : "Open tracker"}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
          </section>
        </div>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </div>
  );
}
