<div align="center">

# CortexAI

### Production-Grade Multi-Agent AI Platform & Microservices Orchestration Engine

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)
[![LangGraph](https://img.shields.io/badge/LangGraph-Multi--Agent-1C3C3C?style=flat-square)](https://langchain-ai.github.io/langgraph/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-Sessions%20%26%20Memory-DC382D?style=flat-square&logo=redis&logoColor=white)](https://redis.io/)
[![Qdrant](https://img.shields.io/badge/Qdrant-Vector%20DB-DC244C?style=flat-square)](https://qdrant.tech/)
[![AWS](https://img.shields.io/badge/AWS-S3%20%7C%20ECR%20%7C%20ECS%20%7C%20CloudFront-232F3E?style=flat-square&logo=amazonwebservices&logoColor=white)](https://aws.amazon.com/)

A distributed, full-stack multi-agent AI platform combining **LangGraph orchestration**, **8 specialized AI agents**, **shared cross-turn context & RAG**, **multi-provider LLM routing**, **Redis-backed session security**, and **Razorpay credit billing** across 5 independently deployable microservices.

[Architecture](#-system-architecture) • [Agents](#-the-8-specialized-agents) • [Key Engineering Highlights](#-key-engineering-highlights) • [Tech Stack](#%EF%B8%8F-tech-stack) • [Quick Start](#-quick-start)

</div>

---

## ✨ What Makes CortexAI Different

Most AI demos wrap a single prompt around one LLM API. **CortexAI** is engineered as a **production-style distributed system** with real isolation, stateful multi-turn context, artifact persistence, and automated monetization:

- **Stateful LangGraph Orchestration**: Every request passes through a `contextLoader → router → specialist agent` graph that automatically hydrates conversation history, previously generated artifacts (code projects, images), and previously uploaded files (PDFs, images) from MongoDB, Qdrant, and S3.
- **8 Purpose-Built Specialized Agents**: Conversational chat, live web search, full-stack code generation with Monaco Editor previews, PDF generation, PowerPoint generation, image generation, PDF RAG Q&A, and multimodal image analysis.
- **Multi-Provider LLM Routing**: Purpose-matched model routing across **Groq** (`qwen/qwen3.8-27b`), **OpenRouter** (`deepseek/deepseek-chat`), and **Google Gemini** (`gemini-3.8-flash`) with retry handling.
- **Strict Multi-Tenant Isolation**: Server-side Redis sessions (`httpOnly`, `SameSite=strict`), gateway-injected `x-user-id` identity propagation, fail-closed ownership checks on every conversation/context endpoint, and full Redux state reset on account switch/logout.
- **Real Cloud & Billing Stack**: AWS S3 artifact storage with expiring signed URLs, Qdrant vector collections for document RAG, per-agent credit accounting, and Razorpay checkout integration.

---

## 🏗️ System Architecture

```mermaid
flowchart LR
    Client["React 19 + Vite\nRedux Toolkit + Monaco"] -->|Credentials / Cookies| GW["API Gateway :8000\nCORS + Redis Session Guard"]

    GW -->|/api/auth/*| Auth["Auth Service :8001\nFirebase Admin + MongoDB"]
    GW -->|/api/chat/*| Chat["Chat Service :8002\nConversations + Ownership"]
    GW -->|/api/agent/*| Agent["Agent Service :8003\nLangGraph + 8 Agents"]
    GW -->|/api/billing/*| Billing["Billing Service :8004\nRazorpay + Credits"]

    Auth --> Redis[("Redis\nSessions & Memory")]
    GW --> Redis
    Agent --> Redis

    Agent -->|getContext / saveMessage| Chat
    Agent -->|deductCredits| Auth
    Agent --> S3[("AWS S3\nArtifacts & Uploads")]
    Agent --> Qdrant[("Qdrant Vector DB\nPDF RAG Embeddings")]
    Agent --> LLMs["Groq · Gemini · OpenRouter\nTavily · Pollinations.ai"]
```

### Microservice Responsibilities

| Service | Port | Responsibility |
|---|---:|---|
| **API Gateway** | `8000` | Reverse proxy, CORS with credentials, Redis session validation, `x-user-id` identity injection, blocks direct access to internal auth endpoints (`/update-plan`, `/deduct-credits`). |
| **Auth Service** | `8001` | Verifies Firebase ID tokens via Admin SDK, creates/updates MongoDB users, manages Redis sessions, handles plan upgrades and credit deduction. Awaits MongoDB readiness before listening. |
| **Chat Service** | `8002` | Persists conversations, messages, artifacts, and uploaded-file metadata in MongoDB. Enforces fail-closed conversation ownership on reads, updates, and context hydration. |
| **Agent Service** | `8003` | Runs the LangGraph workflow (`contextLoader → router → agent`), integrates LLMs, Tavily, Pollinations.ai, Qdrant, and AWS S3, and enforces per-agent credit limits. |
| **Billing Service** | `8004` | Creates and verifies Razorpay orders and syncs purchased credits/plans to the Auth service. |

---

## 🤖 The 8 Specialized Agents

| Agent | Capability | Stack / Integration | Cost (Credits) |
|---|---|---|---:|
| **Chat** | Natural multi-turn conversation aware of prior artifacts, uploaded files, and current date/time. | Groq (`qwen/qwen3.8-27b`) + Redis/MongoDB history | `1` |
| **Search** | Real-time web search and grounded synthesis with images. | Tavily Search API + Groq | `5` |
| **Coding** | Generates and **iteratively modifies** complete multi-file projects (`index.html`, `style.css`, `script.js`, or React/Vue on request) in an interactive Monaco Editor artifact pane. | OpenRouter (`deepseek/deepseek-chat`) + intent classifier | `10` |
| **PDF** | Creates structured, downloadable PDF documents stored on AWS S3. | Groq + PDF generation + S3 signed URLs | `10` |
| **PPT** | Builds downloadable PowerPoint presentations stored on AWS S3. | Groq + PPTX generation + S3 signed URLs | `10` |
| **Vision** | Prompt-engineered image generation with previous-image continuity across turns (10-min expiring S3 download link). | Groq prompt enhancer + Pollinations.ai + S3 | `10` |
| **PDF RAG** | Uploads PDFs, splits & embeds chunks into Qdrant, persists source PDFs to S3 with automatic re-index fallback, and answers follow-up questions strictly from document content. | `pdf-parse` + LangChain text splitters + Qdrant + S3 + Groq | `10` |
| **Image Analyzer** | Multimodal analysis and follow-up Q&A on uploaded images. | Google Gemini (`gemini-3.8-flash`) + S3 | `10` |

---

## 🧠 Key Engineering Highlights

- **Shared Context Loader ([`contextLoader.js`](./backend/services/agent/graph/contextLoader.js))**: Hydrates the last 20 messages, latest artifact, and latest uploaded file metadata before the router executes—so follow-ups like *"change the button color"*, *"make it black"*, or *"summarize page 2"* work seamlessly across agents.
- **Iterative Coding Modification Mode ([`coding.agent.js`](./backend/services/agent/agents/coding.agent.js))**: Distinguishes new generation from edits/reviews/debugging, injects the complete previous project files into the prompt, and preserves artifact identity across revisions.
- **Resilient PDF RAG Fallback ([`pdfRag.agent.js`](./backend/services/agent/agents/pdfRag.agent.js))**: Reuses existing Qdrant collections on follow-ups and automatically re-indexes from the persisted S3 copy if a collection is unavailable.
- **Zero-Trust Identity Propagation ([`proxyWithHeader.js`](./backend/gateway/utils/proxyWithHeader.js))**: The frontend never supplies a user ID; the gateway derives `x-user-id` solely from the verified Redis session cookie and strips internal auth routes from public traffic.
- **Fail-Closed Ownership Enforcement ([`chat.controller.js`](./backend/services/chat/controllers/chat.controller.js))**: Rejects requests with `403` when `userId` or `conversation.userId` is missing or mismatched.
- **Frontend State Isolation ([`SideBar.jsx`](./frontend/src/components/SideBar.jsx))**: Awaits logout, clears all Redux slices (`user`, `conversations`, `selectedConversation`, `messages`, `artifacts`, `draft`), and cancels stale in-flight fetches on account switch.
- **Deduplicated Media Rendering ([`MessageBubble.jsx`](./frontend/src/components/MessageBubble.jsx))**: Prevents duplicate rendering of images present in both structured `images[]` arrays and Markdown responses.

---

## 🔄 End-to-End Request Lifecycle (LangGraph + Microservices)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant FE as React 19 + Redux
    participant GW as API Gateway :8000
    participant R as Redis
    participant AG as Agent Service :8003
    participant CH as Chat Service :8002
    participant AU as Auth Service :8001
    participant DB as S3 / Qdrant / LLMs

    User->>FE: Send prompt (+ optional PDF / Image)
    FE->>GW: POST /api/agent (httpOnly session cookie)
    GW->>R: Validate session-${sessionId}
    GW->>AG: Proxy with trusted x-user-id header
    AG->>CH: GET /get-context/:conversationId (x-user-id)
    CH-->>AG: Last 20 messages + artifacts + fileMeta (ownership checked)
    AG->>AG: LangGraph: contextLoader → router → specialist agent
    AG->>DB: Search / Embed / Generate / Upload artifact
    AG->>AU: POST /deduct-credits (service-to-service)
    AG->>CH: POST /save-message (user + assistant + artifacts)
    AG-->>FE: Structured response (answer, images[], artifacts[])
```

---

## 🛡️ Security, Multi-Tenant Isolation & Resilience

| Dimension | Implementation |
|---|---|
| **Zero-Trust Identity** | Frontend never sends a `userId`. The Gateway derives `x-user-id` exclusively from the verified server-side Redis session (`httpOnly`, `SameSite=strict`). |
| **Internal Route Hardening** | Privileged Auth endpoints (`/update-plan`, `/deduct-credits`) are blocked (`403`) at the Gateway and reachable only service-to-service. |
| **Fail-Closed Ownership** | `Chat Service` rejects `get-messages`, `get-context`, and `update-conversation` with `403` if `userId` or `conversation.userId` is missing or mismatched. |
| **Frontend State Isolation** | Logout awaits session invalidation, wipes all Redux slices (`user`, `conversations`, `selectedConversation`, `messages`, `artifacts`, `draft`), and cancels stale in-flight fetches on account switch. |
| **Startup Readiness Gate** | `Auth Service` awaits the initial MongoDB Atlas connection (with exponential backoff) before accepting HTTP traffic and handles post-startup disconnects gracefully. |
| **RAG Fault Tolerance** | `PDF RAG Agent` reuses active Qdrant collections on follow-ups and automatically falls back to re-indexing from the persisted AWS S3 PDF copy if a collection is unavailable. |
| **Media & LLM Resilience** | `Vision Agent` degrades gracefully to the previous conversation image on upstream failure; all agents use `invokeWithRetry` for transient LLM errors. |

---

## 📡 Core API Surface (via Gateway `:8000`)

| Endpoint | Method | Access | Purpose |
|---|---|---|---|
| `/api/auth/login` | `POST` | Public | Verify Firebase ID token, create user & Redis session cookie |
| `/api/auth/logout` | `GET` | Public | Invalidate Redis session & clear cookie |
| `/api/me` | `GET` | Protected | Return authenticated user profile & credits |
| `/api/chat/create-conversation` | `GET` | Protected | Create a user-scoped conversation |
| `/api/chat/get-conversations` | `GET` | Protected | List authenticated user's conversations |
| `/api/chat/get-messages/:id` | `GET` | Protected | Fetch messages (fail-closed ownership check) |
| `/api/chat/update-conversation` | `POST` | Protected | Update conversation title (ownership check) |
| `/api/agent` | `POST` | Protected | Invoke LangGraph multi-agent workflow |
| `/api/billing/*` | `*` | Protected | Create & verify Razorpay credit pack orders |

---

## 🛠️ Tech Stack

**Frontend**
- React 19, Vite 8, Redux Toolkit, Tailwind CSS 4
- Monaco Editor (`@monaco-editor/react`), React Markdown + GFM, Syntax Highlighter, Motion, Lucide Icons, Axios

**Backend & Data**
- Node.js (ES Modules), Express 5, `express-http-proxy`, Morgan, Cookie Parser
- MongoDB Atlas + Mongoose 9, Redis (`ioredis`), Qdrant Vector DB

**AI & Integrations**
- LangChain, LangGraph, Groq, Google Gemini, OpenRouter
- Tavily Search API, Pollinations.ai, Firebase Auth & Admin SDK, Razorpay, AWS S3 (`@aws-sdk/client-s3`)

**DevOps & Deployment**
- Dockerfiles per microservice + Docker Compose (Redis)
- GitHub Actions CI/CD workflow ([`deploy.yml`](./.github/workflows/deploy.yml)) targeting **AWS ECR, ECS, S3, and CloudFront** (configured for manual `workflow_dispatch`)

---

## 📂 Project Structure

```text
Multi_agent_platform/
├── .github/workflows/
│   └── deploy.yml                 # AWS ECR/ECS/S3/CloudFront deployment pipeline
├── backend/
│   ├── docker-compose.yml         # Local Redis container
│   ├── gateway/                   # API Gateway (auth guard, CORS, proxy, x-user-id)
│   ├── shared/redis/              # Shared Redis client
│   └── services/
│       ├── auth/                  # Firebase verification, sessions, credits, MongoDB startup gate
│       ├── chat/                  # Conversations, messages, context API, ownership checks
│       ├── billing/               # Razorpay order creation & payment verification
│       └── agent/                 # LangGraph multi-agent orchestration service
│           ├── agents/            # All 8 specialized agents
│           ├── config/            # LLM routing, Qdrant, S3, Redis memory, limits
│           ├── graph/             # LangGraph state, contextLoader, router
│           ├── controllers/       # Agent invocation & message persistence
│           └── utils/             # S3, context fetcher, retry & credit helpers
└── frontend/
    ├── src/
    │   ├── components/            # SideBar, ChatArea, ChatInput, MessageBubble, Artifact, BillingDrawer
    │   ├── features/              # Typed API modules
    │   ├── pages/                 # Home & Google login modal
    │   └── redux/                 # user, conversation, and message slices
    └── utils/                     # Axios (withCredentials) & Firebase client
```

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** v18+
- **Docker Desktop** (for local Redis)
- MongoDB Atlas URI, Firebase project + `serviceAccountKey.json`, and API keys for Groq, OpenRouter, Google Gemini, Tavily, Qdrant, AWS S3, and Razorpay

### 1. Clone & Install

```bash
git clone https://github.com/tejuhnk/Multi_agent_platform.git
cd Multi_agent_platform

# Install backend services
cd backend/gateway && npm install
cd ../services/auth && npm install
cd ../chat && npm install
cd ../agent && npm install
cd ../billing && npm install

# Install frontend
cd ../../../frontend && npm install
```

### 2. Configure Environment Variables

Create `.env` files in each service (see **[QUICK_START.md](./QUICK_START.md)** for the full template) and place your Firebase Admin credential at `backend/services/auth/serviceAccountKey.json`:

- `backend/gateway/.env` — `PORT`, `FRONTEND_URL`, service URLs, `REDIS_URL`
- `backend/services/auth/.env` — `PORT`, `MONGODB_URI`, `REDIS_URL`
- `backend/services/chat/.env` — `PORT`, `MONGODB_URI`
- `backend/services/agent/.env` — `PORT`, `MONGODB_URI`, `GROQ_API_KEY`, `GOOGLE_GENAI_API_KEY`, `OPENROUTER_API_KEY`, `TAVILY_API_KEY`, `AWS_*`, `QDRANT_*`, `CHAT_SERVICE`, `AUTH_SERVICE`, `REDIS_URL`
- `backend/services/billing/.env` — `PORT`, `MONGODB_URI`, `AUTH_SERVICE`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- `frontend/.env` — `VITE_FIREBASE_API_KEY`, `VITE_SERVER_URL`, `VITE_RAZORPAY_KEY_ID`

### 3. Start Redis & Services

```bash
# Terminal 1 - Redis
cd backend && docker compose up -d

# Terminals 2–6 - Backend microservices
cd backend/gateway && npm run dev        # :8000
cd backend/services/auth && npm run dev  # :8001
cd backend/services/chat && npm run dev  # :8002
cd backend/services/agent && npm run dev # :8003
cd backend/services/billing && npm run dev # :8004

# Terminal 7 - Frontend
cd frontend && npm run dev               # :5173
```

Open **http://localhost:5173** and sign in with Google.

---

## 📚 Additional Documentation

- **[QUICK_START.md](./QUICK_START.md)** — Detailed setup, Windows startup script, health checks, and `.env` reference
- **[PHASE1_AUDIT_REPORT.md](./PHASE1_AUDIT_REPORT.md)** — System audit and repair log
- **[PHASE2_REPORT.md](./PHASE2_REPORT.md)** — Shared context and multi-agent testing report
- **[BUGS_FIXED_SUMMARY.md](./BUGS_FIXED_SUMMARY.md)** — Summary of resolved issues

---

## 📄 License

ISC

<div align="center">

Built by **[tejuhnk](https://github.com/tejuhnk)** • Powered by **LangGraph, React 19, Node.js & AWS**

</div>
