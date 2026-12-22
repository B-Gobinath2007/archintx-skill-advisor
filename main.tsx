import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  LockKeyhole,
  ArrowRight,
  Search,
  CodeXml,
  ChartColumn,
  BrainCircuit,
  PanelsTopLeft,
  Bug,
  Database,
  CheckCircle2,
  BriefcaseBusiness,
} from "lucide-react";
import type { jobs as Job, applications as Application } from "@prisma/client";
import "./style.css";
const icons = [CodeXml, ChartColumn, BrainCircuit, Layers, Bug, Database];
let token = sessionStorage.getItem("staff") || "";
async function api(path: string, body?: unknown, method = "POST") {
  const r = await fetch((import.meta.env.VITE_API_URL || "/api") + path, {
    method: body ? method : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
function tags(a: string[]) {
  return (
    <div className="flex flex-wrap gap-2">
      {a.map((s) => (
        <span key={s}>{s}</span>
      ))}
    </div>
  );
}
function App() {
  const [page, set] = useState("jobs"),
    [jobs, list] = useState<Job[]>([]),
    [role, pick] = useState<Job>(),
    [result, score] = useState<Application>(),
    [apps, review] = useState<Application[]>([]),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [q, search] = useState(""),
    [track, filter] = useState("");
  async function run(fn: () => Promise<void>) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function go(p: string, j?: Job) {
    warn("");
    pick(j);
    set(p);
    window.scrollTo(0, 0);
  }
  async function load(admin = false) {
    const a = await api(admin ? "/admin/jobs" : "/jobs");
    list(a);
    go(admin ? "dashboard" : "jobs");
  }
  useEffect(() => {
    run(() => load());
  }, []);
  const admin = !["jobs", "apply", "result"].includes(page);
  const visible = jobs.filter(
    (j) =>
      (!track || track === j.track) &&
      [j.title, j.track, ...j.required_skills]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    run(async () => {
      if (page === "login") {
        token = (await api("/auth/login", data)).token;
        sessionStorage.setItem("staff", token);
        await load(true);
      }
      if (page === "apply") {
        score(await api("/applications", { ...data, job_id: role!.id }));
        go("result", role);
      }
      if (page === "edit") {
        await api(
          role ? "/jobs/" + role.id : "/jobs",
          { ...data, required_skills: data.skills.split(",") },
          role ? "PUT" : "POST",
        );
        await load(true);
      }
    });
  }
  return (
    <>
      <header>
        <nav className="flex items-center justify-between">
          <button className="brand" onClick={() => run(() => load())}>
            <Layers size={32} color="#7144ee" />
            ArchintX
          </button>
          <button
            className="plain"
            onClick={() =>
              admin && token
                ? (sessionStorage.removeItem("staff"),
                  (token = ""),
                  run(() => load()))
                : token
                  ? run(() => load(true))
                  : go("login")
            }
          >
            <LockKeyhole size={16} />
            {admin && token ? "Sign out" : "Staff login"}
          </button>
        </nav>
      </header>
      <main>
        {page !== "jobs" && (
          <button
            className="back"
            onClick={() =>
              run(() => load(page === "edit" || page === "review"))
            }
          >
            ← Back to{" "}
            {page === "edit" || page === "review" ? "dashboard" : "jobs"}
          </button>
        )}
        {error && (
          <p role="alert" className="text-red-700 my-4">
            {error}
          </p>
        )}
        <fieldset disabled={busy}>
          {page === "jobs" && (
            <>
              <section className="hero">
                <div>
                  <strong>ARCHINTX CAREERS</strong>
                  <h1>
                    Find your <em>next role.</em>
                  </h1>
                  <p>
                    Explore open roles and see how your resume matches
                    <br className="hidden md:block" /> the skills each one
                    requires.
                  </p>
                </div>
                <img src="/hero.svg" alt="" />
              </section>
              <div className="toolbar">
                <h2>
                  Open positions <small>{visible.length}</small>
                </h2>
                <label className="search">
                  <Search size={19} />
                  <input
                    placeholder="Search roles or skills"
                    value={q}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Track"
                  value={track}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">All tracks</option>
                  {[...new Set(jobs.map((j) => j.track))].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
            </>
          )}
          {page === "dashboard" && (
            <div className="toolbar">
              <h2>Staff dashboard</h2>
              <button onClick={() => go("edit")}>+ Create job</button>
            </div>
          )}
          {["jobs", "dashboard"].includes(page) && (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {(admin ? jobs : visible).map((j) => {
                const Icon = icons[(j.id - 1) % 6] || BriefcaseBusiness;
                return (
                  <article key={j.id}>
                    <div className="flex items-center justify-between">
                      <i>
                        <Icon />
                      </i>
                      <b>{j.status}</b>
                    </div>
                    <h3>{j.title}</h3>
                    <p>{j.track}</p>
                    {tags(j.required_skills)}
                    <footer>
                      {admin ? (
                        <>
                          <button
                            className="plain"
                            onClick={() => go("edit", j)}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() =>
                              run(async () => {
                                review(
                                  await api(
                                    "/admin/applications?job_id=" + j.id,
                                  ),
                                );
                                go("review", j);
                              })
                            }
                          >
                            Applications
                          </button>
                        </>
                      ) : (
                        <button onClick={() => go("apply", j)}>
                          Apply now <ArrowRight size={17} />
                        </button>
                      )}
                    </footer>
                  </article>
                );
              })}
              {!admin && !visible.length && !error && (
                <p>{busy ? "Loading roles…" : "No matching roles."}</p>
              )}
            </div>
          )}
          {["apply", "edit", "login"].includes(page) && (
            <form key={page} onSubmit={submit}>
              <h2>
                {
                  {
                    apply: role?.title,
                    edit: role ? "Edit job" : "Create job",
                    login: "Staff login",
                  }[page]
                }
              </h2>
              {page === "apply" && (
                <>
                  {tags(role!.required_skills)}
                  <label>
                    Full name
                    <input name="name" required maxLength={100} />
                  </label>
                </>
              )}
              {page !== "edit" ? (
                <>
                  <label>
                    Email address
                    <input type="email" name="email" required />
                  </label>
                  {page === "apply" ? (
                    <label>
                      Resume text
                      <textarea
                        name="resume_text"
                        required
                        rows={8}
                        maxLength={40000}
                        placeholder="Paste your resume here"
                      />
                    </label>
                  ) : (
                    <label>
                      Password
                      <input type="password" name="password" required />
                    </label>
                  )}
                </>
              ) : (
                <>
                  <label>
                    Title
                    <input name="title" defaultValue={role?.title} required />
                  </label>
                  <label>
                    Track
                    <input name="track" defaultValue={role?.track} required />
                  </label>
                  <label>
                    Required skills, separated by commas
                    <input
                      name="skills"
                      defaultValue={role?.required_skills.join(", ")}
                      required
                    />
                  </label>
                  <label>
                    Status
                    <select name="status" defaultValue={role?.status}>
                      <option>open</option>
                      <option>closed</option>
                    </select>
                  </label>
                </>
              )}
              <button>
                {page === "apply"
                  ? "Submit application"
                  : page === "edit"
                    ? "Save job"
                    : "Sign in"}
              </button>
            </form>
          )}
          {page === "result" && result && (
            <section className="panel">
              <CheckCircle2 color="green" />
              <h2>Application received</h2>
              <p>{role?.title}</p>
              <h1>
                <em>{result.match_score}%</em> match
              </h1>
              <h3>Matched skills</h3>
              {result.matched_skills.length
                ? tags(result.matched_skills)
                : "No required skills found."}
              <h3>Skills to pick up</h3>
              {result.missing_skills.length
                ? tags(result.missing_skills)
                : "All required skills found."}
            </section>
          )}
          {page === "review" && (
            <>
              <h2>
                {role?.title} · {apps.length} {apps.length === 1 ? "application" : "applications"}
              </h2>
              {apps.map((a) => (
                <article className="mt-4" key={a.id}>
                  <h3>
                    {a.name} · {a.match_score}%
                  </h3>
                  <p>{a.email}</p>Matched:{" "}
                  {a.matched_skills.join(", ") || "None"}
                  <br />
                  Missing: {a.missing_skills.join(", ") || "None"}
                  <details>
                    <summary>Resume</summary>
                    <div className="whitespace-pre-wrap">{a.resume_text}</div>
                  </details>
                </article>
              ))}
            </>
          )}
        </fieldset>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
