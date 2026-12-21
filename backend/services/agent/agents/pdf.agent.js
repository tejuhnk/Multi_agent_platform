import { getModel } from "../config/llmModels.js"
import { generatePdf } from "../utils/generatePdf.js"
import { getFromS3 } from "../utils/getFromS3.js"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { downloadFromS3 } from "../utils/downloadFromS3.js"
import { deductCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"
export const pdfAgent=async (state) => {
    try {
        const rate=await checkAgentLimit(state.userId,"pdf")


        const llm=await getModel("pdf")

        // Previously generated PDF in this conversation (shared context)
        const previousPdf=(
            state.previousArtifact &&
            String(state.previousArtifact.type||"").toLowerCase()==="pdf" &&
            state.previousArtifact.s3Key
        ) ? state.previousArtifact : null

        // Retrieve the actual previous document structure when available
        let previousStructure=null
        let previousBuffer=null
        if(previousPdf){
            try {
                previousBuffer=await downloadFromS3(previousPdf.s3Key)
                const structureFile=(previousPdf.files||[]).find(f=>f.name==="structure.json")
                if(structureFile){
                    previousStructure=JSON.parse(structureFile.content)
                }
            } catch (error) {
                console.log("previous pdf retrieval failed",error?.message)
                previousBuffer=null
                previousStructure=null
            }
        }

        const modifying=Boolean(previousStructure)

        const prompt=`
        You are an expert document writer.

Return ONLY valid JSON.

Do NOT return markdown.

Do NOT return explanations.

${modifying ? `MODIFICATION MODE:

- The user previously generated a PDF titled "${previousStructure.title}".
- Its full previous structure is given below.
- Apply the user's requested changes (add chapters/sections, revise content, etc.).
- Keep previous sections that the request does not change.

Previous structure:

${JSON.stringify(previousStructure)}

` : ""}Structure:

{
"title":"",
"subtitle":"",
"sections":[
{
"heading":"",
"points":[]
}
]
}

Generate 4-8 sections.

Each section should have 3-6 concise bullet points.

Topic:

${state.prompt}
        `

        const res=await invokeWithRetry(llm,prompt)
        const data=JSON.parse(res.content)
       await deductCredits(state.userId,"pdf")

        const pdfBuffer=await generatePdf(data)

        const filename=`pdf-${Date.now()}.pdf`
        await uploadToS3(filename,pdfBuffer,"application/pdf")

        const downloadUrl=await getFromS3(filename,24*60)

        return {
          ...state,
          aiResponse:`# ${modifying ? "PDF Updated" : "PDF Generated"}

**${data.title}**

${previousBuffer ? `_Previous document retrieved from storage (${previousBuffer.length} bytes) and revised._` : ""}

📥 [Download PDF](${downloadUrl})

_Link expires in 10 minutes._`,
          artifacts:[
            {
              id: previousPdf ? previousPdf.id : Date.now(),
              type:"PDF",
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
            aiResponse:error?.data?.message || "failed to generate pdf"
        }
    }
}
