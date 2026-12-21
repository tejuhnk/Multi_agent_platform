// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider} from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "cortex3-a1b30.firebaseapp.com",
  projectId: "cortex3-a1b30",
  storageBucket: "cortex3-a1b30.firebasestorage.app",
  messagingSenderId: "874892122333",
  appId: "1:874892122333:web:32ab3775249743fca6e334"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig)
export const auth=getAuth(app)
export const googleProvider=new GoogleAuthProvider()