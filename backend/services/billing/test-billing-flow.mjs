/**
 * Razorpay TEST-mode billing flow verification (no real transaction).
 * Steps: create order via gateway -> verify with locally computed HMAC (test secret)
 * -> credits awarded once -> replay verify -> credits unchanged.
 * Run from: backend/services/billing
 */
import dotenv from "dotenv"
dotenv.config()
import axios from "axios"
import crypto from "crypto"

const GATE = "http://localhost:8000"
const SESSION = "test-session-1797788056466"
const USER_ID = "6b2811982ea4a4fb985f036f"

const jar = axios.create({ withCredentials: true, timeout: 30000,
  headers: { Cookie: `session=${SESSION}`, "x-user-id": USER_ID } })

const G = s => `\x1b[32m${s}\x1b[0m`, R = s => `\x1b[31m${s}\x1b[0m`
const pass = (l, d="") => console.log(`  ${G("PASS")}  ${l}${d?"  "+d:""}`)
const fail = (l, d="") => console.log(`  ${R("FAIL")}  ${l}${d?"  "+d:""}`)

const me1 = (await jar.get(`${GATE}/api/me`)).data

let order, plan
try {
  const r = (await jar.post(`${GATE}/api/billing/create`, { plan: "starter" })).data
  order = r.order; plan = r.plan
  order && order.id ? pass("Order created (TEST mode)", `orderId=${order.id} amount=${order.amount}`) : fail("Order created", JSON.stringify(r).slice(0,120))
} catch (e) { fail("Order created", String(e?.response?.data || e).slice(0,150)); process.exit(1) }

const paymentId = `pay_test_${Date.now()}`
const signature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
  .update(`${order.id}|${paymentId}`).digest("hex")

let creditsAfterFirst = null
try {
  const v = await jar.post(`${GATE}/api/billing/verify`, {
    razorpay_order_id: order.id, razorpay_payment_id: paymentId, razorpay_signature: signature })
  const me2 = (await jar.get(`${GATE}/api/me`)).data
  creditsAfterFirst = me2.credits
  const awarded = creditsAfterFirst > me1.credits
  v.data?.message === "Payment Verified" && awarded
    ? pass("Verify + credit award", `before=${me1.credits} after=${creditsAfterFirst}`)
    : fail("Verify + credit award", `before=${me1.credits} after=${creditsAfterFirst} msg=${v.data?.message}`)
} catch (e) { fail("Verify + credit award", String(e?.response?.data || e).slice(0,150)) }

try {
  const replay = await jar.post(`${GATE}/api/billing/verify`, {
    razorpay_order_id: order.id, razorpay_payment_id: paymentId, razorpay_signature: signature })
  const me3 = (await jar.get(`${GATE}/api/me`)).data
  const msgOk = replay.data?.message === "Payment Already Verified"
  msgOk && me3.credits === creditsAfterFirst
    ? pass("Duplicate verify blocked", `credits stayed ${me3.credits}`)
    : fail("Duplicate verify blocked", `msg=${replay.data?.message} credits=${me3.credits}`)
} catch (e) { fail("Duplicate verify blocked", String(e?.response?.data || e).slice(0,150)) }

try {
  await jar.post(`${GATE}/api/billing/verify`, {
    razorpay_order_id: order.id, razorpay_payment_id: "pay_fake", razorpay_signature: "deadbeef" })
  fail("Bad signature rejected", "verify accepted invalid signature")
} catch (e) {
  const code = e?.response?.status
  code === 400 ? pass("Bad signature rejected (400)") : fail("Bad signature rejected", `HTTP ${code}`)
}

try {
  const before = (await jar.get(`${GATE}/api/me`)).data.credits
  const d = await axios.post("http://localhost:8001/deduct-credits",
    { userId: USER_ID, agent: "chat" }, { timeout: 15000 })
  const after = (await jar.get(`${GATE}/api/me`)).data.credits
  d.data?.success && after === before - 1
    ? pass("Credit deduction consistent", `before=${before} after=${after} (-1 chat)`)
    : fail("Credit deduction consistent", `before=${before} after=${after} resp=${JSON.stringify(d.data).slice(0,80)}`)
} catch (e) { fail("Credit deduction consistent", String(e?.response?.data || e).slice(0,150)) }
