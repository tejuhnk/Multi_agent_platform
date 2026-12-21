/**
 * Probes the Google API key to find working models for chat and embeddings.
 * Run from: backend/services/agent (for node_modules access)
 *   node ../../test/probe-google-key.mjs
 */
import dotenv from "dotenv"
dotenv.config()

const KEY = process.env.GOOGLE_GENAI_API_KEY
console.log("Key starts with:", KEY?.substring(0, 12), "  length:", KEY?.length)

// --- 1. List all available models ---
const listRes = await fetch(
  `https://generativelanguage.googleapis.com/v1beta/models?key=${KEY}`
)
const listData = await listRes.json()
if (!listData.models) {
  console.error("Failed to list models:", JSON.stringify(listData))
  process.exit(1)
}

console.log("\n=== All models with generateContent support ===")
const chatModels = listData.models.filter(m =>
  m.supportedGenerationMethods?.includes("generateContent")
)
chatModels.forEach(m => console.log(" ", m.name))

console.log("\n=== All models with embedContent support ===")
const embedModels = listData.models.filter(m =>
  m.supportedGenerationMethods?.includes("embedContent")
)
embedModels.forEach(m => console.log(" ", m.name))

// --- 2. Test the first available chat model ---
const firstChat = chatModels[0]?.name?.replace("models/", "")
if (firstChat) {
  console.log(`\n=== Testing chat model: ${firstChat} ===`)
  const chatRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${firstChat}:generateContent?key=${KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with exactly: GEMINI_OK" }] }] })
    }
  )
  const chatData = await chatRes.json()
  if (chatData.candidates?.[0]?.content?.parts?.[0]?.text) {
    console.log("PASS Chat:", chatData.candidates[0].content.parts[0].text.trim())
  } else {
    console.log("Chat error:", JSON.stringify(chatData).slice(0, 200))
  }
}

// --- 3. Test embedding ---
if (embedModels.length > 0) {
  const embedModel = embedModels[0].name.replace("models/", "")
  console.log(`\n=== Testing embed model: ${embedModel} ===`)
  const embedRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${embedModel}:embedContent?key=${KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${embedModel}`,
        content: { parts: [{ text: "test embedding" }] }
      })
    }
  )
  const embedData = await embedRes.json()
  if (embedData.embedding?.values) {
    console.log("PASS Embedding: vector length =", embedData.embedding.values.length)
  } else {
    console.log("Embed error:", JSON.stringify(embedData).slice(0, 200))
  }
} else {
  // try text-embedding-004 directly even if not listed
  const embedModel = "text-embedding-004"
  console.log(`\n=== Testing fallback embed: ${embedModel} ===`)
  const embedRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${embedModel}:embedContent?key=${KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `models/${embedModel}`,
        content: { parts: [{ text: "test embedding" }] }
      })
    }
  )
  const embedData = await embedRes.json()
  if (embedData.embedding?.values) {
    console.log("PASS Embedding fallback: vector length =", embedData.embedding.values.length)
  } else {
    console.log("Embed fallback error:", JSON.stringify(embedData).slice(0, 200))
  }
}
