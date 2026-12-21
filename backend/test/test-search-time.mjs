import dotenv from "dotenv"
dotenv.config()
import axios from "axios"

const AGENT_URL = "http://localhost:8003"
const USER_ID   = "6b2811982ea4a4fb985f036f"
const CONV_ID   = "6b2827e440e45539546ea21d"

const tests = [
    { label: "search agent - date/time",  agent: "search", prompt: "what is today date and current time?" },
    { label: "chat agent - date/time",    agent: "chat",   prompt: "what is the current date and time right now?" },
    { label: "auto router - time",        agent: "auto",   prompt: "what time is it right now?" },
]

for (const t of tests) {
    process.stdout.write(`Testing ${t.label} ... `)
    try {
        const { data } = await axios.post(`${AGENT_URL}/chat`,
            { prompt: t.prompt, conversationId: CONV_ID, agent: t.agent },
            { headers: { "x-user-id": USER_ID, "Content-Type": "application/json" }, timeout: 90_000 }
        )
        const answer = data.answer || ""
        // Check if answer contains a year/time pattern
        const hasTime = /\d{4}|\d{1,2}:\d{2}|january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(answer)
        if (answer.length > 0 && hasTime) {
            console.log("\x1b[32mPASS\x1b[0m")
            console.log("  Answer:", answer.slice(0, 120).replace(/\n/g, " "))
        } else {
            console.log("\x1b[31mFAIL\x1b[0m - no date/time found in answer")
            console.log("  Answer:", answer.slice(0, 120).replace(/\n/g, " "))
        }
    } catch(err) {
        console.log("\x1b[31mFAIL\x1b[0m -", err.response?.data || err.message)
    }
}
