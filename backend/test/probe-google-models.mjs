/**
 * Tests specific Gemini models for chat and embedding
 * Run from: backend/services/agent
 */
import dotenv from "dotenv"
dotenv.config()

const KEY = process.env.GOOGLE_GENAI_API_KEY

async function testChat(modelId) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with exactly: GEMINI_OK" }] }] })
    }
  )
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  return { status: res.status, text, error: data.error?.message }
}

async function testEmbed(modelId) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:embedContent?key=${KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${modelId}`,
        content: { parts: [{ text: "test embedding sentence" }] }
      })
    }
  )
  const data = await res.json()
  const vecLen = data.embedding?.values?.length
  return { status: res.status, vecLen, error: data.error?.message }
}

// Test chat models
const chatModels = [
  "gemini-2.5-flash",
  "gemini-flash-latest",
  "gemini-2.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-pro-latest",
]

console.log("=== CHAT MODEL TESTS ===")
for (const m of chatModels) {
  const r = await testChat(m)
  if (r.text) {
    console.log(`PASS  ${m}: "${r.text}"`)
  } else {
    console.log(`FAIL  ${m}: HTTP ${r.status} — ${r.error?.slice(0,80)}`)
  }
}

// Test embedding models
const embedModels = [
  "text-embedding-004",
  "text-embedding-005",
  "gemini-embedding-001",
  "embedding-001",
  "models/text-embedding-004",
]

console.log("\n=== EMBEDDING MODEL TESTS ===")
for (const m of embedModels) {
  const cleanId = m.replace("models/", "")
  const r = await testEmbed(cleanId)
  if (r.vecLen) {
    console.log(`PASS  ${cleanId}: vector length = ${r.vecLen}`)
  } else {
    console.log(`FAIL  ${cleanId}: HTTP ${r.status} — ${r.error?.slice(0,80)}`)
  }
}

// Test vision (image input) with gemini-2.5-flash
console.log("\n=== VISION TEST (gemini-2.5-flash with image) ===")
const tinyRedPng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI6QAAAABJRU5ErkJggg=="
const visionRes = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${KEY}`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: "What color is this image? One word answer." },
          { inline_data: { mime_type: "image/png", data: tinyRedPng } }
        ]
      }]
    })
  }
)
const visionData = await visionRes.json()
const visionText = visionData.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
if (visionText) {
  console.log(`PASS  gemini-2.5-flash vision: "${visionText}"`)
} else {
  console.log(`FAIL  vision: HTTP ${visionRes.status} — ${visionData.error?.message?.slice(0,100)}`)
}
