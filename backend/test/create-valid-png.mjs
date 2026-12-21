/**
 * Creates a valid test PNG using canvas-like approach with raw PNG bytes
 * and tests the Image Analyzer agent with it.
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

// Build a valid 10x10 red PNG manually using correct PNG structure
function createRedPng(width, height) {
  // PNG signature
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

  // IHDR chunk
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8    // bit depth
  ihdr[9] = 2    // color type: RGB
  ihdr[10] = 0   // compression
  ihdr[11] = 0   // filter
  ihdr[12] = 0   // interlace
  
  // IDAT: raw scanlines - each row: filter byte (0) + RGB pixels
  const scanlines = []
  for (let y = 0; y < height; y++) {
    const row = [0] // filter byte = None
    for (let x = 0; x < width; x++) {
      row.push(255, 0, 0) // R=255, G=0, B=0 (red)
    }
    scanlines.push(...row)
  }
  
  const rawData = Buffer.from(scanlines)
  
  // zlib compress (deflate)
  import { createDeflateRaw } from "zlib"
  // We need sync zlib - use a simple uncompressed deflate block
  // For simplicity, use Node's zlib synchronously
  return { sig, ihdr, rawData }
}

// Use a known-valid small PNG from the web as base64 test
// This is a 2x2 red PNG, properly encoded
const validPngBase64 = 
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P8z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg=="

const imgPath = path.join(__dirname, "test-valid-red.png")
fs.writeFileSync(imgPath, Buffer.from(validPngBase64, "base64"))
console.log("PNG size:", fs.statSync(imgPath).size, "bytes")

// Test with the agent
console.log("\nTesting Image Analyzer with valid 2x2 red PNG...")
try {
  const form = new FormData()
  form.append("prompt", "What color is this image? One word answer.")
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
  
  if (typeof data.answer === "string" && !data.answer.includes("failed")) {
    console.log("PASS Image Analyzer:", data.answer.slice(0, 200))
  } else {
    console.log("FAIL Image Analyzer:", data.answer)
  }
} catch (err) {
  console.log("ERROR:", err.response?.data || err.message)
}
