import axios from "axios"

// Fetches the last messages of a conversation (with artifacts + uploadedFile metadata)
// from the chat service. Only returns data when the conversation belongs to userId.
export const getContext=async (conversationId,userId)=>{
    try {
       const {data}=await axios.get(
        `${process.env.CHAT_SERVICE}/get-context/${conversationId}`,
        { headers:{ "x-user-id":userId } }
       )
       return Array.isArray(data) ? data : null
    } catch (error) {
        console.log("get context error",error?.response?.status)
        return null
    }
}
