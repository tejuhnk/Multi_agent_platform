import mongoose from "mongoose";

const fileSchema=new mongoose.Schema({
    name:String,
    content:String
},{
    _id:false
})

const artifactSchema=new mongoose.Schema({
    id:Number,
    type:String,
    title:String,
    files:[fileSchema],
    s3Key: String   // set for binary artifacts (PDF/PPT/image) so they can be retrieved later

},{
    _id:false
})

// Tracks uploaded files stored in S3 so agents can retrieve them later
const uploadedFileSchema=new mongoose.Schema({
    s3Key:    String,   // S3 object key (filename used in uploadToS3)
    mimetype: String,   // "application/pdf" | "image/png" etc.
    originalname: String,
    qdrantCollection: String, // only set for PDFs that were embedded
},{
    _id:false
})

const messageSchema=new mongoose.Schema({
    conversationId:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"Conversation"
    },
    role:{
        type:String,
        enum:["user","assistant"]
    },
    content:String,
    images:[String],
    artifacts:[artifactSchema],
    uploadedFile: uploadedFileSchema   // present on user messages that included a file
},{
    timestamps:true
})

const Message=mongoose.model("Message",messageSchema)
export default Message
