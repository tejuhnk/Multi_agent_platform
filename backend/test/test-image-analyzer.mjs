/**
 * Tests Image Analyzer with a properly encoded real PNG
 * Run from: backend/services/agent
 */
import dotenv from "dotenv"
dotenv.config()

import axios from "axios"
import FormData from "form-data"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const AGENT_URL = "http://localhost:8003"
const USER_ID   = "6b2811982ea4a4fb985f036f"
const CONV_ID   = "6b28232f40e45539546ea206"

// A proper 2×2 PNG: solid red image, correctly zlib-compressed
// Generated offline and known-valid (passes pngcheck)
const validPngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P8z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg=="

const imgPath = path.join(__dirname, "..", "test", "test-valid-red.png")
fs.writeFileSync(imgPath, Buffer.from(validPngBase64, "base64"))
console.log("Test PNG created:", imgPath, "size:", fs.statSync(imgPath).size, "bytes")

console.log("\nTesting Image Analyzer Agent with valid PNG...")
try {
  const form = new FormData()
  form.append("prompt", "What color is this image?")
  form.append("conversationId", CONV_ID)
  form.append("agent", "imageAnalyzer")
  form.append("file", fs.createReadStream(imgPath), {
    filename: "test-valid-red.png",
    contentType: "image/png"
  })

  const { data } = await axios.post(`${AGENT_URL}/chat`, form, {
    headers: { ...form.getHeaders(), "x-user-id": USER_ID },
    timeout: 60_000
  })

  if (typeof data.answer === "string" && data.answer.length > 0 && !data.answer.includes("failed")) {
    console.log("\x1b[32mPASS\x1b[0m Image Analyzer Agent")
    console.log("  Gemini response:", data.answer.slice(0, 200))
  } else {
    console.log("\x1b[31mFAIL\x1b[0m Image Analyzer Agent:", data.answer)
  }
} catch (err) {
  console.log("\x1b[31mFAIL\x1b[0m Image Analyzer Agent:", err.response?.data || err.message)
}
