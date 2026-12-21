/**
 * Agent integration tests — calls the agent service DIRECTLY (bypasses gateway)
 * so we can inject x-user-id without a real Firebase cookie.
 *
 * Run from: backend/services/agent  (so its node_modules are on the path)
 *   node ../../test/test-agents.mjs
 */
import axios from "axios"
import FormData from "form-data"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const AGENT_URL = "http://localhost:8003"
const USER_ID   = "6b2811982ea4a4fb985f036f"
const CONV_ID   = "6b2811ac40e45539546ea1cb"

// ANSI colours
const G = s => `\x1b[32m${s}\x1b[0m`   // green
const R = s => `\x1b[31m${s}\x1b[0m`   // red
const Y = s => `\x1b[33m${s}\x1b[0m`   // yellow
const C = s => `\x1b[36m${s}\x1b[0m`   // cyan

const results = []

async function testAgent(label, payload, extraChecks) {
    process.stdout.write(`\nTesting: ${C(label)} ... `)
    try {
        const { data } = await axios.post(`${AGENT_URL}/chat`, payload, {
            headers: { "x-user-id": USER_ID },
            timeout: 90_000,
        })
        const checks = extraChecks ? extraChecks(data) : []
        const failed = checks.filter(c => !c.ok)
        if (failed.length > 0) {
            console.log(R("FAIL"))
            failed.forEach(c => console.log("  " + R("✗") + " " + c.msg))
            results.push({ label, status: "FAIL", detail: failed.map(c=>c.msg).join("; ") })
        } else {
            console.log(G("PASS"))
            if (data.answer)    console.log("  answer (first 120): " + data.answer.slice(0,120).replace(/\n/g," "))
            if (data.artifacts?.length) console.log("  artifacts: " + JSON.stringify(data.artifacts.map(a=>({type:a.type,files:a.files?.length}))))
            if (data.images?.length)    console.log("  images:    " + data.images.slice(0,2).join(" | "))
            results.push({ label, status: "PASS" })
        }
        return data
    } catch(err) {
        const msg = err.response?.data?.message || err.response?.data || err.message
        console.log(R("FAIL") + " — " + msg)
        results.push({ label, status: "FAIL", detail: String(msg).slice(0,200) })
        return null
    }
}

// ─── 1. CHAT AGENT ───────────────────────────────────────────────────────────
await testAgent("Chat Agent", {
    prompt: "Reply with exactly: Hello from CortexAI",
    conversationId: CONV_ID,
    agent: "chat",
}, data => [
    { ok: typeof data.answer === "string" && data.answer.length > 0,
      msg: "answer must be non-empty string" },
])

// ─── 2. SEARCH AGENT ─────────────────────────────────────────────────────────
await testAgent("Search Agent (Tavily)", {
    prompt: "What is 1+1? (one sentence answer)",
    conversationId: CONV_ID,
    agent: "search",
}, data => [
    { ok: typeof data.answer === "string" && data.answer.length > 0,
      msg: "answer must be non-empty string" },
])

// ─── 3. CODING AGENT (non-generation path first) ─────────────────────────────
await testAgent("Coding Agent (explanation)", {
    prompt: "What does the console.log function do in JavaScript?",
    conversationId: CONV_ID,
    agent: "coding",
}, data => [
    { ok: typeof data.answer === "string" && data.answer.length > 0,
      msg: "answer must be non-empty string" },
])

// ─── 4. CODING AGENT (code generation) ───────────────────────────────────────
const codeResult = await testAgent("Coding Agent (generation)", {
    prompt: "Create a simple hello world HTML page",
    conversationId: CONV_ID,
    agent: "coding",
}, data => [
    { ok: Array.isArray(data.artifacts) && data.artifacts.length > 0,
      msg: "artifacts array must be non-empty" },
    { ok: data.artifacts?.[0]?.files?.length > 0,
      msg: "artifact must have files" },
])

// ─── 5. PDF AGENT ────────────────────────────────────────────────────────────
await testAgent("PDF Agent", {
    prompt: "Generate a PDF about artificial intelligence basics",
    conversationId: CONV_ID,
    agent: "pdf",
}, data => [
    { ok: typeof data.answer === "string" && data.answer.includes("http"),
      msg: "answer must contain a download URL" },
])

// ─── 6. PPT AGENT ────────────────────────────────────────────────────────────
await testAgent("PPT Agent", {
    prompt: "Create a presentation about machine learning",
    conversationId: CONV_ID,
    agent: "ppt",
}, data => [
    { ok: typeof data.answer === "string" && data.answer.includes("http"),
      msg: "answer must contain a download URL" },
])

// ─── 7. VISION AGENT ─────────────────────────────────────────────────────────
await testAgent("Vision Agent (image generation)", {
    prompt: "A simple red circle on white background",
    conversationId: CONV_ID,
    agent: "vision",
}, data => [
    { ok: typeof data.answer === "string" && data.answer.includes("http"),
      msg: "answer must contain an image URL" },
])

