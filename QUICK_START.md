# CortexAI - Quick Start Guide

## Prerequisites

- Node.js v18+ installed
- Docker Desktop running (for Redis)
- Git installed
- All API keys configured in `.env` files

---

## 🚀 Starting the Application

### Option 1: Manual Start (Recommended for Development)

#### Step 1: Start Redis
```bash
cd backend
docker compose up -d
```

Verify Redis is running:
```bash
docker ps
```
You should see `backend-redis-1` running on port 6379.

#### Step 2: Start Backend Services

**Open 5 separate terminal windows:**

**Terminal 1 - Gateway (Port 8000):**
```bash
cd backend/gateway
npm run dev
```
Wait for: `gateway started at 8000` and `redis connected`

**Terminal 2 - Auth Service (Port 8001):**
```bash
cd backend/services/auth
npm run dev
```
Wait for: `auth started at 8001`, `redis connected`, `db connected`

**Terminal 3 - Chat Service (Port 8002):**
```bash
cd backend/services/chat
npm run dev
```
Wait for: `chat started at 8002`, `db connected`

**Terminal 4 - Agent Service (Port 8003):**
```bash
cd backend/services/agent
npm run dev
```
Wait for: `agent started at 8003`, `redis connected`, `db connected`

**Terminal 5 - Billing Service (Port 8004):**
```bash
cd backend/services/billing
npm run dev
```
Wait for: `billing started at 8004`, `db connected`

#### Step 3: Start Frontend

**Terminal 6 - Frontend (Port 5173):**
```bash
cd frontend
npm run dev
```
Wait for: `Local: http://localhost:5173/`

#### Step 4: Open Application
Navigate to: **http://localhost:5173**

---

### Option 2: PowerShell Script (Windows)

Create a file `start-all.ps1` in the project root:

```powershell
# Start Redis
Write-Host "Starting Redis..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; docker compose up"

Start-Sleep -Seconds 3

# Start Gateway
Write-Host "Starting Gateway..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend/gateway; npm run dev"

Start-Sleep -Seconds 2

# Start Auth Service
Write-Host "Starting Auth Service..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend/services/auth; npm run dev"

Start-Sleep -Seconds 2

# Start Chat Service
Write-Host "Starting Chat Service..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend/services/chat; npm run dev"

Start-Sleep -Seconds 2

# Start Agent Service
Write-Host "Starting Agent Service..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend/services/agent; npm run dev"

Start-Sleep -Seconds 2

# Start Billing Service
Write-Host "Starting Billing Service..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend/services/billing; npm run dev"

Start-Sleep -Seconds 3

# Start Frontend
Write-Host "Starting Frontend..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host "All services starting... Wait 10 seconds then open http://localhost:5173" -ForegroundColor Cyan
```

Run:
```bash
.\start-all.ps1
```

---

## 🧪 Testing the Application

### 1. Test Authentication
1. Open `http://localhost:5173`
2. Click "Sign in with Google"
3. Complete Firebase authentication
4. Verify user credits display in header

### 2. Test Chat Agent
- Type: "Hello, who are you?"
- Expected: AI introduces itself as CortexAI

### 3. Test Search Agent
- Type: "What are the latest AI news?"
- Expected: Real-time search results with images

### 4. Test Coding Agent
- Type: "Create a simple calculator webpage"
- Expected: Generates HTML, CSS, JS files in artifact editor

### 5. Test Vision Agent
- Type: "Generate an image of a sunset over mountains"
- Expected: Generated image with download link

### 6. Test PDF Agent
- Type: "Generate a PDF about machine learning basics"
- Expected: PDF download link

### 7. Test PPT Agent
- Type: "Create a presentation about climate change"
- Expected: PowerPoint download link

### 8. Test PDF RAG Agent
- Upload a PDF file
- Ask: "What is this document about?"
- Expected: AI answers based on PDF content

### 9. Test Image Analyzer Agent
- Upload an image
- Ask: "What's in this image?"
- Expected: Detailed image analysis

---

## 🔍 Troubleshooting

### Service Won't Start

**Check if port is already in use:**
```bash
# Windows
netstat -ano | findstr :8000
netstat -ano | findstr :8001
netstat -ano | findstr :8002
netstat -ano | findstr :8003
netstat -ano | findstr :8004
netstat -ano | findstr :5173

# Kill process (replace PID)
taskkill /PID <PID> /F
```

### Redis Connection Failed

**Check Redis status:**
```bash
docker ps -a | findstr redis
```

**Restart Redis:**
```bash
cd backend
docker compose down
docker compose up -d
```

### MongoDB Connection Failed

