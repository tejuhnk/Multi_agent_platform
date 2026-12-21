import dotenv from "dotenv"
dotenv.config()
const KEY = process.env.GOOGLE_GENAI_API_KEY

const tinyRedPng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI6QAAAABJRU5ErkJggg=="

for (const model of ["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.8-flash"]) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${KEY}`,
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
  const data = await res.json()
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  if (text) {
    console.log(`PASS vision ${model}: "${text}"`)
  } else {
    console.log(`FAIL vision ${model}: HTTP ${res.status} — ${data.error?.message?.slice(0,100)}`)
  }
}
