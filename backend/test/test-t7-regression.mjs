/**
 * Re-runs T7 (vision follow-up) and a compact regression across every agent path.
 * Run from: backend/services/agent
 */
import dotenv from "dotenv"
dotenv.config()
import axios from "axios"

const AGENT = "http://localhost:8003"
const CHAT = "http://localhost:8002"
const USER = "6b2811982ea4a4fb985f036f"
const G = s => `\x1b[32m${s}\x1b[0m`, R = s => `\x1b[31m${s}\x1b[0m`
const sleep = ms => new Promise(r => setTimeout(r, ms))
const out = []

async function conv() {
  const { data } = await axios.get(`${CHAT}/create-conversation`,
    { headers: { "x-user-id": USER }, timeout: 8000 })
  return data._id
}
async function send(c, prompt, agent) {
  const { data } = await axios.post(`${AGENT}/chat`,
    { prompt, conversationId: c, agent },
    { headers: { "x-user-id": USER }, timeout: 240000 })
  return data
}

// T7 rerun
try {
  const c = await conv()
  const first = await send(c, "A simple green triangle on white background", "vision")
  const key1 = first?.artifacts?.[0]?.s3Key
  await sleep(8000)
  const second = await send(c, "Generate another image similar to the previous one.", "auto")
  const key2 = second?.artifacts?.[0]?.s3Key
  const graceful = /previous|unavailable/i.test(second.answer || "")
  const ok = Boolean(key1) && Boolean(key2) && graceful
  out.push([ok ? G("PASS") : R("FAIL"), `T7 Vision follow-up`, `key1=${key1} key2=${key2} graceful=${graceful}`])
} catch (e) { out.push([R("FAIL"), "T7 Vision follow-up", String(e).slice(0,120)]) }

// Regression: one direct call per agent path
const cases = [
  ["chat",   "Reply with exactly: REG_OK"],
  ["search", "What is 2+2?"],
  ["coding", "Explain what a for loop does"],
  ["pdf",    "Generate a short PDF about testing"],
  ["ppt",    "Create a short presentation about testing"],
]
for (const [agent, prompt] of cases) {
  try {
    const c = await conv()
    const r = await send(c, prompt, agent)
    const ok = r.answer && !/failed/i.test(r.answer)
    out.push([ok ? G("PASS") : R("FAIL"), `Regression ${agent}`, (r.answer||"").slice(0,70).replace(/\n/g," ")])
  } catch (e) { out.push([R("FAIL"), `Regression ${agent}`, String(e).slice(0,100)]) }
  await sleep(6000)
}

console.log("\n" + "=".repeat(60))
for (const [s, l, d] of out) console.log(`  ${s}  ${l}  ${d}`)
console.log("=".repeat(60))