**Verify MongoDB URI in .env files:**
```bash
# Check connection string format
# Should be: mongodb+srv://username:password@cluster.mongodb.net/dbname
```

**Test MongoDB connection:**
```bash
# Install MongoDB Compass and test connection manually
```

### API Key Errors

**Verify API keys are set correctly:**
```bash
# In backend/services/agent/.env
# Check: GROQ_API_KEY, GOOGLE_GENAI_API_KEY, TAVILY_API_KEY, etc.
```

### Frontend Can't Connect to Backend

**Verify gateway is running:**
```bash
curl http://localhost:8000
# Should return: {"message":"hello from gateway v5"}
```

**Check CORS configuration:**
- Ensure `FRONTEND_URL` in gateway/.env matches frontend URL

---

## 🛑 Stopping the Application

### Stop All Services:
Press `Ctrl+C` in each terminal window.

### Stop Redis:
```bash
cd backend
docker compose down
```

---

## 📊 Service Health Check

Create a file `health-check.ps1`:

```powershell
Write-Host "CortexAI Health Check" -ForegroundColor Cyan
Write-Host "=====================`n" -ForegroundColor Cyan

$services = @(
    @{Name="Gateway"; URL="http://localhost:8000"},
    @{Name="Auth"; URL="http://localhost:8001"},
    @{Name="Chat"; URL="http://localhost:8002"},
    @{Name="Agent"; URL="http://localhost:8003"},
    @{Name="Billing"; URL="http://localhost:8004"}
)

foreach ($service in $services) {
    try {
        $response = Invoke-WebRequest -Uri $service.URL -TimeoutSec 2 -UseBasicParsing
        Write-Host "✅ $($service.Name) is running" -ForegroundColor Green
    } catch {
        Write-Host "❌ $($service.Name) is not responding" -ForegroundColor Red
    }
}

# Check Redis
try {
    $redisCheck = docker ps --filter "name=backend-redis-1" --format "{{.Status}}"
    if ($redisCheck -like "*Up*") {
        Write-Host "✅ Redis is running" -ForegroundColor Green
    } else {
        Write-Host "❌ Redis is not running" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Docker or Redis check failed" -ForegroundColor Red
}

Write-Host "`nFrontend: http://localhost:5173" -ForegroundColor Cyan
```

Run:
```bash
.\health-check.ps1
```

---

## 🔐 Environment Variables Reference

### Gateway
```env
PORT=8000
AUTH_SERVICE=http://localhost:8001
CHAT_SERVICE=http://localhost:8002
AGENT_SERVICE=http://localhost:8003
BILLING_SERVICE=http://localhost:8004
FRONTEND_URL="http://localhost:5173"
REDIS_URL="redis://localhost:6379"
```

### Auth Service
```env
PORT=8001
MONGODB_URI="mongodb+srv://..."
REDIS_URL="redis://localhost:6379"
```

### Chat Service
```env
PORT=8002
MONGODB_URI="mongodb+srv://..."
```

### Agent Service
```env
PORT=8003
MONGODB_URI="mongodb+srv://..."
GROQ_API_KEY="gsk_..."
GOOGLE_GENAI_API_KEY="AIzaSy..."
TAVILY_API_KEY="tvly-..."
OPENROUTER_API_KEY="sk-or-v1-..."
AWS_REGION="ap-south-1"
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_KEY="..."
AWS_BUCKET_NAME="..."
QDRANT_API_KEY="eyJ..."
QDRANT_URL="https://..."
CHAT_SERVICE="http://localhost:8002"
AUTH_SERVICE="http://localhost:8001"
REDIS_URL="redis://localhost:6379"
```

### Billing Service
```env
PORT=8004
MONGODB_URI="mongodb+srv://..."
AUTH_SERVICE="http://localhost:8001"
RAZORPAY_KEY_ID="rzp_test_..."
RAZORPAY_KEY_SECRET="..."
```

### Frontend
```env
VITE_FIREBASE_API_KEY="AIzaSy..."
VITE_SERVER_URL="http://localhost:8000"
RAZORPAY_KEY_ID="rzp_test_..."
```

---

## 📝 Notes

- All services use **nodemon** in dev mode for hot-reload
- Frontend uses **Vite** for instant HMR
- Redis must be running before starting any backend service
- Services can be started in any order after Redis
- Default user gets **100 free credits** on signup

---

## 🆘 Support

If you encounter issues:
1. Check `PHASE1_AUDIT_REPORT.md` for detailed bug fixes
2. Verify all `.env` files are present and populated
3. Ensure Docker Desktop is running (for Redis)
4. Check terminal output for specific error messages
5. Verify Node.js version (v18+ required)

---

**Happy Coding! 🚀**
