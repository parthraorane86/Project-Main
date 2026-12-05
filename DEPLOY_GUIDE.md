# Kriplo Prototype — Local & AWS EC2 `t3.micro` + Vercel Deploy Guide

## 1. Test Locally First (2 Terminals)

### Terminal 1 — FastAPI Backend + Gemini AI
```bash
cd backend
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env and paste your GEMINI_API_KEY
uvicorn main:app --reload --port 8000
```
Verify: Open `http://localhost:8000/docs` (Swagger UI).

### Terminal 2 — Next.js Frontend
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
Open `http://localhost:3000`.

---

## 2. Deploy Backend to AWS EC2 `t3.micro` (`api.kriplo.com`)

1. Launch **Ubuntu 24.04 LTS** on `t3.micro` with Security Group ports `22`, `80`, `443` open.
2. Point an **A record** `api.kriplo.com` → your EC2 Public IP (Elastic IP).
3. SSH into EC2 and install Python + Nginx + Certbot:
```bash
sudo apt update && sudo apt install -y python3-venv python3-pip nginx certbot python3-certbot-nginx
```
4. Upload `backend/` to `~/kriplo-backend`, create `.env` with your `GEMINI_API_KEY`, and start Uvicorn:
```bash
cd ~/kriplo-backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
nohup uvicorn main:app --host 127.0.0.1 --port 8000 > api.log 2>&1 &
```
5. Create `/etc/nginx/sites-available/api.kriplo.com`:
```nginx
server {
    listen 80;
    server_name api.kriplo.com;
    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```
6. Enable site & get free SSL:
```bash
sudo ln -s /etc/nginx/sites-available/api.kriplo.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.kriplo.com
```

---

## 3. Deploy Frontend to Vercel (`kriplo.com`)

1. Push `frontend/` to GitHub and import into **Vercel**.
2. Add Environment Variable:
   `NEXT_PUBLIC_API_URL = https://api.kriplo.com`
3. In Vercel → Project Settings → **Domains**, add `kriplo.com` and `www.kriplo.com` and add the DNS records Vercel gives you at your registrar.
