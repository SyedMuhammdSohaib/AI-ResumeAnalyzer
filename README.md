# AI Resume Analyzer

An AI-powered web app and Android app that analyzes a resume and gives clear, useful feedback: strengths, weaknesses, missing skills, and suggestions for improvement.

Built as a beginner-friendly MVP using **LangChain**, **FastAPI**, **Groq**, **Next.js** and **Expo (React Native)**.

**Get the Android app:** [download page](https://ai-resume-analyzer-huf5.vercel.app/download) (APK from [GitHub Releases](https://github.com/SyedMuhammdSohaib/AI-ResumeAnalyzer/releases/latest)).

## Features

- Upload your resume (PDF or Word .docx) and get an instant AI analysis
- ATS score, section-wise scores, strengths, weaknesses and suggestions
- Job match percentage and missing keywords (when you paste a job description)
- Feedback in **English, Roman Urdu, Urdu or Hindi**
- **Auto-improve**: AI finds the weakest lines in your resume and shows a before/after rewrite for each
- **Download improved CV**: AI rewrites your whole resume and gives you an editable Word (.docx) file or a PDF
- **Bullet rewriter**: paste a weak resume line and get 3 stronger versions
- **Cover letter generator**: a tailored cover letter from your resume + job description
- **Skill gap roadmap**: the skills you are missing for a target role, with time estimates, learning steps and free resources
- **Interview questions**: as many likely questions as you ask for (1-30, default 10) for your target role (technical, experience, behavioral, situational), each with why it is asked, a sample answer built from your resume and a tip
- **History**: past analyses and roadmaps with a chart of how your ATS score improves; saved in your browser, or in your account (on every device) when you log in
- **Optional accounts**: sign up or log in with email and password or with Google (Supabase Auth). Every tool still works without an account
- **Feedback**: rate the app (1-5 stars and an optional comment, once a day) and answer "Was this helpful? 👍 👎" under each tool's result, on the website and in the app
- Clean, modern web interface
- **Android app** with every tool, the same accounts and the same history as the website (see [Mobile App](#mobile-app-android))
- Fast responses powered by Groq's free cloud LLM API

## Tech Stack

| Layer     | Technology                     |
|-----------|--------------------------------|
| Frontend  | Next.js, React                 |
| Mobile    | Expo (React Native), Expo Router, EAS Build |
| Backend   | Python, FastAPI                |
| AI        | LangChain + Groq API           |
| Accounts  | Supabase Auth + Postgres (optional) |

## Project Structure

```
resume-analyzer/
├── backend/     # FastAPI server + LangChain logic
├── frontend/    # Next.js user interface
├── mobile/      # Expo (React Native) Android app
├── supabase/    # SQL for history, usage limits and settings, plus their checks
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.10+
- Node.js 18+
- A free API key from [Groq](https://console.groq.com)

### 1. Clone the repository

```bash
git clone https://github.com/SyedMuhammdSohaib/AI-ResumeAnalyzer.git
cd AI-ResumeAnalyzer
```

### 2. Set up the backend

```bash
cd backend
python -m venv venv
# Windows
venv\Scripts\activate
# Mac/Linux
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` to fill in your keys.

If the model gives a 404 for your key, set `GROQ_MODEL` to `openai/gpt-oss-120b` or `llama-3.3-70b-versatile`.

Start the server:

```bash
uvicorn app.main:app --reload
```

The API runs at `http://localhost:8000`, with interactive docs at `/docs`. The docs are turned off on Vercel.

### 3. Set up the frontend

Open a new terminal:

```bash
cd frontend
npm install
cp .env.example .env.local  # or set NEXT_PUBLIC_API_URL in your shell
npm run dev
```

The app runs at `http://localhost:3000`.

**Windows shortcut:** double-click `start-resume-analyzer.bat` in the project root. It starts both servers and opens the browser.

### 4. Quick API check (optional)

With the backend running:

```bash
cd backend
pip install httpx
python test_analyze.py
```

## Mobile App (Android)

The `mobile/` folder is an Android app built with Expo (SDK 58, React Native, Expo Router). It talks to the same backend and uses the same Supabase accounts as the website, so a result saved on the phone also shows on the website.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/login.jpg" width="160" alt="Login screen with Google and email login"></td>
    <td align="center"><img src="docs/screenshots/home.jpg" width="160" alt="Home tab with the latest ATS score and quick actions"></td>
    <td align="center"><img src="docs/screenshots/tools.jpg" width="160" alt="Tools tab listing all six tools"></td>
    <td align="center"><img src="docs/screenshots/results.jpg" width="160" alt="Analysis results with the ATS score and feedback"></td>
    <td align="center"><img src="docs/screenshots/history.jpg" width="160" alt="History tab with filters and saved results"></td>
  </tr>
  <tr>
    <td align="center"><sub>Login</sub></td>
    <td align="center"><sub>Home</sub></td>
    <td align="center"><sub>Tools</sub></td>
    <td align="center"><sub>Results</sub></td>
    <td align="center"><sub>History</sub></td>
  </tr>
</table>

- **Tabs:** Home, Tools, History and Profile.
- **All six tools:** Resume Analyzer, Auto-Improve (save or share the improved CV as DOCX or PDF), Bullet Rewriter, Cover Letter, Interview Prep and Skill Roadmap.
- **History** with filters for analyses, cover letters, interview prep and roadmaps. It is kept on the phone, or in the account when logged in.
- **Accounts** are optional ("Continue without an account"): email and password, forgot password, and Google. In the installed app, Google login uses Android's own account sheet; in Expo Go it opens the browser.
- **Profile:** today's AI requests left, backend status, the feedback language (remembered), and the admin screen for admins.

### Run it on your phone (Expo Go)

You need Node.js 22.13+, the **Expo Go** app on an Android phone, and the phone on the same Wi-Fi as your PC.

```bash
cd mobile
npm install
cp .env.example .env
npx expo start --go
```

Scan the QR code with Expo Go. The `--go` flag is needed because the project also supports development builds (see below).

Set these in `mobile/.env`, then restart `npx expo start`, because the values are read when it starts:

| Variable | What it is |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | The backend. For a local backend, start it with `uvicorn app.main:app --host 0.0.0.0 --port 8000` and use your PC's Wi-Fi IP, e.g. `http://192.168.1.10:8000`. `127.0.0.1` does not work: on the phone it means the phone itself. Or use your deployed backend. |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Optional, for accounts. The same values as the website's `NEXT_PUBLIC_SUPABASE_*`. Never the `service_role` key. |
| `EXPO_PUBLIC_SITE_URL` | Optional. The website's address, so sign-up and password-reset emails open its `/auth/callback` and `/reset-password` pages, and Profile shows a **Privacy Policy** link to its `/privacy` page. Empty = no Privacy Policy link. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Optional. Turns on native Google login in app builds (see below). |
| `EXPO_PUBLIC_SENTRY_DSN` | Optional. Sends crash and error reports to Sentry (see below). |

For Google login in Expo Go, add `exp://**` and `resumeanalyzer://**` to Supabase's **Redirect URLs**.

### Build the APK (EAS)

[EAS Build](https://docs.expo.dev/build/introduction/) builds the app in the cloud, so Android Studio is not needed. You need a free Expo account.

```bash
npm install -g eas-cli
eas login
cd mobile
eas build -p android --profile preview
```

When it finishes, open the link it prints on the phone and install the APK. EAS does not read `mobile/.env`: set the same `EXPO_PUBLIC_*` variables in the project's **preview** environment on [expo.dev](https://expo.dev) (or with `eas env` commands).

| Profile (`eas.json`) | What you get |
| --- | --- |
| `preview` | The installable app (APK). Each build raises the Android `versionCode` by itself (`autoIncrement`, stored on EAS), so a new APK installs over the old one. |
| `development` | A development build: like Expo Go, but with this app's native code (needed to test native Google login). Install it, then run `npx expo start` without `--go`. |

If you fork the project, remove `owner` and `extra.eas` from `mobile/app.json` and run `eas init` to link it to your own Expo account. Change `android.package` and `updates.url` too.

### Release a new APK (GitHub Releases)

The website's `/download` page links to `AI-Resume-Analyzer.apk` in the newest [GitHub release](https://github.com/SyedMuhammdSohaib/AI-ResumeAnalyzer/releases). The **Release APK** workflow (`.github/workflows/release-apk.yml`) makes those releases.

One-time setup: create an access token on expo.dev (**Account settings → Access tokens**) and add it in GitHub under **Settings → Secrets and variables → Actions** as `EXPO_TOKEN`.

- **New build:** push a version tag. The workflow builds the APK on EAS (`preview` profile and environment), then creates the release with the APK and its SHA-256 checksum.

  ```bash
  git tag v1.0.1
  git push origin v1.0.1
  ```

- **No new build:** in GitHub, **Actions → Release APK → Run workflow**, type a tag such as `v1.0.1` and leave **new_build** off. It releases the latest finished `preview` build from EAS. This saves builds on the free EAS plan, which has a monthly limit.

The download page checks GitHub for a new release once an hour. Until the first release it says the app is coming soon. Release APKs use the `preview` channel, so `eas update` reaches them too.

### Publish an update without a new APK (EAS Update)

Changes to the app's JavaScript (screens, text, styles, logic) can reach installed APKs without a new build:

```bash
cd mobile
eas update --channel preview --environment preview --message "What changed"
```

- `--environment preview` takes the `EXPO_PUBLIC_*` values from the EAS **preview** environment, not from `mobile/.env`.
- The app downloads the update the next time it is opened and runs it on the launch after that. In **Profile → App version**, tap to check now, then tap again to restart into it.
- Each update only goes to builds with the same **runtime version** (`runtimeVersion: { "policy": "fingerprint" }` in `app.json`). It changes by itself when native code changes, such as a new native package, the icon or `app.json` settings. Then build a new APK instead. Both `eas update` and the build's page on expo.dev show the runtime version. If they differ, the update will not reach that APK.
- Expo Go and development builds do not use EAS Update.

### Crash reports (optional, Sentry)

With `EXPO_PUBLIC_SENTRY_DSN` set, the app sends crashes (JavaScript and native) and errors to a Sentry **React Native** project. Without it, Sentry is not started. It needs an app build (APK); a new APK is needed once after adding Sentry, because it has native code.

`mobile/src/lib/monitoring.ts` and `sentryScrub.ts` send no personal data:

- No user, no IP address (`sendDefaultPii: false`), no screenshots or view hierarchy, no session replays, no tracing and no console logs.
- Breadcrumbs keep screen changes and which request was made (method, address without the query, status). Taps, console messages and request bodies are dropped.
- Before sending, every message has emails, file names and keys masked and is cut to 160 characters.

EAS **preview** environment variables:

| Variable | Visibility | What it is |
| --- | --- | --- |
| `EXPO_PUBLIC_SENTRY_DSN` | Plain text | The project's DSN. |
| `SENTRY_ORG`, `SENTRY_PROJECT` | Plain text | Your Sentry organization and project slugs, for uploading source maps. |
| `SENTRY_AUTH_TOKEN` | **Secret** | A Sentry auth token (Settings → Auth Tokens), for uploading source maps. Never in the app or in git. |

With these, an EAS build uploads its source maps, so reports show the real file and line. Without the last three, set `SENTRY_DISABLE_AUTO_UPLOAD` = `true` instead, or the build may fail trying to upload.

After an `eas update`, upload that update's source maps too:

```bash
cd mobile
eas env:exec preview "npx @sentry/expo-upload-sourcemaps dist"
```

### Native Google login (optional)

Without this, the app's Google button uses the browser. With it, the installed app shows Android's Google account sheet.

1. Get the SHA-1 of the app's signing key: `eas credentials -p android`, then pick the build profile.
2. In Google Cloud Console → **Credentials**, create an **OAuth client ID** of type **Android** with the app's package name (`android.package` in `mobile/app.json`) and that SHA-1. If `preview` and `development` use different keys, create one client for each.
3. In Supabase → **Authentication → Providers → Google → Client IDs**, keep the web client ID first and add the Android client ID(s) after it, comma-separated. Leave **Skip nonce check** off: the app sends a fresh nonce with every login.
4. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the **web** client ID (the one Supabase's Google provider uses) in `mobile/.env` and in the EAS environment, then build again.

If the account sheet closes by itself with no error, the SHA-1 or package name in Google Cloud does not match the build.

## Tests

Every pull request runs four checks on GitHub Actions (`.github/workflows/ci.yml`):

- **Backend tests** (`backend/tests`): upload handling (including oversized and "zip bomb" Word files), admin access rules, daily limits, model fallback and admin model order. Supabase and the AI models are replaced by in-memory fakes, so no keys or network are needed.
- **Database security checks** (`supabase/tests`): the SQL scripts run twice on a real PostgreSQL, then the checks confirm that each user can only see their own history, nobody can edit it, results have a size cap, deleting an account deletes its history, and the usage and settings tables are closed to the browser.
- **Frontend build** (`frontend/`): Vitest unit tests (`frontend/__tests__`: file checks and API errors, browser and account history, login error messages, and the resume upload, score ring and copy button components), then `next build`.
- **Mobile app checks** (`mobile/`): TypeScript, Jest unit tests (`mobile/src/**/__tests__`: file checks, API errors, History dates, the saved feedback language and native Google login with its nonce) and `expo-doctor`.

Run them locally:

```bash
cd backend
pip install -r requirements-dev.txt
python -m pytest

# Database checks: needs PostgreSQL and the usual PG* variables pointing at an empty database
bash ../supabase/tests/run.sh

# Website
cd ../frontend
npm test

# Mobile app
cd ../mobile
npm test
npx tsc --noEmit
```

## How It Works

1. The user uploads a resume from the website or the Android app.
2. The FastAPI backend extracts the text from the file.
3. LangChain sends the text to a Groq-hosted LLM with a carefully written prompt.
4. The analysis is returned to the website or app and displayed to the user.

### API endpoints

| Method | Path            | What it does                                                      |
|--------|-----------------|-------------------------------------------------------------------|
| GET    | `/health`       | Health check                                                      |
| GET    | `/usage`        | Today's AI requests for this visitor or logged-in user: `limit`, `used`, `remaining`, `guest` (uses none) |
| POST   | `/analyze`      | Form: `file` (PDF or DOCX), optional `job_description`, `language` |
| POST   | `/rewrite`      | JSON: `{ "text": "...", "job_description": "..." }` → 3 rewrites  |
| POST   | `/improve`      | Form: `file` (PDF or DOCX), optional `job_description` → weak lines + fixes |
| POST   | `/improved-cv/markdown` | Form: same as `/improved-cv` → `{ "markdown": "..." }` (the AI-written CV, without a file) |
| POST   | `/render-cv`    | JSON: `{ "markdown": "...", "format": "docx" \| "pdf" }` → file, no AI call |
| POST   | `/improved-cv`  | Form: `file` (PDF or DOCX), optional `job_description`, `rewrites`, `format` (`docx` or `pdf`) → file |
| POST   | `/cover-letter` | Form: `file` (PDF or DOCX), `job_description` → cover letter text |
| POST   | `/skill-roadmap` | Form: `file` (PDF or DOCX), optional `job_description`, `target_role`, `language` → learning roadmap |
| POST   | `/interview-questions` | Form: `file` (PDF or DOCX), optional `job_description`, `target_role`, `language`, `count` (1-30, default 10) → interview questions with sample answers |
| POST   | `/feedback/rating` | JSON: `{ "rating": 1-5, "comment": "..." \| null, "platform": "web" \| "android" }`. One per person per day (409 after that) |
| POST   | `/feedback/helpful` | JSON: `{ "tool": "analysis" \| "auto_improve" \| "bullet_rewriter" \| "roadmap" \| "interview" \| "cover_letter", "helpful": true \| false, "platform": ... }`. Only the tool's name is saved, never the result |
| GET    | `/admin/feedback` | Admin only: average rating, stars, people, recent comments and 👍/👎 per tool |

## Deployment

### Backend (Vercel, free, no card needed)

The backend includes `backend/api/index.py` and `backend/vercel.json`, so it can run on Vercel as a Python serverless function.

1. In [Vercel](https://vercel.com), click **Add New → Project** and import this repository.
2. Set **Root Directory** to `backend` and **Framework Preset** to **Other**.
3. Add environment variables: `GROQ_API_KEY`, `GROQ_MODEL`, `ALLOWED_ORIGINS` and optionally `GROQ_FALLBACK_MODEL` (see the table below).
4. Deploy, then open `https://<your-backend>.vercel.app/health`. It should return `{"status":"ok"}`.

### Backend (Render, alternative)

1. Create a new [Render](https://render.com) Web Service and connect this repository.
2. Use the following settings:
   - **Runtime:** Python 3.12 (or compatible)
   - **Build Command:** `pip install -r backend/requirements.txt`
   - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (Render sets `$PORT`; the included `backend/Dockerfile` also works if you prefer a Docker deploy)
3. Add the following environment variables under **Environment**:
   
   | Variable | Description | Example |
   | --- | --- | --- |
   | `GROQ_API_KEY` | Your Groq API key | `gsk_...` |
   | `GROQ_MODEL` | LLM model to use | `openai/gpt-oss-120b` (or `llama-3.3-70b-versatile`) |
   | `GROQ_FALLBACK_MODEL` | Optional. Backup model used when `GROQ_MODEL` hits its free rate limit | `llama-3.3-70b-versatile` |
   | `GROQ_FALLBACK_MODELS` | Optional. More Groq models to try, in order, comma-separated | `openai/gpt-oss-20b,llama-3.1-8b-instant` |
   | `GEMINI_API_KEY`, `GEMINI_MODEL` | Optional. Google Gemini, tried after every Groq model (key from aistudio.google.com). Use a light model: heavier ones such as `gemini-3.8-flash` do not answer the Admin **Check usage** test within its 20 seconds | `gemini-3.5-flash-lite` |
   | `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Optional. OpenRouter, tried last | a model ID ending in `:free` |
   | `DAILY_LIMIT_GUEST`, `DAILY_LIMIT_USER` | Optional. AI requests per day for visitors and logged-in users (needs `supabase/usage.sql`) | `5`, `20` |
   | `ALLOWED_ORIGINS` | Comma-separated list of allowed frontend origins (CORS) | `https://your-app.vercel.app,http://localhost:3000` |
   | `SENTRY_DSN` | Optional. Sends backend errors to [Sentry](https://sentry.io) (see below) | from Sentry → Project Settings → Client Keys |

4. Deploy the service. Your backend URL will be something like `https://your-backend.onrender.com`.

### Error reports (optional, Sentry)

Set `SENTRY_DSN` on the backend (in `backend/.env` locally, and in the Vercel backend project's environment variables) to get an email and a stack trace when something breaks. Leave it empty and nothing is sent. The free Sentry plan is enough.

`backend/app/monitoring.py` sends errors only, with no personal data:

- Only `logger.error` and unexpected crashes are reported. Expected answers (wrong file, daily limit, every AI model busy) are not.
- The SDK's own collection is turned off: user info, cookies, headers, query strings, request and response bodies (the resume file), AI prompts and answers, and the variables inside functions.
- Before anything is sent, the request and user are removed, exception messages are dropped (only the error type and the place in the code are kept), and log messages have emails, file names and keys masked and are cut to 160 characters.
- There is no performance tracing, profiling or log upload.

`backend/tests/test_monitoring.py` uploads a resume with an email and a CV line, makes the AI fail, and checks that none of it is in what would be sent.

### Frontend (Vercel)

1. Import this repository into [Vercel](https://vercel.com).
2. Set the project root to `frontend` in Vercel project settings.
3. Add the following environment variable:
   
   | Variable | Description | Example |
   | --- | --- | --- |
   | `NEXT_PUBLIC_API_URL` | Base URL of your deployed backend (no trailing slash) | `https://your-backend.onrender.com` |

4. Deploy. The frontend will call `${NEXT_PUBLIC_API_URL}/analyze`.
5. Update `ALLOWED_ORIGINS` on your Render backend to include your new Vercel URL.

### Accounts (optional, Supabase)

Sign up and log in are off until these steps are done; the site works normally without them.

1. Create a free project at [Supabase](https://supabase.com).
2. In **Project Settings → API**, copy the **Project URL** and the **anon public** key. Add them to the frontend's Vercel project as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then redeploy. Never use the `service_role` key in the frontend.
3. In **Authentication → URL Configuration**, set **Site URL** to your frontend URL and add these **Redirect URLs** (plus the same with `http://localhost:3000` for local development):
   - `https://your-app.vercel.app/auth/callback`
   - `https://your-app.vercel.app/reset-password`
4. **Google login:** in Google Cloud Console create an OAuth client (type "Web application") with the authorized redirect URI `https://<your-project>.supabase.co/auth/v1/callback`. Then in Supabase **Authentication → Providers → Google**, turn it on and paste the client ID and secret.
5. **History on every device:** open **SQL Editor → New query**, paste the contents of [`supabase/history.sql`](supabase/history.sql) and click **Run**. It creates the `history` table with row-level security, so each user can only read and delete their own results. Until this runs, logged-in users' history is kept in their browser and the History page says the table is missing.
6. **Email sign up:** Supabase sends a confirmation email by default. Its built-in email service is rate-limited and meant for testing, so set up a custom SMTP provider under **Authentication → Emails** before real users sign up. If you turn off "Confirm email", new users are logged in straight after sign up.

**Staying on Groq's free tier:** free limits are counted per model, per minute and per day, and are shared by everyone using the app. Three things stretch them:

1. **Fallback models.** When a model is rate limited, the request moves down this list: `GROQ_MODEL`, `GROQ_FALLBACK_MODEL`, each model in `GROQ_FALLBACK_MODELS`, then Gemini and OpenRouter if configured. A fallback that fails for another reason (e.g. a wrong model name) is skipped. When every model is limited, the app shows how long to wait.
2. **Other providers (optional).** Gemini and OpenRouter are called through their OpenAI-compatible APIs. On free plans they may use prompts to improve their services; the Privacy Policy says so.
3. **Daily limits per person.** Run [`supabase/usage.sql`](supabase/usage.sql) in the Supabase SQL Editor (it needs the admin variables above). Each AI request then counts against a daily limit: `DAILY_LIMIT_GUEST` for visitors (counted by a keyed hash of their IP, default 5) and `DAILY_LIMIT_USER` for logged-in users (default 20). Admins have none, `0` turns a limit off, and counts reset at midnight UTC. Failed requests don't count. Until the SQL is run, limits are skipped with a warning in the logs.

Auto-Improve asks the AI for the improved CV once and builds both the .docx and the PDF from it.

### Admin dashboard (optional)

`/admin` shows sign-up and usage numbers, a 30-day sign-up chart and a searchable user list, where an admin can view a user's saved history, block or unblock them, or delete their account (which also deletes their history). Admins can't block or delete their own account. An **AI models** card manages the fallback list:

- **Check usage** sends a one-word prompt to every configured model and shows which ones work, which are rate limited and which are misconfigured (wrong model name or API key). For Groq models it also shows the share of today's requests already used and when it resets, read from Groq's rate-limit headers. Gemini and OpenRouter don't report usage. Each model has 20 seconds to answer, so a heavy model (e.g. `gemini-3.8-flash`) can show as failing here while a light one (`gemini-3.5-flash-lite`) passes. Each check uses a little of each model's free limit, so it only runs when clicked. A warning appears when the main model has used 80% of today's requests.
- **Reorder and turn off models** (↑ ↓, Make main, Turn off/on, Save order) to switch to another model before the main one runs out, without a redeploy. The order is saved in Supabase, so run [`supabase/settings.sql`](supabase/settings.sql) once. Every server picks it up within about 30 seconds. Models are still added or removed with the environment variables; new ones go to the end of a saved order. "Reset to default order" goes back to the environment's order.
- **Feedback** shows the average rating, how many stars each rating got, how many people gave feedback, the 20 newest comments and the 👍/👎 count for each tool (a **Feedback** tab in the app). Run [`supabase/feedback.sql`](supabase/feedback.sql) once. The backend saves feedback with the service role: the table allows no reads or writes from the browser or the app, and a user's feedback is deleted with their account. Guests are counted by the same keyed IP hash as the daily limits. Until the SQL is run, sending feedback says it is not set up yet, and the dashboard says how to set it up.

Add these to the **backend** Vercel project and redeploy:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` / secret key (Project Settings → API Keys). It can read and delete every user's data: backend only, never in the frontend or git. |
| `ADMIN_EMAILS` | Comma-separated emails allowed to open `/admin` |

Every admin request sends the user's login token; the backend checks it with Supabase and requires a confirmed email in `ADMIN_EMAILS`. Keep "Confirm email" on in Supabase so nobody can sign up with an admin's address. The "Admin dashboard" link appears in the sidebar only for admins.

**Notes:**
- Keep secrets out of version control. The repo already ignores `.env` and related files. See `backend/.env.example` and `frontend/.env.example`.
- CORS is read from `ALLOWED_ORIGINS` (comma-separated). By default it allows `http://localhost:3000` for local development.
- The frontend reads the backend URL from `process.env.NEXT_PUBLIC_API_URL` (falls back to `http://127.0.0.1:8000` for local development).

## Future Improvements

- Mock interview chat with feedback on your answers
- Download the analysis as a PDF report

## Author

**Syed Muhammad Sohaib**
GitHub: [@SyedMuhammdSohaib](https://github.com/SyedMuhammdSohaib)

## License

This project is open source and available for learning purposes.
