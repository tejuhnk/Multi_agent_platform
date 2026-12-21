import { TavilySearch } from "@langchain/tavily";
import dotenv from "dotenv"
dotenv.config()

export const searchTool = new TavilySearch({
  maxResults: 5,
  topic: "general",
  includeImages:true,
  apiKey: process.env.TAVILY_API_KEY
});