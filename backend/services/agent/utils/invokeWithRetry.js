// Retries an LLM invoke once after a short delay when the provider rate-limits us (429).
// Keeps agent responses resilient without changing their logic.
export const invokeWithRetry=async (llm,input,{retries=2,delayMs=20000}={})=>{
    let lastError=null
    for(let attempt=0;attempt<=retries;attempt++){
        try{
            return await llm.invoke(input)
        }catch(error){
            lastError=error
            const status=error?.status || error?.response?.status
            if(status!==429 || attempt===retries){
                throw error
            }
            await new Promise(r=>setTimeout(r,delayMs))
        }
    }
    throw lastError
}
