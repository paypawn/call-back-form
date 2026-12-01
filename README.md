# Secure Callback Form, Visitor Analytics & Admin Backend (Universal: Netlify, Vercel, Zeabur, Azure & Node.js)

A modern, production-ready **Callback Request Form** with an integrated **Admin Dashboard**, **Live Content & Logo Customizer**, **Visitor Analytics & IP Tracking**, **Zero-Config Cloud Database (Upstash Redis)**, and **Multi-Layer Anti-Bot Security Defense**.

Packaged as a **Universal ZIP (`callback-form-universal.zip`)** that works out-of-the-box on **Netlify**, **Vercel**, **Zeabur**, **Azure App Service (Free F1)**, **Koyeb**, **Serv00 / cPanel**, or any Node.js server &mdash; **without GitHub**.

---

## 📁 Project Structure

```
CALLBACKFORM/
├── index.html               # Public customer callback request form (with auto-fill & visitor tracking)
├── admin.html               # Password-protected admin dashboard & analytics console
├── server.js                # Universal standalone Node.js server (Zeabur, Azure, Koyeb, Serv00, local)
├── netlify.toml             # Netlify build, /api/* redirects, security headers & source protection
├── vercel.json              # Vercel serverless routing (/admin, dynamic transaction URLs) & security headers
├── package.json             # Node.js configuration (Nodemailer included, start: "node server.js")
├── schema.sql               # Optional SQL setup script for Supabase / PostgreSQL
├── README.md                # Complete documentation and setup guide
├── netlify/
│   └── functions/           # Individual Netlify Functions (auth, content, submit, leads, track, analytics, geo, send-email)
└── api/
    ├── auth.js              # Admin login & HMAC token verification
    ├── content.js           # Public & Admin content, branding, and autofill banner API
    ├── submit.js            # Public form submission endpoint with bot defense & email dispatch
    ├── leads.js             # Admin submissions management (filter, status, notes, delete)
    ├── track.js             # Visitor tracking endpoint (logs pageviews, client IP, device, referrer)
    ├── analytics.js         # Admin analytics endpoint (pageviews, unique visitors, device breakdown)
    ├── send-email.js        # Standalone Email API & Test Notification endpoint
    └── lib/
        ├── auth-helper.js   # Stateless cryptographic session tokens
        ├── db.js            # Universal database abstraction (Upstash Redis REST + Supabase + Fallback)
        ├── email.js         # Unified email engine (Normal SMTP + Mailtrap API)
        └── security.js      # 4-layer anti-bot validation & XSS sanitization
```

---

## 🗄️ Setting Up Persistent Free Database (100% Solved)

### Why submissions disappeared previously:
Vercel serverless functions are ephemeral. When no cloud database was connected or if Supabase tables/keys were missing, data held in lambda memory was wiped whenever Vercel cold-started.

### Option 1: Upstash Redis REST (RECOMMENDED &mdash; Zero SQL Tables &mdash; 30 Seconds)
**Upstash Redis** is the easiest serverless database on the internet. It requires **ZERO tables**, **ZERO SQL scripts**, and **ZERO migrations**!

