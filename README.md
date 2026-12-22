# ApplyPilot AI

For the two-account Supabase backend and Vercel deployment, see [Cloud setup](CLOUD.md). The instructions below cover local mode with Supabase settings empty.

This Next.js and TypeScript beta covers finding Austrian opportunities, reviewing a candidate profile, preparing documents and keeping a manual application history. Nothing sends applications or email.

## Start

Use Node.js 24 LTS and npm. On a fresh checkout run `npm ci`, then `npm run setup` once. Setup refuses to overwrite an existing .env.local. This workspace has already been initialized. Run `npm run dev` and open [ApplyPilot](http://127.0.0.1:3000). For a production build on the same computer, stop development, run `npm run build` and `npm start`.

## First application

1. The dashboard opens with fictional example jobs, education and projects. Demo changes use browser session storage. In Settings, enter just the value after PILOT_A= or PILOT_B= from .env.local for a separate, initially empty workspace. Keep each key private. Each browser profile has one active account. Use separate browser profiles for concurrent sessions.
2. Open My profile. Upload a text PDF, DOCX or TXT up to 4 MB. Check suggested skills and email. Paste accurate evidence into the fields, include the source and confirm. Uploaded files are processed in memory. Only the profile and source name are saved. Scanned documents require OCR elsewhere.
3. Refresh Austrian feeds in Discover jobs. The app checks Bosch Group in Linz through SmartRecruiters (up to 20 listings), and Austrian Bitpanda and GoStudent roles via Greenhouse. Refresh adds unseen vacancies. It does not expire or update existing entries. Verify every vacancy at the employer before use. Add job also accepts supported posting URLs or manual descriptions.
4. Open a job and edit its requirements. Imported keywords start as unclassified preferences. Check required skills, language, hours, dates, eligibility and employer details. The eight-part score uses rule-based estimates, including availability field presence and document language. Scores do not determine eligibility. Watchlists filter existing results.
5. Prepare a draft. Choose a CV order and rebuild as needed. Review the cover letter and use the correct language throughout. Local templates retain the original language of your evidence. PDF and DOCX exports must pass a normalized text round trip. This does not certify layout, spelling, claim accuracy or ATS acceptance.
6. Queue for review. Submit yourself through the employer. Record the status in Tracker, which locks documents on submitted stages. Save channel and confirmation details in notes. Settings exports JSON or erases the workspace. Erasure keeps the sign-in key valid for an empty account.

## Optional AI

Set OPENAI_API_KEY in .env.local and restart. OPENAI_MODEL defaults to gpt-4.1-mini. The three opt-in tasks use the Responses API with storage disabled. CV and job extraction send up to 10,000 characters of edited text. Remove personal identifiers first. Letter drafting sends background, motivation, availability and job details. Check AI text independently. The quote filter does not establish that a claim is true.

PILOT_MONTHLY_REQUESTS defaults to 40 total attempts across both accounts per UTC month. The app records aggregate input and output tokens for successful responses. The additional estimated spending limit defaults to €10 per UTC month. Set the rates and limits described in [Cloud setup](CLOUD.md). Check provider billing separately.

## Boundaries and tests

The app binds to loopback. Keep it local. It uses a single Node process, 24-hour in-memory sessions and separate plaintext JSON files in .private with server-selected paths. Server restarts require sign-in again. Protect the computer and backups. Avoid editing an account in multiple tabs, since the latest full workspace save wins. Do not expose local mode to the internet. Automated submissions, scheduled monitoring and independent research across websites are outside this build.

Run `npm test` and `npx tsc --noEmit`. With the dev server running, `node smoke.mjs` uses headless Brave on macOS and the public feeds. Set BROWSER_PATH to another Chromium executable if needed. The smoke check runs in a fresh demo session and writes screenshots in /tmp.
