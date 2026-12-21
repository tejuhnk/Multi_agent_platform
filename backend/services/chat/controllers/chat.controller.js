import Conversation from "../models/coversation.model.js"
import Message from "../models/message.model.js"

// Returns the conversation only when it belongs to the requesting user
const ownedConversation=async (conversationId,userId)=>{
    const conversation=await Conversation.findById(conversationId).lean()
    if(!conversation){
        return { error:"conversation not found", status:404 }
    }
    if(!userId || !conversation.userId || String(conversation.userId)!==String(userId)){
        return { error:"unauthorized conversation access", status:403 }
    }
    return { conversation }
}

export const createConversation=async (req,res) => {
  try {
    const userId=req.headers["x-user-id"]
    console.log("userId",userId)
    const conversation=await Conversation.create({
        userId:userId
    })

    return res.status(200).json(conversation)
  } catch (error) {
     return res.status(500).json({message:`create conversation error ${error}`})
  }
}

export const getConversations=async (req,res) => {
  try {
    const userId=req.headers["x-user-id"]
    console.log("userId",userId)
    const conversations=await Conversation.find({
        userId:userId
    }).sort({updatedAt:-1})

    return res.status(200).json(conversations)
  } catch (error) {
     return res.status(500).json({message:`get conversation error ${error}`})
  }
}

export const updateConversation=async (req,res) => {
  try {
    const {id,title}=req.body
    const userId=req.headers["x-user-id"]
    const owned=await ownedConversation(id,userId)
    if(owned.error){
        return res.status(owned.status).json({message:owned.error})
    }
    const conversation=await Conversation.findByIdAndUpdate(id,{
        title
    })

    return res.status(200).json(conversation)
  } catch (error) {
     return res.status(500).json({message:`update conversation error ${error}`})
  }
}

export const saveMessage=async (req,res) => {
    try {
        const {conversationId,role,content,images,artifacts,uploadedFile}=req.body
        const message=await Message.create({
            conversationId,
            content,
            role,
            images,
            artifacts,
            ...(uploadedFile ? { uploadedFile } : {})
        })
        return res.status(200).json(message)
    } catch (error) {
        return res.status(500).json({message:`save message error ${error}`})
    }
}

export const getMessages=async (req,res) => {
    try {
        const userId=req.headers["x-user-id"]
        const owned=await ownedConversation(req.params.conversationId,userId)
        if(owned.error){
            return res.status(owned.status).json({message:owned.error})
        }
        const messages=await Message.find({
            conversationId:req.params.conversationId
        })
        return res.status(200).json(messages)
    } catch (error) {
        return res.status(500).json({message:`get messages error ${error}`})
    }
}

// Returns the last 20 messages with full artifact + uploadedFile data for context loading
// Enforces user isolation: the conversation must belong to the requesting user
export const getContext=async (req,res) => {
    try {
        const userId=req.headers["x-user-id"]
        const owned=await ownedConversation(req.params.conversationId,userId)
        if(owned.error){
            return res.status(owned.status).json({message:owned.error})
        }
        const messages=await Message.find({
            conversationId:req.params.conversationId
        }).sort({createdAt:-1}).limit(20).lean()

        // Return in chronological order
        messages.reverse()
        return res.status(200).json(messages)
    } catch (error) {
        return res.status(500).json({message:`get context error ${error}`})
    }
}
