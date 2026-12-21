import { createSlice } from "@reduxjs/toolkit";

const messageSlice=createSlice({
    name:"message",
    initialState:{
      messages:[],
      artifacts:[],
      isLoading:false,
      draft:""

    },
    reducers:{
       setMessages:(state,action)=>{
        state.messages=action.payload
       },
        addMessage:(state,action)=>{
        state.messages.push(action.payload)
       },
       setArtifacts:(state,action)=>{
        state.artifacts=action.payload
       },
       setIsLoading:(state,action)=>{
        state.isLoading=action.payload
       },
       setDraft:(state,action)=>{
        state.draft=action.payload
       },
       clearDraft:(state)=>{
        state.draft=""
       }


    }

})

export const {setMessages,addMessage,setArtifacts,setIsLoading,setDraft,clearDraft}=messageSlice.actions
export default messageSlice.reducer
