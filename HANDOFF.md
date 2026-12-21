# CortexAI — Project Handoff Notes

## Status
- Phases 1 & 2 complete and verified: 8 agents, LangGraph shared-context loader,
  artifact/upload reuse (MongoDB + S3 + Qdrant), billing TEST flow, security guards.
- Reports in repo root: `PHASE1_AUDIT_REPORT.md`, `PHASE2_REPORT.md`,
  `BUGS_FIXED_SUMMARY.md`, `QUICK_START.md`, `README.md`.

## Current single blocker
Auth-service ↔ MongoDB fails on this machine's DNS64/NAT64 IPv6 route
(`64:ff9b::/96` remotes on port 27017; TCP ok, Atlas TLS rejected — alert 80).
Fresh standalone processes in `backend/services/auth` connect fine; only the
long-running auth process fails. Blocking effects:
- `POST /api/auth/login` 500 → new sessions can't be created.
- Fresh-login `/api/me` and `/api/chat/get-conversations` return 400.
- Razorpay verify's auth `update-plan` step 500s (order create + duplicate-verify
  guard themselves verified working).
Everything else (chat flow end-to-end, all agents, chat-service Mongo, Redis
sessions, S3, Qdrant reuse, billing order creation) is verified working.

Remedies attempted and REVERTED (keep code as-is): dns ipv4first pin,
`net.setDefaultAutoSelectFamily(false)`, pool ping/recycle watchdog, Node runtime
flags. Machine-side fix required: disable the IPv6/DNS64 preference injecting
`64:ff9b::/96`, or make Atlas hostnames resolve IPv4-first for node processes.

## Runtime layout
- Gateway :8000, auth :8001, chat :8002, agent :8003, billing :8004, frontend :5173.
- Redis via `backend/docker-compose.yml` (port 6379).
- Chat-service Mongo connector (`backend/services/chat/config/db.js`) and
  auth-service connector (`backend/services/auth/config/db.js`) both use the
  bounded retry/backoff pattern — do not revert to one-shot connect.

## Startup (PowerShell, one terminal per service)
```
cd backend; docker compose up -d
cd backend/gateway;              node index.js
cd backend/services/auth;     node --dns-result-order=ipv4first --no-network-family-autoselection index.js
cd backend/services/chat;     node --dns-result-order=ipv4first --no-network-family-autoselection index.js
cd backend/services/agent;    node --dns-result-order=ipv4first --no-network-family-autoselection index.js
cd backend/services/billing; node --dns-result-order=ipv4first --no-network-family-autoselection index.js
cd frontend; npm run dev
```

## Environment (names only — values live in each service's gitignored `.env`)
- gateway: PORT, FRONTEND_URL, AUTH/CHAT/AGENT/BILLING_SERVICE, REDIS_URL
- auth: PORT, MONGODB_URI (/auth db), REDIS_URL; `serviceAccountKey.json` present
- chat: PORT, MONGODB_URI (/chat db)
- agent: PORT, MONGODB_URI (/agent db), GROQ_API_KEY, GOOGLE_GENAI_API_KEY
  (raw `AQ.…` value — do NOT prepend `AIzaSy`), TAVILY_API_KEY,
  OPENROUTER_API_KEY, AWS_REGION/AWS_ACCESS_KEY_ID/AWS_SECRET_KEY/AWS_BUCKET_NAME,
  QDRANT_URL/QDRANT_API_KEY, CHAT_SERVICE, AUTH_SERVICE, REDIS_URL
- billing: PORT, MONGODB_URI (/billing db), AUTH_SERVICE,
  RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET
- frontend: VITE_FIREBASE_API_KEY, VITE_SERVER_URL, VITE_RAZORPAY_KEY_ID

## Frozen components (verified untouched)
All 8 agents, LangGraph state/graph/router/contextLoader, LLM configs
(`config/llmModels.js`: groq=`qwen/qwen3.8-27b`, gemini=`gemini-3.8-flash`,
openrouter=`deepseek/deepseek-chat`; embeddings=`gemini-embedding-001`),
shared-context retrieval, Redis/Qdrant/S3 integrations, Firebase frontend config,
Razorpay billing logic, speech-recognition code.

## Test assets (kept for re-runs)
- `backend/test/` — phase reports' scripts: agent suites, Phase-2 shared-context
  suite (`test-phase2.mjs`, run from `backend/services/agent`), probes
  (`probe-conversations.mjs`, `probe-auth-tls-order.mjs`,
  `probe-google-models.mjs`, …), session injector (`inject-session.mjs`),
  artifact auto-open gate checks (`autoopen-gate-check.mjs`).
- `backend/services/billing/test-billing-flow.mjs` — run from the billing dir;
  update the session id / user id constants before use.

## Notes for the next environment
- The machine's NAT64 DNS64 route only affects long-lived node processes here;
  on a normal IPv4 network plain `node index.js` works for all services.
- Groq free-tier OTPM limits can pause large PDF/PPT regenerations ~20 s
  (one retry is built in); Pollinations may intermittently 402, and the vision
  agent then serves the previously generated image artifact.
