import mongoose from "mongoose"

const connectDb=async ()=>{
    const uri=process.env.MONGODB_URI

    mongoose.connection.on("disconnected",()=>{
        console.log("db disconnected")
    })
    mongoose.connection.on("reconnected",()=>{
        console.log("db reconnected")
    })
    mongoose.connection.on("error",(error)=>{
        console.log(`db connection error ${error?.message}`)
    })

    const attempt=async ()=>{
        try {
            await mongoose.connect(uri)
            console.log("db connected")
            return true
        } catch (error) {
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
