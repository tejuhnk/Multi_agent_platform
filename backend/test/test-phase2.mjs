/**
 * Phase 2 shared-context end-to-end tests.
 * Run from: backend/services/agent
 */
import dotenv from "dotenv"
dotenv.config()

import axios from "axios"
import FormData from "form-data"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import { createRequire } from "module"

const require = createRequire(import.meta.url)
const PDFDocument = require("pdfkit")

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const AGENT = "http://localhost:8003"
const CHAT = "http://localhost:8002"
const USER = "6b2811982ea4a4fb985f036f"
const OTHER_USER = "6b281999999999999999999f"

const G = s => `\x1b[32m${s}\x1b[0m`, R = s => `\x1b[31m${s}\x1b[0m`,
      Y = s => `\x1b[33m${s}\x1b[0m`, C = s => `\x1b[36m${s}\x1b[0m`
const results = []
const rec = (label, ok, detail="") =>
  results.push({ label, status: ok ? "PASS" : "FAIL", detail })

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function newConversation() {
  const { data } = await axios.get(`${CHAT}/create-conversation`,
    { headers: { "x-user-id": USER }, timeout: 8000 })
  return data._id
}

async function send(convId, prompt, agent="auto", file=null, filePath=null, mime=null) {
  if (file) {
    const form = new FormData()
    form.append("prompt", prompt)
    form.append("conversationId", convId)
    form.append("agent", agent)
    form.append("file", fs.createReadStream(filePath), { filename: file, contentType: mime })
    const { data } = await axios.post(`${AGENT}/chat`, form,
      { headers: { ...form.getHeaders(), "x-user-id": USER }, timeout: 240000 })
    return data
  }
  const { data } = await axios.post(`${AGENT}/chat`,
    { prompt, conversationId: convId, agent },
    { headers: { "x-user-id": USER }, timeout: 240000 })
  return data
}

async function messages(convId) {
  const { data } = await axios.get(`${CHAT}/get-messages/${convId}`, { timeout: 8000 })
  return data
}

// ---------- Prepare test assets ----------
const testDir = path.join(__dirname, "..", "..", "test")
fs.mkdirSync(testDir, { recursive: true })

const pdfAsset = path.join(testDir, "p2-upload.pdf")
await new Promise((res, rej) => {
  const doc = new PDFDocument({ size: "A4", margin: 50 }); const ch = []
  doc.on("data", c => ch.push(c))
  doc.on("end", () => { fs.writeFileSync(pdfAsset, Buffer.concat(ch)); res() })
  doc.on("error", rej)
  doc.fontSize(18).text("CortexAI Phase 2 Test Document")
  doc.moveDown()
  doc.fontSize(12).text(
    "This document verifies uploaded-file context reuse. " +
    "The secret launch code stored in this PDF is: PHASE2_LAUNCH_77. " +
    "CortexAI agents now share conversation context across requests. ")
  doc.end()
})
const pngAsset = path.join(testDir, "test-real-image.png")
if (!fs.existsSync(pngAsset)) {
  console.log(R("Missing test PNG asset (test-real-image.png) — image tests will fail"))
}

// ---------- T1: message history ----------
try {
  const conv = await newConversation()
  await send(conv, "My project is called CortexAI.", "chat")
  await sleep(1500)
  const r = await send(conv, "What is my project called?", "auto")
  const ok = /cortexai/i.test(r.answer || "")
  rec("T1 Chat history recall", ok, (r.answer||"").slice(0,120))
} catch (e) { rec("T1 Chat history recall", false, String(e).slice(0,120)) }
await sleep(2000)

