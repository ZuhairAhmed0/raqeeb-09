# Raqeeb

Patient records and chronic follow-up POC: a Django REST backend in `backend/` and a Next.js frontend in `frontend/`.

## Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

The API is served at `http://localhost:8000/api/`. Optional environment variables: `DJANGO_SECRET_KEY`,
`DJANGO_DEBUG` (default `1`), `DJANGO_ALLOWED_HOSTS` (default `localhost,127.0.0.1`), `DJANGO_PUBLIC_URL` (the
address document links start with, default `http://localhost:8000`), `DJANGO_DB_PATH`, `CORS_ALLOWED_ORIGINS`
(default `http://localhost:3000`).

Tests: `python manage.py test`

## Frontend

```bash
cd frontend
npm install
cp .env.example .env && npm run dev
```

Open `http://localhost:3000`.

## Demo accounts

Created by `python manage.py seed_demo`. Run it again to reset them before each demo.

| Who | Phone | Password |
| --- | --- | --- |
| Amna (patient) | `0911000001` | `demo1234` |
| Khadija (patient) | `0911000002` | `demo1234` |
| Ibrahim (patient) | `0911000003` | `demo1234` |
| Dr. Osman (doctor) | `0922000001` | `demo1234` |
| Dr. Sara (doctor) | `0922000002` | `demo1234` |

The login page lists these accounts; tapping one logs in directly.

## Deploy to Render

The repository includes a ready-to-use `render.yaml` (Render Blueprint) that deploys both the backend and frontend services automatically.

### Option 1: 1-Click Blueprint (Recommended)
1. In your Render Dashboard, click **New +** -> **Blueprint**.
2. Connect your GitHub repository: `https://github.com/ZuhairAhmed0/raqeeb-09.git`.
3. Render reads `render.yaml` and provisions:
   - **raqeeb-backend**: Docker web service running Django + Gunicorn on port `$PORT`.
   - **raqeeb-frontend**: Docker web service running Next.js standalone on port `$PORT`.
4. Click **Apply**. Both services will build and deploy automatically!

### Option 2: Manual Web Services on Render

#### 1. Backend Service:
- **Type**: Web Service (Docker or Python)
- **Root Directory**: `backend` (if using Python) or leave root if pointing Dockerfile to `./backend/Dockerfile`
- **Build Command** (for Python): `./build.sh`
- **Start Command** (for Python): `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 3`
- **Environment Variables**:
  - `DJANGO_SECRET_KEY`: `<generate a random secret>`
  - `DJANGO_DEBUG`: `0`
  - `DJANGO_ALLOWED_HOSTS`: `.onrender.com,localhost,127.0.0.1`
  - `CORS_ALLOW_ALL_ORIGINS`: `1`

#### 2. Frontend Service:
- **Type**: Web Service (Docker or Node)
- **Root Directory**: `frontend` (if using Node) or leave root if pointing Dockerfile to `./frontend/Dockerfile`
- **Build Command** (for Node): `npm install && npm run build`
- **Start Command** (for Node): `npm run start -- -p $PORT`
- **Environment Variables**:
  - `NODE_ENV`: `production`
  - `API_URL`: URL of your backend (e.g. `https://raqeeb-backend.onrender.com` or `https://raqeeb-backend.onrender.com/api`)

## Deploy (VPS)

The VPS keeps a clone in `/var/www/ACS_raqeeb`. As root there, `./deploy.sh` pulls `main` and runs
`deploy/server.sh`: it creates `.env` with a random `DJANGO_SECRET_KEY` on the first run, builds and starts the
containers (`compose.yaml`), and on the first run also installs the nginx site and gets the certificate with
certbot. From a laptop: `git push && ssh -t cevehat sudo /var/www/ACS_raqeeb/deploy.sh`.

The backend migrates and resets the demo accounts with `seed_demo` each time it starts. Data and uploads live in
the `data` and `media` volumes. nginx sends `/api/documents/` to Django (127.0.0.1:8101) so signed document links
open directly, and everything else to Next.js (127.0.0.1:8100).

## More

Validation scenarios, expected results and the live demo check are in
[specs/001-patient-records/quickstart.md](specs/001-patient-records/quickstart.md). The API contract is in
[specs/001-patient-records/contracts/api.md](specs/001-patient-records/contracts/api.md).
