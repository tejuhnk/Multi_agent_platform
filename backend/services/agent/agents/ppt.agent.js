import { getModel } from "../config/llmModels.js"
import { generatePpt } from "../utils/generatePpt.js"
import { getFromS3 } from "../utils/getFromS3.js"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { downloadFromS3 } from "../utils/downloadFromS3.js"
import { deductCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"
export const pptAgent=async (state) => {
    try {
        await checkAgentLimit(state.userId,"ppt")
        const llm=await getModel("ppt")

        // Previously generated presentation in this conversation (shared context)
        const previousPpt=(
            state.previousArtifact &&
            ["ppt","presentation"].includes(String(state.previousArtifact.type||"").toLowerCase()) &&
            state.previousArtifact.s3Key
        ) ? state.previousArtifact : null

        let previousStructure=null
        let previousBuffer=null
        if(previousPpt){
            try {
                previousBuffer=await downloadFromS3(previousPpt.s3Key)
                const structureFile=(previousPpt.files||[]).find(f=>f.name==="structure.json")
                if(structureFile){
                    previousStructure=JSON.parse(structureFile.content)
                }
            } catch (error) {
                console.log("previous ppt retrieval failed",error?.message)
                previousBuffer=null
                previousStructure=null
            }
        }

        const modifying=Boolean(previousStructure)

        const prompt=`You are a professional presentation designer.

Return ONLY valid JSON.

${modifying ? `MODIFICATION MODE:

- The user previously generated a presentation titled "${previousStructure.title}".
- Its full previous structure is given below.
- Apply the user's requested changes (add/edit/remove slides).
- Keep previous slides that the request does not change.

Previous structure:

${JSON.stringify(previousStructure)}

` : ""}Format:

{
"title":"",
"subtitle":"",
"slides":[
{
"title":"",
"points":[
"",
"",
"",
""
]
}
]
}

Rules:

- Generate exactly 6 content slides unless modifying an existing presentation.
- Each slide should have 4-6 concise bullet points.
- No markdown.
- No explanation.
- No code block.
- Return ONLY JSON.

Topic:

${state.prompt}`

const res=await invokeWithRetry(llm,prompt)
const data=JSON.parse(res.content)
await deductCredits(state.userId,"ppt")
const ppt=await generatePpt(data)
const buffer=await ppt.write({
    outputType:"nodebuffer"
})

const filename=`ppt-${Date.now()}.pptx`

await uploadToS3(filename,buffer,"application/vnd.openxmlformats-officedocument.presentationml.presentation")
const downloadUrl=await getFromS3(filename,24*60*60)

return {
    ...state,
    aiResponse:`# ✅ ${modifying ? "Presentation Updated" : "Presentation Generated"}

**${data.title}**

${previousBuffer ? `_Previous presentation retrieved from storage (${previousBuffer.length} bytes) and revised._` : ""}

📥 [Download PPT](${downloadUrl})

_Link expires in 10 minutes._`,
    artifacts:[
        {
            id: previousPpt ? previousPpt.id : Date.now(),
            type:"PPT",
            title:data.title,
            s3Key:filename,
            files:[
                { name:"structure.json", content:JSON.stringify(data) }
            ]
        }
    ]
}

    } catch (error) {
        console.log(error)
         return {
            ...state,
            aiResponse:error?.data?.message || "failed to generate ppt"
        }


    }
}