// ---------- T2: PDF artifact reuse ----------
try {
  const conv = await newConversation()
  const first = await send(conv, "Generate a short PDF about renewable energy", "pdf")
  const key1 = first?.artifacts?.[0]?.s3Key
  const id1 = first?.artifacts?.[0]?.id
  await sleep(6000)
  const second = await send(conv, "Add another chapter to the PDF you generated earlier.", "auto")
  const key2 = second?.artifacts?.[0]?.s3Key
  const id2 = second?.artifacts?.[0]?.id
  const ok = key1 && key2 && /updated/i.test(second.answer||"")
  rec("T2 PDF artifact reuse", Boolean(ok),
      `s3Key1=${key1} s3Key2=${key2} idSame=${id1===id2}`)
} catch (e) { rec("T2 PDF artifact reuse", false, String(e).slice(0,120)) }
await sleep(2000)

// ---------- T3: PPT artifact reuse ----------
try {
  const conv = await newConversation()
  const first = await send(conv, "Create a short presentation about oceans", "ppt")
  const key1 = first?.artifacts?.[0]?.s3Key
  await sleep(6000)
  const second = await send(conv, "Add two slides to the previous presentation.", "auto")
  const key2 = second?.artifacts?.[0]?.s3Key
  rec("T3 PPT artifact reuse", Boolean(key1 && key2 && /updated/i.test(second.answer||"")),
      `s3Key1=${key1} s3Key2=${key2}`)
} catch (e) { rec("T3 PPT artifact reuse", false, String(e).slice(0,120)) }
await sleep(2000)

// ---------- T4: Coding artifact reuse ----------
try {
  const conv = await newConversation()
  const first = await send(conv, "Create a tiny hello world webpage", "coding")
  const art1 = first?.artifacts?.[0]
  await sleep(6000)
  const second = await send(conv, "Change the color scheme of the website you generated earlier.", "auto")
  const art2 = second?.artifacts?.[0]
  const ok = art1?.files?.length > 0 && art2?.files?.length > 0 &&
             art1.files.length === art2.files.length &&
             art1.id === art2.id &&
             JSON.stringify(art1.files.map(f=>f.content)) !== JSON.stringify(art2.files.map(f=>f.content))
  rec("T4 Coding artifact reuse", Boolean(ok),
      `files1=${art1?.files?.length} files2=${art2?.files?.length} idSame=${art1?.id===art2?.id}`)
} catch (e) { rec("T4 Coding artifact reuse", false, String(e).slice(0,120)) }
await sleep(2000)

// ---------- T5: uploaded PDF reuse (Qdrant) ----------
try {
  const conv = await newConversation()
  const up = await send(conv, "What secret launch code is stored in this document?",
    "auto", "p2-upload.pdf", pdfAsset, "application/pdf")
  const found = /PHASE2_LAUNCH_77/.test(up.answer || "")
  await sleep(6000)
  const follow = await send(conv, "Mention the launch code again from the uploaded pdf.", "auto")
  const reuse = /PHASE2_LAUNCH_77/.test(follow.answer || "") &&
                !/upload it again|no longer available/i.test(follow.answer || "")
  // verify uploadedFile metadata persisted for the user message
  const msgs = await messages(conv)
  const userMsg = msgs.find(m => m.role === "user" && m.uploadedFile && m.uploadedFile.s3Key)
  const metaOk = Boolean(userMsg?.uploadedFile?.qdrantCollection)
  rec("T5 Uploaded PDF reuse (Qdrant)", Boolean(found && reuse && metaOk),
      `first=${found} followup=${reuse} metaPersisted=${metaOk}`)
} catch (e) { rec("T5 Uploaded PDF reuse (Qdrant)", false, String(e).slice(0,150)) }
await sleep(2000)

// ---------- T6: uploaded image reuse ----------
try {
  const conv = await newConversation()
  const up = await send(conv, "Describe this image in one sentence.",
    "auto", "test-real-image.png", pngAsset, "image/png")
  const okFirst = up.answer && !/failed|upload/i.test(up.answer)
  await sleep(6000)
  const follow = await send(conv, "Describe the previously uploaded image again.", "auto")
  const okFollow = follow.answer && !/failed to analyze/i.test(follow.answer) &&
                   !/upload it again|please upload/i.test(follow.answer)
  const msgs = await messages(conv)
  const metaOk = msgs.some(m => m.role === "user" && m.uploadedFile?.s3Key)
  rec("T6 Uploaded image reuse", Boolean(okFirst && okFollow && metaOk),
      `first=${Boolean(okFirst)} followup=${Boolean(okFollow)} meta=${metaOk}`)
} catch (e) { rec("T6 Uploaded image reuse", false, String(e).slice(0,150)) }
await sleep(2000)