1. Sign up for free at **[console.upstash.com](https://console.upstash.com/)** (Free forever, no credit card required).
2. Click **Create Database** (Name: `callback-db`, select Primary Free Tier).
3. Scroll down to the **REST API** section and copy:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
4. In your **Vercel Project Settings** &rarr; **Environment Variables**, add both variables.
5. Click **Redeploy** on Vercel.
6. Done! All callback submissions, customer follow-up notes, form settings, and visitor traffic logs are saved permanently forever!

### Option 2: Supabase (PostgreSQL)
If you already use Supabase:
1. Log into [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and execute the provided `schema.sql` to create `callback_leads` and `callback_settings`.
3. In **Project Settings** &rarr; **API**, copy:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Add both to your Vercel Environment Variables.

---

## 📊 Real-Time Visitor Analytics & IP Tracking

The form now includes built-in, lightweight visitor analytics that track:
- **Total Browser Hits (Pageviews)**: Real-time counter of total form loads.
- **Unique Visitors (Unique IPs)**: Distinct customer IP addresses tracked atomically.
- **Conversion Rate**: Submissions divided by unique visitors percentage.
- **Today's Visits & Today's Unique IPs**: Real-time traffic for the current day.
- **Device & Browser Breakdown**: Visual breakdown of Desktop vs. Mobile vs. Tablet, plus top browsers (Chrome, Safari, Firefox, Edge).
- **Referrer Sources**: Tracks whether visitors came from direct links, email buttons, or external CMS links.
- **Live Visitor Activity Table**:
  - Exact **Client IP Address** with a 1-click **Lookup IP ↗** button linking directly to IPinfo.io for geolocation, city, and ISP inspection.
  - Visit timestamp with relative elapsed time (e.g. "Just now", "3m ago").
  - Exact landing path and query parameters (highlights `[Pre-filled Link]` when customer details were passed).
  - Search filter by IP, device, browser, or path.
  - Auto-refresh toggle (updates every 30 seconds).

---

## ✨ Autofill Notification Banner Control (Edit or Remove)

When customers arrive via a link containing their details (`?name=...&email=...&ref=...` or `/TXN-12345`), a notice banner is displayed above the form.

In the Admin Dashboard (**Form Content & Logo Editor** &rarr; **Section 10**):
- **Show / Hide Toggle**: Check or uncheck **"Show Autofill Notice Banner on Form"**. When unchecked, the banner is completely removed from the form.
- **Customizable Message**: Edit the banner wording directly in the admin dashboard.
- **Live Preview**: See an instant live preview of the banner right inside the admin panel.

---

## 🔗 External CMS Pre-Fill Form Link Integration

To automatically pre-fill customer name, email, and transaction ID from another CMS (e.g. button click in your CRM or invoice portal):

### Format 1: Full Query Auto-Fill (Recommended)
```
https://<your-domain>/?name={{Name}}&email={{Email}}&ref={{TransactionID}}
```
* Customer lands on the form with **Full Name**, **Email Address**, and **Transaction Reference** automatically filled and highlighted!
* Customer only fills their phone number and submits.

### Format 2: Clean Path URL
```
https://<your-domain>/{{TransactionID}}?name={{Name}}&email={{Email}}
```
* Example: `https://<your-domain>/TXN-984210?name=Alex&email=alex@example.com`

---

## 🛡️ 4-Layer Anti-Bot Security Defense

1. **Invisible Honeypot Traps (`_hp_company`, `_hp_website`)**:
   - Hidden off-screen with CSS. Automated bots fill them and are immediately blocked.
2. **Time-Gate Speed Analysis**:
   - Forms submitted in under 2.5 seconds are rejected as automated bots.
3. **IP Rate Limiting**:
   - Maximum 6 submissions per 10 minutes per IP address.
4. **Cloudflare Turnstile (Optional)**:
   - Built-in site key and secret key support for invisible CAPTCHA defense.

---

## 🚀 Method 1: Upload to GitHub & Connect to Any Platform (Recommended)

Use `callback-form-github.zip`:

1. **Unzip** `callback-form-github.zip` into a folder on your computer.
2. **Create a new repository** on [github.com/new](https://github.com/new) (Public or Private).
3. **Upload the extracted files** to GitHub:
   - Either via **GitHub Web UI**: click **uploading an existing file** and drag all extracted files & folders (`index.html`, `admin.html`, `api/`, `netlify/`, `server.js`, `package.json`, `vercel.json`, `netlify.toml`, `.gitignore`, `.env.example`, etc.) into the page, then click **Commit changes**.
   - Or via **Terminal**:
     ```bash
     git init
     git add .
     git commit -m "Initial callback form setup"
     git branch -M main
     git remote add origin https://github.com/<your-username>/<your-repo>.git
     git push -u origin main
     ```
4. **Connect that GitHub repo to ANY free platform** (1-click auto-deploy):
   - **Netlify**: *Add new site* &rarr; *Import an existing project* &rarr; *GitHub* (auto-reads `netlify.toml` + installs `nodemailer` + builds `netlify/functions/`).
   - **Vercel**: *Add New Project* &rarr; *Import Git Repository* (auto-reads `vercel.json` + `/api/*.js`).
   - **Render / Railway / Koyeb / Zeabur**: *New Web Service* &rarr; *Connect GitHub* &rarr; Build Command: `npm install`, Start Command: `npm start` (auto-runs `server.js`).
5. **Add Environment Variables** in your chosen platform's dashboard:
   - `ADMIN_PASSWORD`: Your custom admin dashboard password (default fallback is `admin123456`).
   - `ADMIN_JWT_SECRET`: Any random secret string for session security.
   - `UPSTASH_REDIS_REST_URL`: Upstash REST URL (for permanent submissions & visitor analytics).
   - `UPSTASH_REDIS_REST_TOKEN`: Upstash REST Token.

---

## 🚀 Method 2: Deploy Without GitHub

### Option A: Deploy to Netlify via CLI
> **Important:** Netlify's browser drag-and-drop (`app.netlify.com/drop`) only uploads static HTML and does **not** build serverless functions. Use the Netlify CLI from your unzipped folder so `/api/*` backend functions work:

1. Unzip `callback-form-universal.zip` and open Terminal inside it:
   ```bash
   npm install
   npx netlify-cli deploy --prod
   ```
2. Follow the prompt (`Create & configure a new project` &rarr; accept `.` as publish directory).
3. Add your Environment Variables in **Netlify Dashboard &rarr; Site configuration &rarr; Environment variables**, then re-run `npx netlify-cli deploy --prod`.

### Option B: Direct Browser ZIP Upload (Zeabur / Azure Free F1 / Serv00)
1. Upload `callback-form-universal.zip` in **Zeabur Local Project**, **Azure Kudu `/ZipDeploy`**, or **cPanel/Serv00 File Manager**.
2. Set start command to `npm start` (`node server.js`) and add the Environment Variables above.

### Option C: Vercel
1. Drag and drop `callback-form-universal.zip` (or run `npx vercel --prod`) and set the Environment Variables above.
