/**
 * Isolates which auth-service dependency breaks Mongo TLS in-process.
 * Stages: (1) mongoose-only query, (2) redis connect, (3) firebase-admin init,
 * (4) repeat mongoose query after firebase init, (5) fresh second connection.
 * Run from: backend/services/auth
 */
import dotenv from "dotenv"
dotenv.config()
import mongoose from "mongoose"
import fs from "fs"
import { createRequire } from "module"

const require = createRequire(import.meta.url)
const uri = process.env.MONGODB_URI.replace(/"/g, "")

const userSchema = new mongoose.Schema({ firebaseUid: String, name: String, email: String, credits: Number }, { timestamps: true })
const User = mongoose.models.User || mongoose.model("User", userSchema)

const q = async (label) => {
  const s = Date.now()
  try { await User.findOne({ firebaseUid: "test-inject-uid" }).maxTimeMS(8000); console.log(`${label}: OK ${Date.now()-s}ms`) }
  catch (e) { console.log(`${label}: FAIL ${Date.now()-s}ms -> ${String(e?.message).slice(0,120)}`) }
}

await mongoose.connect(uri)
console.log("connected")
await q("1 mongo-only query")

// redis (mirrors service)
try {
  const Redis = (await import("ioredis")).default
  const redis = new Redis(process.env.REDIS_URL.replace(/"/g, ""))
  await redis.ping()
  console.log("2 redis: OK")
  redis.disconnect()
} catch (e) { console.log("2 redis: FAIL", String(e?.message).slice(0,80)) }

await q("3 mongo after redis")

// firebase-admin (mirrors service import order)
try {
  const admin = (await import("firebase-admin")).default
  const serviceAccount = JSON.parse(fs.readFileSync("./serviceAccountKey.json", "utf8"))
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) })
  console.log("4 firebase-admin initialized")
} catch (e) { console.log("4 firebase init FAIL", String(e?.message).slice(0,120)) }

await q("5 mongo after firebase-admin")

// fresh separate connection after firebase init
try {
  const c2 = await mongoose.createConnection(uri).asPromise()
  const User2 = c2.models.User || c2.model("User", userSchema)
  const s = Date.now()
  await User2.findOne({ firebaseUid: "test-inject-uid" }).maxTimeMS(8000)
  console.log(`6 fresh-connection query: OK ${Date.now()-s}ms`)
  await c2.close()
} catch (e) { console.log("6 fresh-connection FAIL:", String(e?.message).slice(0,120)) }

await mongoose.disconnect()
