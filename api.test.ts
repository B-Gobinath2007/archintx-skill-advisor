import { it, expect } from "vitest";
import request from "supertest";
import { app, db, match } from "./api";
it("matches literal skills and rounds percentages", () => {
  expect(
    match("JavaScript, C++ and NODE.js", ["Java", "C++", "Node.js"]),
  ).toEqual({
    matched_skills: ["C++", "Node.js"],
    missing_skills: ["Java"],
    match_score: 67,
  });
});
it("protects staff routes", async () => {
  await request(app).post("/jobs").expect(401);
  await request(app).get("/admin/applications?job_id=1").expect(401);
});
it("rejects blank resumes", async () => {
  await request(app)
    .post("/applications")
    .send({ name: "Test", email: "a@example.com", resume_text: " ", job_id: 1 })
    .expect(400);
});
it("saves server scores and blocks closed jobs", async () => {
  const auth = await request(app)
    .post("/auth/login")
    .send({
      email: process.env.STAFF_EMAIL,
      password: process.env.STAFF_PASSWORD,
    })
    .expect(200);
  const header = "Bearer " + auth.body.token;
  const data = {
    title: "Test role",
    track: "Test",
    required_skills: ["SQL", "Python"],
  };
  const job = await request(app)
    .post("/jobs")
    .set("Authorization", header)
    .send(data)
    .expect(201);
  const job_id = job.body.id;
  try {
    const input = {
      name: "Test",
      email: "a@example.com",
      resume_text: "SQL",
      job_id,
      match_score: 100,
    };
    const a = await request(app).post("/applications").send(input).expect(201);
    expect(a.body.match_score).toBe(50);
    const rows = await request(app)
      .get("/admin/applications?job_id=" + job_id)
      .set("Authorization", header)
      .expect(200);
    expect(rows.body[0].missing_skills).toEqual(["Python"]);
    await request(app)
      .put("/jobs/" + job_id)
      .set("Authorization", header)
      .send({ ...data, status: "closed" })
      .expect(200);
    await request(app).post("/applications").send(input).expect(404);
  } finally {
    await db.applications.deleteMany({ where: { job_id } });
    await db.jobs.delete({ where: { id: job_id } });
  }
}, 15000);
