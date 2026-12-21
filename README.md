# CortexAI - Multi-Agent AI Platform

A powerful AI-powered multi-agent platform built with React, Node.js, LangChain, and LangGraph that provides intelligent assistance across multiple domains.

---

## 🌟 Features

### AI Agents
- **Chat Agent** - Conversational AI with memory
- **Search Agent** - Real-time web search with Tavily
- **Coding Agent** - Full-stack project generation
- **PDF Agent** - Professional PDF document generation
- **PPT Agent** - PowerPoint presentation generation
- **Vision Agent** - AI image generation
- **PDF RAG Agent** - PDF upload and question answering
- **Image Analyzer Agent** - AI-powered image analysis

### Core Features
- 🔐 Firebase Authentication
- 💳 Razorpay Payment Integration
- 📊 Credit-based Usage System
- 💬 Conversation Management
- 🎨 Monaco Code Editor Integration
- ☁️ AWS S3 File Storage
- 🧠 Redis Caching & Memory
- 📦 Vector Database (Qdrant)

---

## 🏗️ Architecture

### Microservices Architecture
```
├── Gateway (Port 8000)         # API Gateway & Reverse Proxy
├── Auth Service (8001)         # Firebase Auth & User Management
├── Chat Service (8002)         # Conversation & Message Storage
├── Agent Service (8003)        # LangGraph Multi-Agent System
└── Billing Service (8004)      # Razorpay Payment Processing
```

### Technology Stack

**Frontend:**
- React 19 + Vite
- Redux Toolkit
- TailwindCSS 4.3
- Monaco Editor
- React Markdown

**Backend:**
- Node.js (ES Modules)
- Express 5
- MongoDB + Mongoose
- Redis (ioredis)

**AI/ML:**
- LangChain
- LangGraph
- Groq (Llama 3.3)
- Google Gemini
- OpenRouter (DeepSeek)

**External Services:**
- Tavily Search API
- AWS S3
- Qdrant Vector DB
- Firebase Admin SDK
- Razorpay

---

## 🚀 Quick Start

### Prerequisites
- Node.js v18+
- Docker Desktop
- Git

### Installation

1. **Clone the repository:**
```bash
git clone <repository-url>
cd 1.cortexAI
```

2. **Install dependencies:**
```bash
# Backend services
cd backend/gateway && npm install
cd ../services/auth && npm install
cd ../services/chat && npm install
cd ../services/agent && npm install
cd ../services/billing && npm install

# Frontend
cd ../../frontend && npm install
```

3. **Configure environment variables:**
   - See `.env` files in each service directory
   - Update with your API keys and credentials

4. **Start Redis:**
```bash
cd backend
docker compose up -d
```

5. **Start all services:**
   - See `QUICK_START.md` for detailed instructions

6. **Open application:**
```
http://localhost:5173
```

---

## 📚 Documentation

- **[PHASE1_AUDIT_REPORT.md](./PHASE1_AUDIT_REPORT.md)** - Complete audit and repair documentation
- **[QUICK_START.md](./QUICK_START.md)** - Step-by-step startup guide
- **[BUGS_FIXED_SUMMARY.md](./BUGS_FIXED_SUMMARY.md)** - Summary of all bug fixes

---

## 🛠️ Development

### Running Services Individually

**Gateway:**
```bash
cd backend/gateway
npm run dev
```

**Auth Service:**
```bash
cd backend/services/auth
npm run dev
```

**Chat Service:**
```bash
cd backend/services/chat
npm run dev
```

**Agent Service:**
```bash
cd backend/services/agent
npm run dev
```

**Billing Service:**
```bash
cd backend/services/billing
npm run dev
```

**Frontend:**
```bash
cd frontend
npm run dev
```

---

## 🧪 Testing

### Health Check
```bash
# Check if all services are running
curl http://localhost:8000  # Gateway
curl http://localhost:8001  # Auth
curl http://localhost:8002  # Chat
curl http://localhost:8003  # Agent
curl http://localhost:8004  # Billing
```

### Build Frontend
```bash
cd frontend
npm run build
```

---

## 🔐 Environment Variables

### Required API Keys
- `GROQ_API_KEY` - Groq LLM API
- `GOOGLE_GENAI_API_KEY` - Google Gemini API
- `OPENROUTER_API_KEY` - OpenRouter API
- `TAVILY_API_KEY` - Tavily Search API
- `AWS_ACCESS_KEY_ID` - AWS S3
- `AWS_SECRET_KEY` - AWS S3
- `QDRANT_API_KEY` - Qdrant Vector DB
- `MONGODB_URI` - MongoDB Atlas
- `RAZORPAY_KEY_ID` - Razorpay
- `RAZORPAY_KEY_SECRET` - Razorpay

### Service URLs
```env
FRONTEND_URL=http://localhost:5173
AUTH_SERVICE=http://localhost:8001
CHAT_SERVICE=http://localhost:8002
AGENT_SERVICE=http://localhost:8003
BILLING_SERVICE=http://localhost:8004
REDIS_URL=redis://localhost:6379
```

---

## 📦 Project Structure

```
.
├── backend/
│   ├── gateway/              # API Gateway
│   ├── services/
│   │   ├── agent/           # AI Agent Service
│   │   │   ├── agents/      # Individual agent implementations
│   │   │   ├── config/      # LLM, DB, S3, Redis configs
│   │   │   ├── graph/       # LangGraph router & state
│   │   │   ├── routes/      # Express routes
│   │   │   ├── controllers/ # Business logic
│   │   │   └── utils/       # Helper functions
│   │   ├── auth/            # Authentication service
│   │   ├── billing/         # Payment service
│   │   └── chat/            # Conversation service
│   └── shared/
│       └── redis/           # Shared Redis client
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── features/        # API calls
│   │   ├── pages/           # Page components
│   │   ├── redux/           # Redux store
│   │   └── utils/           # Utilities
│   └── public/              # Static assets
└── docs/                    # Documentation
```

---

## 🐛 Known Issues

None. All bugs identified during Phase 1 audit have been fixed.

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

---

## 📄 License

ISC

---

## 👨‍💻 Development Status

**Phase 1:** ✅ Complete (Audit & Repair)  
**Phase 2:** ⏳ Pending (Memory Implementation)

---

## 🔗 Links

- **Frontend:** http://localhost:5173
- **API Gateway:** http://localhost:8000
- **Auth Service:** http://localhost:8001
- **Chat Service:** http://localhost:8002
- **Agent Service:** http://localhost:8003
- **Billing Service:** http://localhost:8004

---

## 📞 Support

For issues or questions, please refer to:
- [PHASE1_AUDIT_REPORT.md](./PHASE1_AUDIT_REPORT.md)
- [QUICK_START.md](./QUICK_START.md)
- [BUGS_FIXED_SUMMARY.md](./BUGS_FIXED_SUMMARY.md)

---

**Built with ❤️ using LangChain, LangGraph, and React**
