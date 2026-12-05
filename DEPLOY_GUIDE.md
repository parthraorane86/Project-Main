# Kriplo Working Prototype v0.3 — Quick Start

## Local API Key
- Your Google API key is stored in `api/gemini_key.txt` and `api/` is listed in `.gitignore` so it will never be pushed to GitHub.
- When you deploy to AWS/Vercel later, set `GEMINI_API_KEY` as an environment variable.

## Run Locally
1. Delete any old `backend/kriplo.db` so all 31 synthetic providers & documents seed cleanly.
2. Terminal 1 (`backend/`): `pip install -r requirements.txt && uvicorn main:app --reload --port 8000`
3. Terminal 2 (`frontend/`): `npm install && npm run dev`
4. Open `http://localhost:3000`.
