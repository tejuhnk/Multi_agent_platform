import mongoose from "mongoose"

const connectDb=async ()=>{
    const uri=process.env.MONGODB_URI

    const attempt=async ()=>{
        try {
            await mongoose.connect(uri)
            console.log("db connected")
            return true
        } catch (error) {
            // Typical causes: current IP missing from the Atlas whitelist,
            // VPN/proxy interception, or a paused cluster.
            console.log(`db error ${error?.message}`)
            return false
        }
    }

    // Keep retrying with backoff instead of leaving the service permanently
    // degraded when Atlas is briefly unreachable at startup.
    let connected=await attempt()
    let delay=5000
    while(!connected){
        console.log(`db unavailable — retrying in ${delay/1000}s`)
        await new Promise(resolve=>setTimeout(resolve,delay))
        delay=Math.min(delay*2,60000)
        connected=await attempt()
    }
}

export default connectDb
