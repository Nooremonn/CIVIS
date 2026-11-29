# CIVIS

Civic Infrastructure Vision Intelligent System — a citizen app for reporting potholes, road
cracks, open manholes and broken streetlights. A photo is analysed by a YOLO model, the report
is routed to the right department, and the user tracks its status.

```
mobile-frontend (Expo / React Native)  ──HTTP──▶  backend (Node/Express API)  ──HTTP──▶  ai-service (FastAPI + YOLO)
        Expo Go on the phone                      auth, reports, photos                   POST /detect
```

The phone only ever talks to the **backend** (one host, one port). Detection goes through
`POST /ai/detect`, which the backend proxies to the Python service, so there is no second IP to
configure and the AI service never has to be exposed to the network.

## What runs where

| Part | Folder | Port | Stack |
| --- | --- | --- | --- |
| Mobile app | `mobile-frontend` | 8081 (Metro) | Expo SDK 58, expo-router, React Native |
| API | `backend` | 5000 | Express, Mongoose, JWT, Multer |
| Detector | `ai-service` | 8001 | FastAPI, Ultralytics YOLO (`models/best.pt`) |

## 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # already done if .env exists
npm run dev
```

`http://localhost:5000/health` should answer `{"status":"ok"}`.

- **Database:** leave `MONGO_URI` empty and the server starts a temporary in-memory MongoDB
  (nothing to install, data resets when it stops). Put a real local/Atlas URI in `MONGO_URI`
  for persistent data.
- **OTP email:** with `EMAIL_USER` / `EMAIL_PASS` empty, the 6-digit code is printed in the
  backend terminal (`[DEV MODE] OTP for ...`) instead of being emailed.
- **AI:** `AI_SERVICE_URL` points at the detector. Set `AI_MOCK=true` to get fake detections
  without Python.

## 2. AI service

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate          # Windows (source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8001
```

`http://localhost:8001/health` lists the model classes.

## 3. Mobile app (Expo Go)

```bash
cd mobile-frontend
npm install
npx expo start
```

Scan the QR code with Expo Go. The API URL is detected automatically from the Metro host
(`http://<your-laptop-ip>:5000`), so no IP editing is needed as long as the phone and laptop are
on the same Wi-Fi. Override it in `mobile-frontend/.env` if you use a tunnel or a deployed API:

```
EXPO_PUBLIC_API_URL=https://your-api.example.com
EXPO_PUBLIC_USE_MOCKS=false
EXPO_PUBLIC_USE_MOCK_AI=false
```

- `EXPO_PUBLIC_USE_MOCKS=true` — the app runs entirely on fake data (no backend).
- `EXPO_PUBLIC_USE_MOCK_AI=true` — real backend, fake detection results.

## Flow

1. Sign up → backend creates the user and prints/emails an OTP.
2. Verify the OTP → JWT stored in `expo-secure-store`.
3. Home map → **Report a hazard** → camera + GPS → photo uploaded to
   `POST /ai/detect` (proxied to YOLO) → result shown.
4. **Confirm & Submit** → `POST /reports` (multipart: image, latitude, longitude, capturedAt,
   hazardType, confidence, roadType) → saved as `Pending`, routed to a department.
5. **My Reports** / map pins → `GET /reports/my`, `GET /reports/:id`.

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | – | `{ name, email, password, phone? }` → sends OTP |
| POST | `/auth/verify-otp` | – | `{ email, otp }` → `{ token, user }` |
| POST | `/auth/resend-otp` | – | `{ email }` |
| POST | `/auth/login` | – | `{ email, password }` → `{ token, user }` |
| GET | `/users/me` | ✔ | current user |
| PATCH | `/users/me` | ✔ | update name / phone |
| POST | `/ai/detect` | ✔ | form-data `photo` → `{ isHazard, hazardType, confidenceScore, severity, detectedClass, box }` |
| POST | `/reports` | ✔ | form-data `image`, `latitude`, `longitude`, `capturedAt?`, `clientId?`, `description?`, `roadType?`, `hazardType?`, `confidence?` |
| GET | `/reports/my` | ✔ | `?status=&page=&limit=` |
| GET | `/reports/:id` | ✔ | one report |
| GET | `/uploads/<file>` | – | uploaded photo |

Hazard values are shared by all three parts: `pothole`, `crack`, `manhole_hazard`,
`streetlight_broken` (the model also knows `manhole_good` / `streetlight_working`, which are
"no hazard" results).

## Troubleshooting

- **"Cannot reach the server"** — backend not running, or phone and laptop on different networks.
  Check `http://<laptop-ip>:5000/health` in the phone browser; allow Node through the firewall.
- **"Cannot reach the AI service"** — uvicorn is not running on port 8001, or
  `AI_SERVICE_URL` is wrong. Re-check `http://localhost:8001/health`.
- **Detection slow on first photo** — YOLO loads weights on the first request.
- **Windows firewall** — when Node asks for network access, allow it on private networks.
