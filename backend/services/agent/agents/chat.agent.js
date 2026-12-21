import { AIMessage, HumanMessage, SystemMessage } from "@langchain/core/messages"
import { getModel } from "../config/llmModels.js"
import { getMemory } from "../config/memory.js"
import { deductCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"

export const chatAgent = async (state) => {

    try {

        await checkAgentLimit(state.userId,"chat")

        const llm = await getModel("chat")

    const history = state.conversationHistory && state.conversationHistory.length > 0
        ? state.conversationHistory
        : await getMemory(state.conversationId)

   const now = new Date()
   const currentDateTime = now.toLocaleString("en-US", {
       weekday: "long",
       year:    "numeric",
       month:   "long",
       day:     "numeric",
       hour:    "2-digit",
       minute:  "2-digit",
       second:  "2-digit",
       timeZoneName: "short"
   })

   const searchContext=state.searchResults?`
   Web Search Results:

${JSON.stringify(state.searchResults)}

Answer the user using only the above search results.
`:""

   // Summarize previously generated artifacts so the chat agent can reference them
   let artifactContext=""
   if(state.previousArtifact){
       const a=state.previousArtifact
       artifactContext=`
Previously generated content in this conversation:

- Type: ${a.type}
- Title: ${a.title}
${Array.isArray(a.files) && a.files.length ? `- Files: ${a.files.map(f=>f.name).join(", ")}` : ""}
${a.s3Key ? `- Stored file reference: ${a.s3Key}` : ""}

If the user refers to previously generated content, acknowledge it and describe it accurately.
`
   }

   let uploadedFileContext=""
   if(state.previousUploadedFile){
       const uf=state.previousUploadedFile
       uploadedFileContext=`
Previously uploaded file in this conversation:

- Name: ${uf.originalname}
- Type: ${uf.mimetype}
${uf.qdrantCollection ? `- Indexed document reference available` : ""}

If the user asks about the uploaded file without attaching it again, answer using the conversation context.
`
   }


    const systemPrompt = `
    You are CortexAI, an intelligent AI assistant.

Current date and time: ${currentDateTime}

    ${searchContext}

    ${artifactContext}

    ${uploadedFileContext}

    If searchContext exists:

- Use search results to answer.
- Do not mention internal tools.


    Rules:

- For simple questions, greetings, and short queries, respond naturally in plain text.
- For technical, educational, coding, or detailed topics, use clean Markdown.
- Remember information the user shared earlier in this conversation.


 Formatting:

- Use # for titles and ## for sections.
- Leave a blank line after headings.
- Use bullet points for lists.
- Use numbered lists for steps.
- Use fenced code blocks with language tags for code.
- Keep paragraphs short and readable.
- Never write headings and content on the same line.
- Never generate large walls of text.
`
    const messages = [
        new SystemMessage(systemPrompt)
    ]

    history.forEach(msg => {
        if (msg.role == "user") {
            messages.push(new HumanMessage(msg.content))
        }
        if (msg.role == "assistant") {
            messages.push(new AIMessage(msg.content))
        }
    });

    messages.push(new HumanMessage(state.prompt))



    const response = await invokeWithRetry(llm,messages)
      await deductCredits(state.userId,"chat")

    return {
        ...state,
        aiResponse: response.content,

    }
    } catch (error) {
        console.log(error)
         return {
            ...state,
            aiResponse:error?.data?.message || "failed to generate chat"
        }


    }


}
