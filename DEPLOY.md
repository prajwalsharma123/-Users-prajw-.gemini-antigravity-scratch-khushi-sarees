# Deploying KHUSHI SAREES ERP

Your ERP stores all accounting, inventory, sales, customer, and supplier data in `erp-db.json` inside `DATA_DIR` (defaults to `./data`).
Because of this, deploy to a host with a **persistent disk/volume** (Render, Railway, or a Docker/VPS server) so your data is preserved across restarts and updates.

---

## Option 1: Deploy to Render (Easiest 1-Click Blueprint)

1. Push this folder to a private GitHub repository.
2. Go to [Render Dashboard](https://dashboard.render.com) -> **New +** -> **Blueprint**.
3. Connect your repository — Render automatically detects `render.yaml`, mounts a 1 GB persistent disk at `/app/data`, sets `DATA_DIR=/app/data`, and generates `AUTH_SECRET`.
4. Click **Apply**. Once live, open your `https://....onrender.com` URL and create/sign in with your owner account.

> **Note:** Render's persistent disk requires the Starter plan (or any paid plan). Both webcam scanning (`https://...`) and Voice Recognition work automatically on HTTPS!

---

## Option 2: Deploy to Railway

1. Push this folder to a private GitHub repository.
2. Go to [Railway](https://railway.app) -> **New Project** -> **Deploy from GitHub repo**.
3. In **Variables**, add:
   - `DATA_DIR=/app/data`
   - `AUTH_SECRET=<any-long-random-secret>`
4. In **Volumes**, click **Add Volume** and mount it at `/app/data`.
5. Railway uses `railway.json` to run `npm ci && npm run build` and `npm run start`.

---

## Option 3: Docker / Any VPS (DigitalOcean, Hostinger, AWS Lightsail, Ubuntu)

```bash
# Build the image
docker build -t khushi-sarees-erp .

# Run with persistent volume so data/erp-db.json is never lost
docker run -d \
  --name khushi-sarees \
  --restart unless-stopped \
  -p 3000:3000 \
  -e AUTH_SECRET="change-this-to-a-long-random-secret" \
  -e DATA_DIR=/app/data \
  -v khushi_sarees_data:/app/data \
  khushi-sarees-erp
```

---

## Migrating Your Existing Local Data

To carry over your current shop data to the live server, copy `data/erp-db.json` into the mounted `/app/data/erp-db.json` volume on your server (or use the **Export Backup** / **Settings** tools).
