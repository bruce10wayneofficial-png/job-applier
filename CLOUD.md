# ApplyPilot on Supabase and Vercel

## Create the two accounts

1. Use a dedicated Supabase project. Disable new user signups in Auth. Enable email and password sign-in. Create two email users with confirmed email addresses and separate passwords in Authentication → Users. Use a secure channel for credentials. There is no public registration or password reset screen in this release.
2. Run [the schema migration](supabase/migrations/202612220001_applypilot.sql) once in the project's SQL editor as the database administrator. It creates four tables, the private pilot-documents bucket, access policies and transaction functions. If you already manage migrations via Supabase CLI, apply that file through your normal migration process instead.
3. Copy [members.sql](supabase/members.sql) into the SQL editor, replace both example emails there, and run once. Confirm two rows in public.pilot_members. Slots 1 and 2 are the only available memberships. Do not commit the real emails. Disabling signups alone does not grant access.
4. Use a fresh project or audit any existing storage policies. Permissive policies on the same operation can grant additional access. Do not make the bucket public. Deleting a membership cascades to its workspace and application records. Erase the member's files before removing a membership.

## Configure and deploy

Fill the blank values in .env.local for local integration testing and set the same variables in the Vercel project before building. [.env.example](.env.example) contains names and illustrative limits only. Do not upload .env.local or .private. No direct database password is used.

- NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY enable the cloud sign-in flow. The backend also accepts SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY as server-only overrides. Use one matching pair.
- SUPABASE_SECRET_KEY is exclusively for the server's aggregate usage and budget functions. It must never have a NEXT_PUBLIC_ prefix. Leave both this and OPENAI_API_KEY blank to disable AI. Other operations run using each user's authenticated session.
- Do not set PILOT_A or PILOT_B on Vercel. The Vercel environment and partial Supabase configuration fail closed when project settings are missing. Local mode uses separate data. Nothing automatically transfers existing JSON files to the cloud.
- Import the private repository as a Next.js project in Vercel. Use the repository root, Node 24, npm ci and npm run build. Keep the Node runtime and standard Next.js output. No static export is required. Use separate Supabase projects for previews or leave previews unconfigured. Redeploy after variable changes.
- The API uses server-managed HTTP-only cookies. Use HTTPS in production. Uploaded documents are capped at 4 MB, and the workspace payload must fit in a 4.2 MB request. The app saves the full profile, jobs and watchlist together and updates the per-vacancy application table in the same transaction. On a conflict, export unsaved edits before reloading. The export contains JSON, not the private file contents.
- My profile imports can retain the original in private Storage. PDF and DOCX exports also archive a copy. Download and remove individual copies from Documents. Erase private data deletes the workspace and private files, retaining the Auth account and usage ledger. Database and Storage deletion are separate operations. If file removal fails, sign back in and retry.

## Shared monthly limits

PILOT_MONTHLY_REQUESTS defaults to 40 and PILOT_MONTHLY_EUR defaults to 10. Either can be zero to disable calls. Both reset by UTC month. The input and output EUR rates per million tokens default to 1 and 4 for planning. Set them to conservative estimates for your model, currency conversion and desired margin. These are configurable estimates, not provider prices or a guarantee about invoices.

Before each request a database lock protects the combined budget. The reservation estimates input using the serialized request byte count plus 2,048 tokens of overhead and allows 1,000 output tokens. Settlement uses reported token counts. Failures with no usage information remain reserved for the month. Settings shows combined request count, tokens, estimated cost and unsettled requests. Usage records contain no prompts or documents. Set separate provider billing controls as appropriate.

## Verify the deployment

- Sign in with each member in separate browser profiles. Save different profile names, use the same vacancy in both, change one stage, then reload both accounts. Verify the other account is unchanged.
- Import a non-sensitive text file. Confirm only its owner can list, download and remove it. Verify PDF and DOCX exports at the deployed URL. Check that unauthenticated visitors see the sign-in form.
- Set a zero limit first and confirm AI calls are blocked. Restore the desired limit, then use an approved sample draft and check Settings for usage.
- Run npm test for local PostgreSQL policy checks with simulated Auth and Storage schemas. Run npm run build then npm run test:cloud for the production API against a local Supabase HTTP stand-in. Neither test provisions or contacts a live Supabase project.
