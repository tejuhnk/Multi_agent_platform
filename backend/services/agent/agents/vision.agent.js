import { getModel } from "../config/llmModels.js"
import axios from "axios"
import { uploadToS3 } from "../utils/uploadToS3.js"
import { getFromS3 } from "../utils/getFromS3.js"
import { downloadFromS3 } from "../utils/downloadFromS3.js"
import { deductCredits } from "../utils/deductCredits.js"
import { checkAgentLimit } from "../config/agentLimit.js"
import { invokeWithRetry } from "../utils/invokeWithRetry.js"
export const visionAgent=async (state) => {

    // Hoisted so the error fallback can reference previous-image context
    let previousImage=null
    let previousBuffer=null
    let previousUrl=null

    try {
        await checkAgentLimit(state.userId,"image")
         const llm=await getModel("image")

        // Previously generated image in this conversation (shared context)
        previousImage=(
            state.previousArtifact &&
            ["image","vision"].includes(String(state.previousArtifact.type||"").toLowerCase()) &&
            state.previousArtifact.s3Key
        ) ? state.previousArtifact : null

        if(previousImage){
            try {
                previousBuffer=await downloadFromS3(previousImage.s3Key)
                previousUrl=await getFromS3(previousImage.s3Key,10*60)
            } catch (error) {
                console.log("previous image retrieval failed",error?.message)
                previousBuffer=null
                previousUrl=null
            }
        }

        const previousContext=previousImage && previousUrl ? `
The user previously generated an image titled "${previousImage.title}" in this conversation.

- Its stored file reference is: ${previousImage.s3Key}
- A temporary secure link to the previous image is: ${previousUrl}

If the user asks for a similar or related image, keep the same subject and style while applying their requested changes.
` : ""

    const res=await invokeWithRetry(llm,`
        You are an elite AI image prompt engineer.

Convert the user request into a highly detailed image generation prompt.

${previousContext}

Requirements:

- Cinematic lighting
- Professional composition
- Ultra realistic
- High detail
- Beautiful color palette
- Sharp focus
- 8K quality
- Photorealistic
- Depth of field
- Professional photography
- Stunning visuals

Return only the image prompt.

User Request:
${state.prompt}

        `)

const prompt=res.content.trim()

const imageUrl=`https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}`

const imageRes=await axios.get(imageUrl,{responseType:"arraybuffer"})
await deductCredits(state.userId,"vision")
const buffer=Buffer.from(imageRes.data)
const filename=`image-${Date.now()}.png`

await uploadToS3(filename,buffer,"image/png")
const downloadUrl=await getFromS3(filename,10*60)

return {
    ...state,
    images:[downloadUrl],
    artifacts:[
        {
            id: previousImage ? previousImage.id : Date.now(),
            type:"Image",
            title:state.prompt,
            s3Key:filename,
            files:[]
        }
    ],
    aiResponse:`
![Generated Image](${downloadUrl})

${previousBuffer ? `_Previous image retrieved from storage and used as reference for this generation._` : ""}

📥 [Download Image](${downloadUrl})

⏳ Link expires in 10 minutes.`
}
    } catch (error) {
       console.log(error)
       // Graceful degradation: if generation fails but a previous image exists in
       // this conversation, return it instead of a bare failure.
       if(previousUrl){
            return {
                ...state,
                images:[previousUrl],
                artifacts:[
                    {
                        id: previousImage.id,
                        type:"Image",
                        title:previousImage.title,
                        s3Key:previousImage.s3Key,
                        files:[]
                    }
                ],
                aiResponse:`
The image generation service is temporarily unavailable, so here is the previously generated image from this conversation:

![Previous Image](${previousUrl})

📥 [Download Previous Image](${previousUrl})
`
            }
       }
         return {
            ...state,
            aiResponse:error?.data?.message || "failed to generate image"
        }
    }


}
