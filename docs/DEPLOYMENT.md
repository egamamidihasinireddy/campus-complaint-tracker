# Deployment Guide

## Recommended Production Stack
- **Source Code:** GitHub
- **Database:** PostgreSQL (Render Postgres, Neon, Supabase, or Railway)
- **Backend API:** Render (or Railway / Fly.io)
- **Frontend SPA:** Vercel or Netlify

---

## Step 1: Push Code to GitHub
```powershell
git init
git add .
git commit -m "Initial commit - Campus Complaint Tracker"
git branch -M main
git remote add origin <YOUR_GITHUB_REPOSITORY_URL>
git push -u origin main
```

---

## Step 2: Deploy Backend & PostgreSQL on Render
1. Sign in to [Render](https://render.com) and click **New → Blueprint** (uses `backend/render.yaml`) OR create a PostgreSQL database and a Python Web Service manually.
2. Set the Web Service **Root Directory** to `backend`.
3. **Build Command:**
   ```bash
   pip install -r requirements-prod.txt && python manage.py collectstatic --noinput
   ```
4. **Start Command:**
   ```bash
   python manage.py migrate && python manage.py seed_data && gunicorn config.wsgi:application --bind 0.0.0.0:$PORT
   ```
5. Set Environment Variables:
   - `DJANGO_DEBUG=False`
   - `DJANGO_SECRET_KEY=<generate-strong-random-string>`
   - `DJANGO_ALLOWED_HOSTS=<your-service>.onrender.com`
   - `DATABASE_URL=<postgresql-connection-string>`
   - `FRONTEND_URL=https://<your-frontend>.vercel.app`
   - `CORS_ALLOWED_ORIGINS=https://<your-frontend>.vercel.app`
   - `CSRF_TRUSTED_ORIGINS=https://<your-frontend>.vercel.app`
   - *(Optional SMTP)* `EMAIL_ENABLED=True`, `EMAIL_HOST`, `EMAIL_PORT=587`, `EMAIL_USE_TLS=True`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`

> **Important:** After deployment, log in as Admin → **Locations & QR**, enter your deployed frontend URL (`https://<your-frontend>.vercel.app`) in the **QR Target Base URL** box, and regenerate QR codes so scanned codes always open the public URL instead of `localhost`.

---

## Step 3: Deploy Frontend on Vercel
1. Sign in to [Vercel](https://vercel.com) and import your GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: **Vite** (Build: `npm run build`, Output: `dist`).
4. Add Environment Variable:
   - `VITE_API_BASE_URL=https://<your-service>.onrender.com/api`
5. Click **Deploy**. (`frontend/vercel.json` is already configured for SPA route rewrites.)

*(For Netlify, set Base directory to `frontend`; `frontend/netlify.toml` handles build & redirects.)*

---

## Note on Media Storage in Production
Local filesystem media on ephemeral cloud containers resets on redeploy. For long-term production retention of uploaded photos and QR PNGs, attach a persistent disk or switch Django `DEFAULT_FILE_STORAGE` to AWS S3 / Cloudinary.
