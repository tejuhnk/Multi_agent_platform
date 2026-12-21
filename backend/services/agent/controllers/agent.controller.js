import axios from "axios"
import { graph } from "../graph/graph.js"
import { addMessage } from "../config/memory.js"
export const agent=async (req,res,next) => {
    try {
        const {prompt,conversationId,agent}=req.body
        const file=req.file
        console.log("file",file)
        const userId=req.headers["x-user-id"]

        // Redis memory keeps its existing behaviour for every request
        await addMessage(conversationId,"user",prompt)

        const result=await graph.invoke({
            prompt,conversationId,agent,userId,file
        })
        console.log("result",result)

        // Persist the user message together with uploaded-file metadata so
        // later requests in this conversation can retrieve the stored file.
        const uploadedFile=file
            ? {
                s3Key:    result?.fileMeta?.s3Key,
                mimetype: file.mimetype,
                originalname: file.originalname,
                qdrantCollection: result?.pdfCollection || result?.fileMeta?.qdrantCollection
              }
            : (result?.fileMeta?.s3Key ? result.fileMeta : undefined)

        await axios.post(`${process.env.CHAT_SERVICE}/save-message`,{
            conversationId,role:"user",content:prompt,
            ...(uploadedFile && uploadedFile.s3Key ? { uploadedFile } : {})
        })

        await addMessage(conversationId,"assistant",result.aiResponse)
        await axios.post(`${process.env.CHAT_SERVICE}/save-message`,{
            conversationId,role:"assistant",content:result?.aiResponse,images:result?.images,artifacts:result?.artifacts
        })
        return res.status(200).json({
            answer:result?.aiResponse,
            images:result?.images,
            artifacts:result?.artifacts
        })
    } catch (error) {
       // Preserve Phase 1 behaviour: the user's message is still persisted on failure
       try {
           await axios.post(`${process.env.CHAT_SERVICE}/save-message`,{
               conversationId,role:"user",content:prompt
           })
       } catch (persistError) {
           console.log("failed to persist user message on error",persistError?.message)
       }
       next(error)
    }
}
