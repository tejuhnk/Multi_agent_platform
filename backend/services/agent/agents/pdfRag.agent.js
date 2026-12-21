import fs from "fs"
import path from "path"
import { createRequire } from "module"
import { pathToFileURL } from "url"
const require = createRequire(import.meta.url)
const { PDFParse } = require("pdf-parse")
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters"
import { vectorStore, existingVectorStore } from "../config/vectorDb.js"
import { getModel } from "../config/llmModels.js"
import { HumanMessage, SystemMessage } from "@langchain/core/messages"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { downloadFromS3 } from "../utils/downloadFromS3.js"
import { deductCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"

export const pdfRag=async (state)=>{
   // metadata returned to the controller so uploads are persisted for later reuse
   let fileMeta=null
   let pdfCollection=null

   try {
    await checkAgentLimit(state.userId,"pdf")

    let store=null
    let sourceLabel=""

    if(state.file){
        // ---- New upload: parse, embed, persist to S3 ----
        const fileUrl=pathToFileURL(state.file.path).href
        const parser=new PDFParse({ url: fileUrl })
        const result=await parser.getText()
        const text=result.text

        const spilliter=new RecursiveCharacterTextSplitter({
            chunkSize:1000,
            chunkOverlap:200
        })

        const docs=await spilliter.createDocuments([text])
        const collectionName=`pdf-${Date.now()}`;
        store=await vectorStore(docs,collectionName)
        sourceLabel=state.file.originalname

        // Persist the uploaded PDF so follow-ups do not require another upload
        try {
            const buffer=fs.readFileSync(state.file.path)
            const s3Key=`upload-pdf-${Date.now()}-${state.file.originalname}`
            await uploadToS3(s3Key,buffer,"application/pdf")
            fileMeta={
                s3Key,
                mimetype:"application/pdf",
                originalname:state.file.originalname,
                qdrantCollection:collectionName
            }
        } catch (error) {
            console.log("pdf upload persistence failed",error?.message)
        }
        pdfCollection=collectionName
    } else if(
        state.previousUploadedFile &&
        state.previousUploadedFile.mimetype==="application/pdf"
    ){
        // ---- Follow-up: reuse the existing Qdrant collection ----
        const previous=state.previousUploadedFile
        try {
            if(previous.qdrantCollection){
                store=await existingVectorStore(previous.qdrantCollection)
                sourceLabel=previous.originalname||"previously uploaded document"
            }
        } catch (error) {
            console.log("existing qdrant collection unavailable",error?.message)
            store=null
        }

        // Fallback: re-index from the persisted S3 copy of the PDF
        if(!store && previous.s3Key){
            try {
                const buffer=await downloadFromS3(previous.s3Key)
                const tmpPath=path.join(
                    state.file?.destination || "./temp",
                    `reuse-${Date.now()}.pdf`
                )
                fs.writeFileSync(tmpPath,buffer)
                const parser=new PDFParse({ url: pathToFileURL(tmpPath).href })
                const result=await parser.getText()
                const spilliter=new RecursiveCharacterTextSplitter({
                    chunkSize:1000,
                    chunkOverlap:200
                })
                const docs=await spilliter.createDocuments([result.text])
                const collectionName=`pdf-${Date.now()}`
                store=await vectorStore(docs,collectionName)
                sourceLabel=previous.originalname||"previously uploaded document"
                fs.unlinkSync(tmpPath)
                pdfCollection=collectionName
                fileMeta={ ...previous, qdrantCollection:collectionName }
            } catch (error) {
                console.log("pdf re-index fallback failed",error?.message)
                store=null
            }
        }

        if(!store){
            return {
                ...state,
                aiResponse:"The previously uploaded PDF is no longer available. Please upload it again to ask further questions."
            }
        }
    } else {
        return {
            ...state,
            aiResponse:"Please upload a PDF so I can answer questions about it."
        }
    }

    const relevantDocs=await store.similaritySearch(state.prompt,5)

    const context=relevantDocs.map(d=>d.pageContent).join("\n\n")

    const llm=await getModel("pdf-rag")

    // Brief conversation history so follow-up questions keep document-level context
    const historyBlock=(state.conversationHistory||[])
        .slice(-6)
        .map(m=>`${m.role==="user"?"User":"Assistant"}: ${String(m.content).slice(0,300)}`)
        .join("\n")

     const messages=[
        new SystemMessage(`You are CortexAI PDF Assistant.

Rules:

- Answer ONLY from the uploaded PDF.

- Never make up information.

- If the answer is not present in the PDF, reply:

"I couldn't find this information in the uploaded PDF."

- Use Markdown formatting.
`),

new HumanMessage(`
    Context:${context}

    ${historyBlock ? `Recent conversation (for resolving follow-up references):\n${historyBlock}\n` : ""}
     Question:${state.prompt}

     Source document: ${sourceLabel}
    `)
       ]


      const response=await invokeWithRetry(llm,messages)
      await deductCredits(state.userId,"pdf")
      console.log(response)
      return {
          ...state,
          aiResponse:response.content,
          fileMeta,
          pdfCollection
      }



   } catch (error) {
    console.log(error)
         return {
            ...state,
            aiResponse:error?.data?.message || "failed to analyze pdf",
            fileMeta,
            pdfCollection
        }
   }finally{
        if(state.file && state.file.path){
            try { fs.unlinkSync(state.file.path) } catch (error) { console.log("temp cleanup failed") }
        }
   }


}
