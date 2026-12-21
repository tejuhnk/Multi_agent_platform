import { GetObjectCommand } from "@aws-sdk/client-s3"
import { s3 } from "../config/s3.js"

// Downloads the actual object bytes from S3 so agents can reuse stored files
export const downloadFromS3=async (filename)=>{
  const res=await s3.send(
    new GetObjectCommand({
        Bucket:process.env.AWS_BUCKET_NAME,
        Key:filename
    })
  )
  const chunks=[]
  for await (const chunk of res.Body) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
