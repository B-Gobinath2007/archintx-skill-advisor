import "dotenv/config";
import express, {
  type RequestHandler,
  type ErrorRequestHandler,
} from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { PrismaClient } from "@prisma/client";
export const db = new PrismaClient();
export const app = express();
const secret = process.env.JWT_SECRET!;
if (!secret || secret.length < 32) throw Error("Set a strong JWT_SECRET");
app.use(
  cors({ origin: process.env.WEB_ORIGIN || "http://localhost:5173" }),
  express.json({ limit: "256kb" }),
);
const field = z.string().trim().min(1).max(100);
const email = z.string().trim().email().max(254).toLowerCase();
const id = z.coerce.number().int().positive().max(2147483647);
const job = z.object({
  title: field,
  track: field,
  status: z.enum(["open", "closed"]).default("open"),
  required_skills: z
    .array(field)
    .min(1)
    .max(50)
    .transform((a) =>
      a.filter(
        (s, i) => a.findIndex((t) => t.toLowerCase() === s.toLowerCase()) === i,
      ),
    ),
});
export function match(text: string, skills: string[]) {
  const matched_skills: string[] = [],
    missing_skills: string[] = [];
  for (const skill of skills) {
    const pattern = skill
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("\\s+");
    const found = new RegExp(
      "(?<![\\p{L}\\p{N}_])" + pattern + "(?![\\p{L}\\p{N}_+#])",
      "iu",
    ).test(text);
    (found ? matched_skills : missing_skills).push(skill);
  }
  return {
    matched_skills,
    missing_skills,
    match_score: Math.round((100 * matched_skills.length) / skills.length),
  };
}
const staff: RequestHandler = (req, res, next) => {
  try {
    const data = jwt.verify(
      req.headers.authorization?.replace(/^Bearer /, "") || "",
      secret,
      { algorithms: ["HS256"] },
    );
    if (typeof data === "string" || data.role !== "staff") throw Error();
    next();
  } catch {
    res.status(401).json({ error: "Please sign in again." });
  }
};
app.post("/auth/login", async (req, res) => {
  const input = z
    .object({
      email,
      password: z
        .string()
        .min(1)
        .max(72)
        .refine((p) => Buffer.byteLength(p) <= 72),
    })
    .parse(req.body);
  const user = await db.staff.findUnique({ where: { email: input.email } });
  if (!user || !(await bcrypt.compare(input.password, user.password_hash))) {
    res.status(401).json({ error: "Incorrect email or password." });
    return;
  }
  res.json({
    token: jwt.sign({ role: "staff", sub: String(user.id) }, secret, {
      expiresIn: "2h",
    }),
  });
});
app.get("/jobs", async (_, res) => {
  res.json(
    await db.jobs.findMany({
      where: { status: "open" },
      orderBy: { id: "asc" },
    }),
  );
});
app.get("/admin/jobs", staff, async (_, res) => {
  res.json(await db.jobs.findMany({ orderBy: { id: "desc" } }));
});
app.post("/jobs", staff, async (req, res) => {
  res.status(201).json(await db.jobs.create({ data: job.parse(req.body) }));
});
app.put("/jobs/:id", staff, async (req, res) => {
  res.json(
    await db.jobs.update({
      where: { id: id.parse(req.params.id) },
      data: job.parse(req.body),
    }),
  );
});
app.post("/applications", async (req, res) => {
  const data = z
    .object({
      name: field,
      email,
      resume_text: z.string().trim().min(1).max(40000),
      job_id: id,
    })
    .parse(req.body);
  const role = await db.jobs.findFirst({
    where: { id: data.job_id, status: "open" },
  });
  if (!role) {
    res.status(404).json({ error: "This job is no longer available." });
    return;
  }
  const result = match(data.resume_text, role.required_skills);
  const saved = await db.applications.create({ data: { ...data, ...result } });
  res.status(201).json({ id: saved.id, ...result });
});
app.get("/admin/applications", staff, async (req, res) => {
  res.json(
    await db.applications.findMany({
      where: { job_id: id.parse(req.query.job_id) },
      orderBy: { id: "desc" },
    }),
  );
});
const errors: ErrorRequestHandler = (err, _, res, _next) => {
  const status =
    err instanceof z.ZodError || err.status === 400
      ? 400
      : err.status === 413
        ? 413
        : err.code === "P2025"
          ? 404
          : 500;
  res
    .status(status)
    .json({
      error:
        status === 500
          ? "Database request failed. Try again."
          : "Check your input and try again.",
    });
};
app.use(errors);
