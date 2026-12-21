import express from "express"
import { createConversation, getConversations, getMessages, saveMessage, updateConversation, getContext } from "../controllers/chat.controller.js"

const router=express.Router()

router.get("/create-conversation",createConversation)
router.get("/get-conversations",getConversations)
router.post("/update-conversation",updateConversation)
router.post("/save-message",saveMessage)
router.get("/get-messages/:conversationId",getMessages)
router.get("/get-context/:conversationId",getContext)
export default router