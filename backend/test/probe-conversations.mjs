/**
 * Times the exact Conversation queries used by the chat service against MongoDB
 * from a fresh process, to isolate query latency from long-running service state.
 * Run from: backend/services/chat
 */
import dotenv from "dotenv"
dotenv.config()
import mongoose from "mongoose"
import fs from "fs"
import { readFileSync } from "fs"
import { fileURLToPath } from "url"

const env = dotenv.parse(readFileSync(new URL("../services/chat/.env", import.meta.url)))
const uri = env.MONGODB_URI.replace(/"/g, "")

const t0 = Date.now()
await mongoose.connect(uri)
console.log("connect ms:", Date.now() - t0)

const conversationSchema = new mongoose.Schema({ title: String, userId: String }, { timestamps: true })
const Conversation = mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema)

const time = async (label, fn) => {
  const s = Date.now()
  try {
    const r = await fn()
    console.log(`${label}: ${Date.now() - s}ms ->`, typeof r === "number" ? r : "ok")
  } catch (e) {
    console.log(`${label}: FAILED after ${Date.now() - s}ms ->`, e.message)
  }
}

await time("countDocuments", () => Conversation.countDocuments({}))
await time("count for user", () => Conversation.countDocuments({ userId: "6b27f6c870bb37a44c9045bc" }))
await time("find+sort (exact route query)", () => Conversation.find({ userId: "6b27f6c870bb37a44c9045bc" }).sort({ updatedAt: -1 }))
await time("find no sort", () => Conversation.find({ userId: "6b27f6c870bb37a44c9045bc" }))
await time("findOne", () => Conversation.findOne({ userId: "6b27f6c870bb37a44c9045bc" }))
await time("lean find+sort", () => Conversation.find({ userId: "6b27f6c870bb37a44c9045bc" }).sort({ updatedAt: -1 }).lean())

await mongoose.disconnect()