// ---------- T7: Vision artifact reuse ----------
try {
  const conv = await newConversation()
  const first = await send(conv, "A simple blue square on white background", "vision")
  const key1 = first?.artifacts?.[0]?.s3Key
  const img1 = first?.images?.[0]
  await sleep(6000)
  const second = await send(conv, "Generate another image similar to the previous one.", "auto")
  const key2 = second?.artifacts?.[0]?.s3Key
  rec("T7 Vision artifact reuse", Boolean(key1 && key2 && img1),
      `s3Key1=${key1} s3Key2=${key2}`)
} catch (e) { rec("T7 Vision artifact reuse", false, String(e).slice(0,120)) }
await sleep(2000)

// ---------- T8: Search context follow-up ----------
try {
  const conv = await newConversation()
  await send(conv, "Research what LangGraph is used for", "search")
  await sleep(6000)
  const follow = await send(conv, "Summarize what we found about LangGraph in one sentence.", "auto")
  const ok = /langgraph/i.test(follow.answer || "") && (follow.answer||"").length > 20
  rec("T8 Search context follow-up", Boolean(ok), (follow.answer||"").slice(0,120))
} catch (e) { rec("T8 Search context follow-up", false, String(e).slice(0,120)) }

// ---------- T9: user isolation ----------
try {
  const conv = await newConversation()
  await send(conv, "Remember the word ISOLATION9.", "chat")
  const res = await axios.get(`${CHAT}/get-context/${conv}`,
    { headers: { "x-user-id": OTHER_USER }, timeout: 8000, validateStatus: () => true })
  rec("T9 User isolation (context)", res.status === 403 || !Array.isArray(res.data),
      `status=${res.status}`)
} catch (e) { rec("T9 User isolation (context)", false, String(e).slice(0,120)) }

// ---------- T10: conversation isolation ----------
try {
  const convA = await newConversation()
  await send(convA, "Generate a short PDF about mountains", "pdf")
  await sleep(6000)
  const convB = await newConversation()
  // Same user, different conversation: must not treat A's PDF as B's previous artifact
  const res = await send(convB, "Add another chapter to the PDF you generated earlier.", "auto")
  const msgsB = await messages(convB)
  const bHasArtifact = msgsB.some(m => Array.isArray(m.artifacts) && m.artifacts.length > 0 &&
                                      m.artifacts[0]?.s3Key)
  const claimed = /previous document retrieved|pdf updated/i.test(res.answer || "")
  const ok = !(bHasArtifact && claimed) && !/PHASE2|mountains/i.test(res.answer||"")
  rec("T10 Conversation isolation", Boolean(ok),
      `artifactInB=${bHasArtifact} answer="${(res.answer||"").slice(0,100)}"`)
} catch (e) { rec("T10 Conversation isolation", false, String(e).slice(0,150)) }

// ---------- report ----------
console.log("\n" + "=".repeat(64))
console.log(C("              PHASE 2 SHARED CONTEXT — TEST RESULTS"))
console.log("=".repeat(64))
for (const r of results) {
  const sym = r.status === "PASS" ? G("PASS") : R("FAIL")
  console.log(`  ${sym}  ${r.label}${r.detail ? `  ${Y(r.detail.slice(0,110))}` : ""}`)
}
const p = results.filter(x => x.status === "PASS").length
console.log("=".repeat(64))
console.log(`  ${G(p)} PASS / ${R(results.length - p)} FAIL / ${results.length} total`)
console.log("=".repeat(64))
fs.writeFileSync(path.join(__dirname, "..", "..", "test", "phase2-results.json"),
  JSON.stringify(results, null, 2))
