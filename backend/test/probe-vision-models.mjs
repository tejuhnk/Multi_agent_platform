import dotenv from "dotenv"
dotenv.config()
const KEY = process.env.GOOGLE_GENAI_API_KEY

// 1×1 red pixel PNG base64
const tinyPng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI6QAAAABJRU5ErkJggg=="

// Test models that LangChain @langchain/google-genai recognises as multimodal:
// model.startsWith("gemini-1.5") || model.startsWith("gemini-2") || model.startsWith("gemini-3")
const candidates = [
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3-flash-preview",
]

for (const model of candidates) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: "Reply with exactly: VISION_OK" },
            { inline_data: { mime_type: "image/png", data: tinyPng } }
          ]
        }]
      })
    }
  )
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  if (text) {
    console.log(`PASS  ${model}: "${text}"`)
  } else {
    console.log(`FAIL  ${model}: HTTP ${res.status} — ${data.error?.message?.slice(0, 100)}`)
  }
}
