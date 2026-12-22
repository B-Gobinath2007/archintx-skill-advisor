# ArchintX Careers

## Local setup

Use Node 24 and an empty PostgreSQL database. Run npm ci, copy .env.example to .env and enter your database URL, a random JWT secret of at least 32 characters and a unique staff password of 12 or more characters (maximum 72 bytes). Keep .env private.

1. Run `npm run setup` to create tables, seed six openings when jobs is empty and create or reset the staff account.
2. Run `npm start` for Express on port 4010. In another terminal run `npm run dev` and visit http://localhost:5173. Vite proxies /api to Express.
3. Sign in with STAFF_EMAIL and STAFF_PASSWORD. Staff tokens expire after two hours.
4. Run `npm test` against a seeded development database. The integration test creates and removes a temporary role and application. Run `npm run build` for type checking and the production bundle.

## Data model

PostgreSQL provides foreign keys and native arrays for skill lists. Prisma defines the tables in prisma/schema.prisma.

- jobs (id PK, title, track, required_skills text[], status open/closed, created_at)
- applications (id PK, name, email, resume_text, matched_skills text[], missing_skills text[], match_score integer, job_id FK to jobs.id)
- staff (id PK, email unique, password_hash bcrypt cost 12, created_at)

## Scoring

POST /applications accepts name, email, resume_text and job_id. Express loads the open role and ignores client scores. On job creation or edit, skill names are trimmed and duplicates removed case-insensitively. Each skill counts once. Matching ignores case, escapes punctuation literally and accepts whitespace runs between words. Adjacent letters, digits or underscores prevent a match, as do trailing + and #. JavaScript does not count as Java. Synonyms, proficiency and negation are not inferred. A mention of “no Python experience” still counts. The score is 100 times the matched count divided by the required count, rounded to the nearest integer. Three of five gives 60%. Saved results remain unchanged after edits.

GET /jobs lists openings. POST /auth/login accepts email and password. Send the returned token as Authorization Bearer for GET /admin/jobs, POST /jobs, PUT /jobs/:id and GET /admin/applications?job_id=1. Roles accept title, track, required_skills and status. React displays resumes as plain text.

## Deployment

Use a fresh Neon PostgreSQL database with TLS. Set DATABASE_URL, JWT_SECRET, STAFF_EMAIL and STAFF_PASSWORD privately on Render. Run npm ci and npm run setup once against the new database, then remove seed credentials from the service. Use npm ci && npx prisma generate as the Render build command and npm start as the start command. Set WEB_ORIGIN to the exact HTTPS Vercel origin without a trailing slash.

On Vercel use the Vite preset, npm run build and dist. Set VITE_API_URL to the Render HTTPS origin without a trailing slash or /api. Redeploy after changes. Check GET /jobs and submit a synthetic resume before collecting personal data. Configure login rate limiting, retention and privacy notices before public recruitment.

