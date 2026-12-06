// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getStorage } from "firebase/storage";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBFEG1gZ_AnxrzXO802TefFtj9DQWxH03E",
  authDomain: "vehicle-rental-5c6a9.firebaseapp.com",
  projectId: "vehicle-rental-5c6a9",
  storageBucket: "vehicle-rental-5c6a9.firebasestorage.app",
  messagingSenderId: "59207150286",
  appId: "1:59207150286:web:5a42c418b4a0bdeee9fe9f",
  measurementId: "G-9MZBJ612K1"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const storage = getStorage(app);
export default app;

if (typeof window !== "undefined") {
  try {
    getAnalytics(app);
  } catch {
    // Ignore analytics errors if blocked by browser privacy settings
  }
}