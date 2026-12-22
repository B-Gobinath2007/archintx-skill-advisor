import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
const password = process.env.STAFF_PASSWORD!;
if (!password || password.length < 12 || Buffer.byteLength(password) > 72)
  throw Error("Set STAFF_PASSWORD (12 characters minimum, 72 bytes maximum)");
const email = process.env.STAFF_EMAIL!.trim().toLowerCase();
const password_hash = await bcrypt.hash(password, 12);
await db.staff.upsert({
  where: { email },
  create: { email, password_hash },
  update: { password_hash },
});
if (!(await db.jobs.count()))
  await db.jobs.createMany({
    data: [
      [
        "Frontend Developer",
        "Web Development",
        "React,TypeScript,HTML,CSS,Git",
      ],
      ["Data Analyst", "Data Analytics", "SQL,Python,Excel,Power BI,Tableau"],
      [
        "AI Engineer",
        "Artificial Intelligence",
        "Python,PyTorch,NumPy,Machine Learning,NLP",
      ],
      [
        "Full Stack Developer",
        "Full Stack",
        "React,Node.js,Express,PostgreSQL,Git",
      ],
      ["QA Engineer", "Quality Assurance", "Selenium,Postman,SQL,Java,Git"],
      ["Python Developer", "Backend", "Python,Django,REST,PostgreSQL,Docker"],
    ].map(([title, track, skills]) => ({
      title,
      track,
      required_skills: skills.split(","),
    })),
  });
await db.$disconnect();
