import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyCqY85_whC3H7TieId7ERSi3zzbdwVxQvY",
  authDomain: "chat-f2244.firebaseapp.com",
  projectId: "chat-f2244",
  storageBucket: "chat-f2244.firebasestorage.app",
  messagingSenderId: "856673798254",
  appId: "1:856673798254:web:32069588444d8df0543e7f",
  measurementId: "G-JFJNXF5FWP"
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
