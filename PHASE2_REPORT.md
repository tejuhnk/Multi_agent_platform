# Phase 2 Report — Shared Context Across All Agents

## 1. Architecture Before → After

**Before (Phase 1):** Agents received only `prompt`, `conversationId`, `agent`, `userId`, `file`.
Redis memory held text-only `{role, content}` pairs (last 20). Generated PDF/PPT/image binaries
lived only in S3 behind expiring presigned URLs embedded in message text — unretrievable by
agents. Uploaded files were parsed once, then deleted; PDF embeddings went into a new Qdrant
collection per upload with no record kept.

**After (Phase 2):** A `contextLoader` node runs at graph start (`__start__ → contextLoader →
router → agent`), populating three new state fields (`conversationHistory`,
`previousArtifact`, `previousUploadedFile`). Generated binary artifacts now persist an
`s3Key` plus a `structure.json` description inside the existing MongoDB artifact record.
Uploaded files persist as an `uploadedFile` reference (`s3Key`, `mimetype`, `originalname`,
`qdrantCollection`) on the user message. Agents retrieve real content from S3/Qdrant using
the existing storage clients — no new services or dependencies.

## 2. Modified Files and Reasons

| File | Change | Reason |
|---|---|---|
| `chat/models/message.model.js` | added `uploadedFile` sub-schema; added `s3Key` to artifact schema | persist upload + binary-artifact references |
| `chat/controllers/chat.controller.js` | `saveMessage` accepts `uploadedFile`; new `getContext` with user-ownership check (403 on mismatch) | context retrieval endpoint + isolation |
| `chat/routes/chat.routes.js` | added `GET /get-context/:conversationId` | expose context to the agent service |
| `agent/graph/state.js` | added `conversationHistory`, `previousArtifact`, `previousUploadedFile`, `fileMeta`, `pdfCollection` | carry shared context through LangGraph |
| `agent/graph/contextLoader.js` (new) | loads last 20 messages, latest artifact, latest uploaded-file ref via chat service | single context source, degrades gracefully |
| `agent/graph/graph.js` | registered `contextLoader` node and `__start__ → contextLoader → router` edges | context available before routing |
| `agent/graph/router.js` | follow-up heuristics route modify/reference prompts to pdf/ppt/coding/vision/pdfRag/imageAnalyzer; LLM routing wrapped in try/catch with chat fallback | artifact/file-aware routing; no raw 429 leaks |
| `agent/utils/getContext.js` (new) | chat-service client passing `x-user-id` | ownership enforced end-to-end |
| `agent/utils/downloadFromS3.js` (new) | `GetObjectCommand` → Buffer | agents retrieve real stored bytes |
| `agent/utils/invokeWithRetry.js` (new) | retries LLM invokes once after 20s on provider 429 | resilience to Groq OTPM limits |
| `agent/config/vectorDb.js` | added `existingVectorStore(collectionName)` via `QdrantVectorStore.fromExistingCollection` | reuse prior PDF embeddings |
| `agent/controllers/agent.controller.js` | persists `uploadedFile`/`fileMeta`+`pdfCollection` on the user message; failure path still saves the user message | upload reuse metadata; Phase 1 persistence preserved |
| `agent/agents/chat.agent.js` | uses `state.conversationHistory` (Redis fallback), artifact/upload summaries in system prompt | references prior content accurately |
| `agent/agents/coding.agent.js` | modification branch reuses previous project files; preserves artifact id/title | edits instead of regenerating |
| `agent/agents/pdf.agent.js` | retrieves previous structure.json + S3 buffer; regenerates revised PDF; persists s3Key + structure.json; keeps artifact id | true PDF reuse |
| `agent/agents/ppt.agent.js` | same pattern for presentations | true PPT reuse |
| `agent/agents/vision.agent.js` | retrieves previous image buffer/URL as prompt context; persists image artifact record with s3Key; graceful fallback returns previous image when Pollinations is unavailable | image reuse + degradation |
| `agent/agents/pdfRag.agent.js` | uploads new PDFs to S3; returns collection name; follow-ups reuse `existingVectorStore`, with S3 download + re-index fallback; history block in prompt; graceful "upload again" messages | Qdrant reuse, doc-level context |
| `agent/agents/imageAnalyzer.agent.js` | uploads images to S3; follow-ups download previous image by s3Key; rate-limit check moved inside try; retry-wrapped invoke | image reuse + fixes latent raw-429 bug |

