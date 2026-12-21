import { getModel } from "../config/llmModels.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"

// Detects whether the prompt refers to a previously generated artifact or uploaded file
const referencesPrevious = (prompt="") => {
    const p=prompt.toLowerCase()
    return /previous|earlier|last |before|you generated|you created|again|follow-?up/.test(p)
}

const referencesType = (prompt="", words=[]) => {
    const p=prompt.toLowerCase()
    return words.some(w => p.includes(w))
}

export const router = async (state) => {

  // Explicit agent selection always wins
  if (state.agent && state.agent !== "auto") {
    return {
      ...state,
      agent: state.agent
    }
  }

  // Newly uploaded file routes by mimetype (unchanged Phase 1 behaviour)
  if(state.file){
    if(state.file.mimetype==="application/pdf"){
    return {
      ...state,
      agent:"pdfRag"
    }
  }

    if(state.file.mimetype.startsWith("image/")){
    return {
      ...state,
      agent:"imageAnalyzer"
    }
  }
  }

  // ---- Phase 2: follow-up routing on shared context ----
  const prompt=state.prompt || ""

  // Follow-up questions about a previously uploaded PDF -> reuse pdfRag collection
  if(
    !state.file &&
    state.previousUploadedFile &&
    state.previousUploadedFile.mimetype==="application/pdf" &&
    (referencesPrevious(prompt) || referencesType(prompt,["pdf","document","uploaded file"]))
  ){
    return { ...state, agent:"pdfRag" }
  }

  // Follow-up questions about a previously uploaded image -> imageAnalyzer
  if(
    !state.file &&
    state.previousUploadedFile &&
    String(state.previousUploadedFile.mimetype||"").startsWith("image/") &&
    (referencesPrevious(prompt) || referencesType(prompt,["image","picture","photo"]))
  ){
    return { ...state, agent:"imageAnalyzer" }
  }

  // References to previously generated artifacts route to the owning agent
  if(state.previousArtifact){
    const type=String(state.previousArtifact.type||"").toLowerCase()
    const isModify=referencesPrevious(prompt)

    if(isModify && type==="pdf" && referencesType(prompt,["pdf","document","chapter"])){
      return { ...state, agent:"pdf" }
    }
    if(isModify && (type==="ppt"||type==="presentation") && referencesType(prompt,["ppt","presentation","slide"])){
      return { ...state, agent:"ppt" }
    }
    if(isModify && type==="project" && referencesType(prompt,["website","site","page","code","project","design","color"])){
      return { ...state, agent:"coding" }
    }
    if(isModify && (type==="image"||type==="vision") && referencesType(prompt,["image","picture","similar"])){
      return { ...state, agent:"vision" }
    }
  }

  




  const llm = await getModel("router")
  const prompt1 = `You are an agent router.

Available agents:

- chat
- search
- coding
- pdf
- ppt
- vision 

Rules:

chat:
General conversation,
explanations,
learning,
questions.

search:
Current events,
latest information,
news,
recent developments,
internet lookup.

coding:
Generate code,
debug code,
build projects,
architecture,
API design.

pdf:
Questions about generate PDFs
or document context.

ppt:
Questions about generate ppts
or ppt context.

vision:
  Generate image,
  create image

Return ONLY one word:

chat
search
coding
pdf
ppt
vision

User Query:
 ${state.prompt}
`

  let routed="chat"
  try {
      const response = await invokeWithRetry(llm, prompt1)
      routed = response.content.trim().toLowerCase()
  } catch (error) {
      console.log("router llm fallback to chat", error?.message)
  }

  return {
    ...state,
    agent: routed
  }



}