// ─── 8. PDF RAG AGENT ────────────────────────────────────────────────────────
// Create a minimal test PDF in /tmp
const testPdfPath = path.join(__dirname, "..", "test", "test-sample.pdf")

// Write a minimal valid PDF for testing
const minimalPdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792]
/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 44 >>
stream
BT /F1 12 Tf 100 700 Td (CortexAI test document.) Tj ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f
0000000009 00000 n
0000000058 00000 n
0000000115 00000 n
0000000266 00000 n
0000000360 00000 n
trailer
<< /Size 6 /Root 1 0 R >>
startxref
441
%%EOF`

fs.writeFileSync(testPdfPath, minimalPdfContent)

process.stdout.write(`\nTesting: ${C("PDF RAG Agent")} ... `)
try {
    const form = new FormData()
    form.append("prompt",         "What is this document about?")
    form.append("conversationId", CONV_ID)
    form.append("agent",          "pdfRag")
    form.append("file", fs.createReadStream(testPdfPath), {
        filename:    "test.pdf",
        contentType: "application/pdf",
    })
    const { data } = await axios.post(`${AGENT_URL}/chat`, form, {
        headers: { ...form.getHeaders(), "x-user-id": USER_ID },
        timeout: 90_000,
    })
    if (typeof data.answer === "string" && data.answer.length > 0) {
        console.log(G("PASS"))
        console.log("  answer: " + data.answer.slice(0,120).replace(/\n/g," "))
        results.push({ label: "PDF RAG Agent", status: "PASS" })
    } else {
        console.log(R("FAIL") + " — empty answer")
        results.push({ label: "PDF RAG Agent", status: "FAIL", detail: "empty answer" })
    }
} catch(err) {
    const msg = err.response?.data?.message || err.response?.data || err.message
    console.log(R("FAIL") + " — " + msg)
    results.push({ label: "PDF RAG Agent", status: "FAIL", detail: String(msg).slice(0,200) })
}

// ─── 9. IMAGE ANALYZER AGENT ─────────────────────────────────────────────────
// Create a minimal 1x1 red PNG
const minimalPng = Buffer.from(
    "89504e470d0a1a0a0000000d49484452000000010000000108020000009001" +
    "2e00000000c49444154789c6260f8cfc0000000200019e221bc00000000049454e44ae426082","hex")
const testImgPath = path.join(__dirname, "..", "test", "test-sample.png")
fs.writeFileSync(testImgPath, minimalPng)

process.stdout.write(`\nTesting: ${C("Image Analyzer Agent")} ... `)
try {
    const form = new FormData()
    form.append("prompt",         "Describe this image")
    form.append("conversationId", CONV_ID)
    form.append("agent",          "imageAnalyzer")
    form.append("file", fs.createReadStream(testImgPath), {
        filename:    "test.png",
        contentType: "image/png",
    })
    const { data } = await axios.post(`${AGENT_URL}/chat`, form, {
        headers: { ...form.getHeaders(), "x-user-id": USER_ID },
        timeout: 90_000,
    })
    if (typeof data.answer === "string" && data.answer.length > 0) {
        console.log(G("PASS"))
        console.log("  answer: " + data.answer.slice(0,120).replace(/\n/g," "))
        results.push({ label: "Image Analyzer Agent", status: "PASS" })
    } else {
        console.log(R("FAIL") + " — empty answer")
        results.push({ label: "Image Analyzer Agent", status: "FAIL", detail: "empty answer" })
    }
} catch(err) {
    const msg = err.response?.data?.message || err.response?.data || err.message
    console.log(R("FAIL") + " — " + msg)
    results.push({ label: "Image Analyzer Agent", status: "FAIL", detail: String(msg).slice(0,200) })
}

// ─── FINAL REPORT ────────────────────────────────────────────────────────────
console.log("\n\n" + "=".repeat(60))
console.log(C("             AGENT TEST RESULTS"))
console.log("=".repeat(60))
results.forEach(r => {
    const sym = r.status === "PASS" ? G("PASS") : R("FAIL")
    const detail = r.detail ? ` — ${Y(r.detail.slice(0,100))}` : ""
    console.log(`  ${sym}  ${r.label}${detail}`)
})
const passed = results.filter(r=>r.status==="PASS").length
const failed = results.filter(r=>r.status==="FAIL").length
console.log("=".repeat(60))
console.log(`  Total: ${passed} PASS  /  ${failed} FAIL  /  ${results.length} total`)
console.log("=".repeat(60))

// Write results to file
fs.writeFileSync(
    path.join(__dirname, "..", "test", "agent-test-results.json"),
    JSON.stringify(results, null, 2)
)
console.log("\nResults saved to backend/test/agent-test-results.json")
