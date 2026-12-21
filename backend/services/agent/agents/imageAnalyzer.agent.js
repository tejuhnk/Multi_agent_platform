
import { HumanMessage, SystemMessage } from "@langchain/core/messages"
import { getModel } from "../config/llmModels.js"
import fs from "fs/promises"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { downloadFromS3 } from "../utils/downloadFromS3.js"
import { deductCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"

export const imageAnalyzer =async (state) => {
     let fileMeta=null
     let tempPath=null

    try {
     await checkAgentLimit(state.userId,"image")
        const llm = await getModel("imageAnalyzer")

        let base64Image=null
        let mimetype=null

        if(state.file){
            // ---- New upload ----
            const imageBuffer = await fs.readFile(state.file.path)
            base64Image = imageBuffer.toString("base64")
            mimetype = state.file.mimetype
            tempPath = state.file.path

            // Persist the uploaded image so follow-ups do not require another upload
            try {
                const s3Key=`upload-image-${Date.now()}-${state.file.originalname}`
                await uploadToS3(s3Key,imageBuffer,state.file.mimetype)
                fileMeta={
                    s3Key,
                    mimetype:state.file.mimetype,
                    originalname:state.file.originalname
                }
            } catch (error) {
                console.log("image upload persistence failed",error?.message)
            }
        } else if(
            state.previousUploadedFile &&
            String(state.previousUploadedFile.mimetype||"").startsWith("image/")
        ){
            // ---- Follow-up: retrieve the previously uploaded image from storage ----
            try {
                const buffer=await downloadFromS3(state.previousUploadedFile.s3Key)
                base64Image=buffer.toString("base64")
                mimetype=state.previousUploadedFile.mimetype
                fileMeta=state.previousUploadedFile
            } catch (error) {
                console.log("previous image retrieval failed",error?.message)
                return {
                    ...state,
                    aiResponse:"The previously uploaded image is no longer available. Please upload it again."
                }
            }
        } else {
            return {
                ...state,
                aiResponse:"Please upload an image so I can analyze it."
            }
        }

        const messages = [
            new SystemMessage(
                `You are CortexAI image analyzer Agent.

Rules:

- Analyze only the uploaded image.
- Answer the user's question accurately.
- If text exists in the image, extract it.
- If charts or tables exist, explain them.
- If something is unclear, say so.
- Use Markdown when helpful.
- Do not hallucinate.
`
            ),
            new HumanMessage(
                {
                    content: [
                        {
                            type: "text",
                            text: state.prompt || "analyze the image"
                        },
                        {
                            type:"image_url",
                            "image_url":{
                                url:`data:${mimetype};base64,${base64Image}`
                            }
                        }
                    ]
                }

            )
        ]

const response=await invokeWithRetry(llm,messages,{delayMs:15000})
 await deductCredits(state.userId,"vision")
return {
    ...state,
    aiResponse:response.content,
    fileMeta
}

    } catch (error) {
       console.log(error)
         return {
            ...state,
            aiResponse:error?.data?.message || "failed to analyze image",
            fileMeta

}
    }
    finally{
      if(tempPath){
        try { await fs.unlink(tempPath) } catch (error) { console.log("temp cleanup failed") }
      }
    }
}
