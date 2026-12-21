/**
 * Injects a test session into Redis so agent tests can run
 * without requiring a real Firebase token.
 * This file is for testing only and must NOT be committed or used in production.
 */
import Redis from "ioredis"
import mongoose from "mongoose"
import dotenv from "dotenv"
import { readFileSync } from "fs"
import { createRequire } from "module"
import { fileURLToPath } from "url"
import path from "path"

// Load auth .env for MONGODB_URI + REDIS_URL
const authEnv = dotenv.parse(readFileSync(
    new URL("../services/auth/.env", import.meta.url)
))
const agentEnv = dotenv.parse(readFileSync(
    new URL("../services/agent/.env", import.meta.url)
))

const REDIS_URL  = authEnv.REDIS_URL.replace(/"/g, "")
const MONGO_URI  = authEnv.MONGODB_URI.replace(/"/g, "")

const redis = new Redis(REDIS_URL)

// ---- Mongoose: find or create a test user ----
await mongoose.connect(MONGO_URI)

const userSchema = new mongoose.Schema({
    firebaseUid: String,
    name: String,
    email: String,
    avatar: String,
    plan: { type: String, default: "free" },
    credits: { type: Number, default: 100 },
    totalCredits: { type: Number, default: 100 },
    planExpiresAt: Date,
}, { timestamps: true })

const User = mongoose.models.User || mongoose.model("User", userSchema)

let user = await User.findOne({ firebaseUid: "test-inject-uid" })
if (!user) {
    user = await User.create({
        firebaseUid: "test-inject-uid",
        name:  "TestUser",
        email: "testuser@cortexai.test",
        avatar: "",
        credits: 999,
        totalCredits: 999,
    })
    console.log("Created test user:", user._id.toString())
} else {
    // Ensure enough credits
    user.credits = 999
    await user.save()
    console.log("Found test user:", user._id.toString())
}

const userId   = user._id.toString()
const sessionId = "test-session-" + Date.now()
const sessionData = JSON.stringify({
    userId,
    name:         user.name,
    email:        user.email,
    avatar:       user.avatar,
    plan:         user.plan,
    credits:      user.credits,
    totalCredits: user.totalCredits,
    planExpiresAt: user.planExpiresAt,
})

// Store session in Redis (7-day TTL)
await redis.set(`session-${sessionId}`,    sessionData, "EX", 7 * 24 * 60 * 60)
await redis.set(`user-session-${userId}`,  sessionId,   "EX", 7 * 24 * 60 * 60)

console.log("SESSION_ID=" + sessionId)
console.log("USER_ID="    + userId)

await redis.quit()
await mongoose.disconnect()
