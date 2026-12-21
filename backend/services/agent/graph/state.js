import { Annotation } from "@langchain/langgraph";


export const agentState=Annotation.Root({
    prompt:Annotation(),
    aiResponse:Annotation(),
    agent:Annotation(),
    conversationId:Annotation(),
    searchResults:Annotation(),
    images:Annotation(),
    artifacts:Annotation(),
    userId:Annotation(),
    file:Annotation(),

    // ---- Phase 2: shared context fields ----
    conversationHistory:Annotation(),   // [{role, content}] recent messages
    previousArtifact:Annotation(),      // last generated artifact in this conversation
    previousUploadedFile:Annotation(),  // {s3Key, mimetype, originalname, qdrantCollection}
    fileMeta:Annotation(),              // metadata of the file uploaded in THIS request
    pdfCollection:Annotation()          // qdrant collection name produced by pdfRag for this upload
})  
