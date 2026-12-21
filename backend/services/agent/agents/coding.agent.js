import { checkAgentLimit } from "../config/agentLimit.js"
import { getModel } from "../config/llmModels.js"
import { deductCredits } from "../utils/deductCredits.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"

export const codingAgent=async (state) => {
try {
   await checkAgentLimit(state.userId,"coding")
   const intentLlm=await getModel("intent")
   const llm=await getModel("coding")

   // Previously generated project in this conversation (shared context)
   const previousProject=(
        state.previousArtifact &&
        String(state.previousArtifact.type||"").toLowerCase()==="project" &&
        Array.isArray(state.previousArtifact.files) &&
        state.previousArtifact.files.length>0
   ) ? state.previousArtifact : null

   const intentRes=await invokeWithRetry(intentLlm,`
    You are an intent classifier.

Return ONLY one of these values.

CODE_GENERATION
CODE_REVIEW
CODE_EXPLANATION
DEBUGGING
OPTIMIZATION
CONVERSION
DOCUMENTATION

User Request:
${state.prompt}
    `)



    const intent=intentRes.content?.trim()
    const wantsModification=/previous|earlier|last |before|you generated|you created|change|modify|update|add|edit/i.test(state.prompt||"")

    if(intent=="CODE_GENERATION" || (previousProject && wantsModification)){

        // When modifying an existing project, pass the actual previous files so the
        // model edits them instead of starting from scratch.
        const previousFilesBlock = previousProject ? `
Previously generated project files (edit these, keep unchanged parts where the request does not require changes):

${previousProject.files.map(f=>`FILE: ${f.name}
${f.content}`).join("\n\n")}
` : ""

        const prompt=`
        You are CortexAI Coding Agent.

Generate the requested project.

Default stack:
- HTML
- CSS
- JavaScript

Use React / Next.js / Vue ONLY if explicitly requested.

Rules:

- Responsive
- Modern UI
- CSS Variables
- Flexbox/Grid
- Smooth Scroll
- Hover Effects
- Beautiful spacing
- Single page unless user asks otherwise.

IMAGES
=========================

Always use real Unsplash images.

Never use placeholders.

${previousFilesBlock ? `${previousFilesBlock}\nMODIFICATION MODE\n=========================\n- Base your output on the previously generated files above.\n- Apply the user's requested changes.\n- Keep file names consistent with the previous project.\n- Return the COMPLETE updated files.\n\n` : ""}
Return ONLY valid JSON.

Schema:

{
  "files":[
    {
      "name":"index.html",
      "content":"..."
    },
    {
      "name":"style.css",
      "content":"..."
    },
    {
      "name":"script.js",
      "content":"..."
    }
  ]
}

Rules:

- Output must start with {
- Output must end with }
- No markdown
- No explanation
- No extra text
- No \`\`\`
- Never mention intent

User Request:
${state.prompt}
        `
        const res=await invokeWithRetry(llm,prompt)
        console.log(res)
        const data=JSON.parse(res.content)
        await deductCredits(state.userId,"coding")

        // Preserve the existing artifact id and title when modifying the same project
        return {
            ...state,
            aiResponse: previousProject ? "Project updated successfully." : "Code Generated Successfully.",
            artifacts:[
                {
                    id: previousProject ? previousProject.id : Date.now(),
                    type:"Project",
                    files:data.files || [],
                    title: previousProject ? previousProject.title : state.prompt
                }
            ]
        }
    }

const res=await llm.invoke(`
    The user's request is:

${intent}

Return Markdown only.

Never generate project files.

Use headings like:

# Overview

## Explanation

## Problems

## Improvements

## Best Practices

## Optimized Code (if needed)

User Request:

${state.prompt}
        `)

   const data=res.content
   await deductCredits(state.userId,"coding")

   return {
    ...state,
    aiResponse:data,
    artifacts:[]
   }
} catch (error) {
   console.log(error)
         return {
            ...state,
            aiResponse:error?.data?.message || "failed to generate code",
            artifacts:[]
        }
}


}
