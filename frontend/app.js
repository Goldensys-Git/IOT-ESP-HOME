//   IMPORTED FROM GOOGLES SDK INSTALL GUIDE
// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-analytics.js";
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDNRV3eOCAkvgALmoG-VLjybm5_GmNeFtY",
  authDomain: "esp-home-c7436.firebaseapp.com",
  databaseURL: "https://esp-home-c7436-default-rtdb.firebaseio.com",
  projectId: "esp-home-c7436",
  storageBucket: "esp-home-c7436.firebasestorage.app",
  messagingSenderId: "133213304979",
  appId: "1:133213304979:web:ace4bb32cf5122d06db566",
  measurementId: "G-06FP91REGB",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);

// App
const LoginForm = document.querySelector("#login-form");
const LoginEmail = document.querySelector("#login-email");
const LoginPassword = document.querySelector("#login-password");
const LoginMessage = document.querySelector('#login-message');

const LogoutButton = document.querySelector("#logout");

const LoginSection = document.querySelector("#login-section");
const HudSection = document.querySelector("#hud-section");



function ToggleLoginPage(value) {
  if (!value) {
    LoginSection.hidden = true;
    HudSection.hidden = false;
  } else {
    LoginSection.hidden = false;
    HudSection.hidden = true;
  }
}

function displayLoginMessage(value) {
  if (value) {
    LoginMessage.textContent = value
  }
  else {
    LoginMessage.textContent = ""
  }
}


onAuthStateChanged(auth, (user) => {
  if (user) {
    ToggleLoginPage(false)
  }
  else {
    ToggleLoginPage(true)
  }
})


LoginForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const Email = LoginEmail.value;
  const Password = LoginPassword.value;

  signInWithEmailAndPassword(auth, Email, Password)
  .then((UserCredential) => {
    // Login Succeded
    displayLoginMessage("")
    LoginEmail.value = ""
    LoginPassword.value = ""
    const User = UserCredential.user;
  }).catch((error) => {
    // Login Failed
    displayLoginMessage(error.message)
  })
  
});

// TODO:
//  signOut and stop the calling for the database after these are added
LogoutButton.addEventListener("click", (event) => {
  signOut(auth).then(() => {
    LoginEmail.value = ""
    LoginPassword.value = ""
    displayLoginMessage("Usuário Saiu Com Sucesso.")
  })
});
