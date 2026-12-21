import { getContext } from "../utils/getContext.js"

// Loads shared conversation context (history, previous artifact, previous uploaded file)
// before routing. Runs for every request; failures degrade gracefully to empty context.
export const contextLoader = async (state) => {
    let conversationHistory = []
    let previousArtifact = null
    let previousUploadedFile = null

    try {
        if (state.conversationId && state.userId) {
            const messages = await getContext(state.conversationId, state.userId)

            if (Array.isArray(messages) && messages.length > 0) {
                conversationHistory = messages.map(m => ({
                    role: m.role,
                    content: typeof m.content === "string" ? m.content : ""
                })).filter(m => m.content)

                // Latest artifact in this conversation (newest message first wins)
                for (let i = messages.length - 1; i >= 0; i--) {
                    const arts = messages[i]?.artifacts
                    if (Array.isArray(arts) && arts.length > 0) {
                        previousArtifact = arts[arts.length - 1]
                        break
                    }
                }

                // Latest uploaded file reference in this conversation
                for (let i = messages.length - 1; i >= 0; i--) {
                    const uf = messages[i]?.uploadedFile
                    if (uf && uf.s3Key) {
                        previousUploadedFile = uf
                        break
                    }
                }
            }
        }
    } catch (error) {
        console.log("context loader error", error?.message)
    }

    return {
        ...state,
        conversationHistory,
        previousArtifact,
        previousUploadedFile
    }
}