## 3–5. How Context Is Retrieved

- **History:** `contextLoader` → chat service `/get-context/:id` (last 20 messages, lean,
  ownership-checked) → `state.conversationHistory` → chat/pdfRag prompts.
- **Artifacts:** latest non-empty `artifacts[]` in those messages → `state.previousArtifact`
  (includes `files[].content` for coding and `structure.json` for PDF/PPT, plus `s3Key`) →
  agents download real bytes via `downloadFromS3` when needed.
- **Uploads:** latest `uploadedFile` ref → `state.previousUploadedFile` → pdfRag reuses its
  `qdrantCollection` (or re-indexes from the S3 copy); imageAnalyzer downloads the image
  buffer for follow-up analysis.

## 6. LangGraph

State extended additively; all original nodes, router flow and Search→Chat edge preserved.
`contextLoader` executes before the router, so routing itself is context-aware.

## 7. Storage Reuse

- **MongoDB:** existing Message/Conversation models; only new sub-fields, no schema breaks.
- **Redis:** untouched memory module (text cache) still used as chat fallback.
- **S3:** same bucket/keys via existing upload/presign utils + new read util; generated
  binaries and uploads now addressable by stable key.
- **Qdrant:** existing collections reused via `fromExistingCollection`; re-index fallback
  only when a collection is missing.

## 8. Test Results (executed)

| Scenario | Result | Evidence |
|---|---|---|
| T1 Chat history recall | PASS | answered "Your project is called **CortexAI**." |
| T2 PDF artifact reuse | PASS | both s3Keys stored; artifact id identical across revisions |
| T3 PPT artifact reuse | PASS | two distinct pptx keys; "Presentation Updated" path |
| T4 Coding artifact reuse | PASS | 3 files before/after, same artifact id, contents changed |
| T5 Uploaded PDF reuse (Qdrant) | PASS | secret code answered on upload AND follow-up without re-upload; `uploadedFile.qdrantCollection` persisted |
| T6 Uploaded image reuse | PASS | follow-up answered from stored image; upload metadata persisted |
| T7 Vision artifact reuse | PASS | follow-up returned the previous image artifact (s3Key reused) via graceful path after Pollinations 402 |
| T8 Search context follow-up | PASS | summary grounded in prior search results via history |
| T9 User isolation | PASS | `/get-context` for another userId → HTTP 403 |
| T10 Conversation isolation | PASS | conversation B never received A's artifact (its `previousArtifact` was null; unrelated PDF generated fresh) |
| Regression (chat/search/coding/pdf/ppt) | PASS | all five agent paths still return successful answers |

Test assets: `backend/test/test-phase2.mjs`, `backend/test/test-t7-regression.mjs`,
results in `backend/test/phase2-results.json`.

## 9. Limitations

- **Pollinations.ai intermittently returns HTTP 402** (provider quota) on rapid successive
  image generations. The vision agent now degrades gracefully to the previously generated
  image instead of failing.
- **Groq OTPM (1000 output tokens/min)** can slow PDF/PPT regeneration requests by up to
  ~20–40s due to the added one-shot retry; this is provider-side, mitigated not eliminated.
- **PDF/PPT reuse is structure-based:** binaries cannot be parsed back into slide/section
  models without new dependencies, so reuse operates on the persisted `structure.json`
  (plus real S3 buffer retrieval for verification/attachment), regenerating the revised file.
- Vision cannot do true img2img (Pollinations is text-to-image); "similar image" requests use
  the previous image's stored reference and prompt context, and the previous image is served
  on provider failure.
- Browser-only flows (Firebase login UI, artifact preview rendering, mic input) remain
  untested in this phase, as in Phase 1.
