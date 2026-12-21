import express from "express"
import dotenv from "dotenv"
import proxy from "express-http-proxy"
dotenv.config()
import cors from "cors"
import cookieParser from "cookie-parser"
import { getCurrentUser } from "./controllers/user.controller.js"
import protect from "./middleware/auth.middleware.js"
import { proxyWithHeader } from "./utils/proxyWithHeader.js"
import morgan from "morgan"
const port =process.env.PORT

const app=express()
app.use(cors({
    origin:process.env.FRONTEND_URL,
    credentials:true
}))
app.use(morgan("dev"))
app.use(cookieParser())

// Only the public auth actions are exposed through the gateway; internal
// endpoints such as update-plan and deduct-credits stay service-to-service only.
const authPublic=express.Router()
authPublic.post("/login",(req,res,next)=>proxy(process.env.AUTH_SERVICE)(req,res,next))
authPublic.get("/logout",(req,res,next)=>proxy(process.env.AUTH_SERVICE)(req,res,next))
app.use("/api/auth",authPublic,(req,res)=>{
    res.status(403).json({message:"forbidden"})
})

app.use("/api/chat",protect,proxyWithHeader(process.env.CHAT_SERVICE))
app.use("/api/agent",protect,proxyWithHeader(process.env.AGENT_SERVICE))
app.use("/api/billing",protect,proxyWithHeader(process.env.BILLING_SERVICE))
app.get("/api/me",protect,getCurrentUser)
app.get("/",(req,res)=>{
    res.json({message:"hello from gateway v5"})
})

app.listen(port,()=>{
    console.log(`gateway started at ${port}`)
})
