// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCqY85_whC3H7TieId7ERSi3zzbdwVxQvY",
  authDomain: "chat-f2244.firebaseapp.com",
  projectId: "chat-f2244",
  storageBucket: "chat-f2244.firebasestorage.app",
  messagingSenderId: "856673798254",
  appId: "1:856673798254:web:32069588444d8df0543e7f",
  measurementId: "G-JFJNXF5FWP"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
