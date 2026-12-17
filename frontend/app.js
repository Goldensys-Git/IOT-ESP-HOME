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

import {
  getDatabase,
  ref,
  onValue,
  set,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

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
const db = getDatabase(app);

// App
const LoginForm = document.querySelector("#login-form");
const LoginEmail = document.querySelector("#login-email");
const LoginPassword = document.querySelector("#login-password");
const LoginMessage = document.querySelector("#login-message");

const CommandFeedback = document.querySelector("#command-feedback");
const PowerSubmit = document.querySelector("#power-submit");

const LogoutButton = document.querySelector("#logout");

const LoginSection = document.querySelector("#login-section");
const HudSection = document.querySelector("#hud-section");
let StoredUnsubscribeFunction;
let StoredCommandFunction;
let StoredObject;
let CommandFeedBackObject;

const StatusPC = document.querySelector("#status-pc");
const lastHeartBeat = document.querySelector("#last-heartbeat");

const PCHUDintervalTime = 5000;
let PCHUDintervalID;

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
    LoginMessage.textContent = value;
  } else {
    LoginMessage.textContent = "";
  }
}

function updatePCHud(status, HeartBeat) {
  if (status === undefined || HeartBeat === undefined) {
    console.log("ERROR: not enough values for HUD");
    return;
  }

  const IsFresh = Date.now() - HeartBeat < 70000;
  const IsOnline = status === true && IsFresh;

  if (IsFresh) {
    const dateString = new Date(HeartBeat).toLocaleString("pt-BR");
    lastHeartBeat.textContent = dateString;
    lastHeartBeat.style.backgroundColor = "green";
  } else {
    if (HeartBeat === 0) {
      lastHeartBeat.textContent = "NUNCA";
    } else {
      const dateString = new Date(HeartBeat).toLocaleString("pt-BR");
      lastHeartBeat.textContent = dateString;
    }

    lastHeartBeat.style.backgroundColor = "red";
  }

  if (IsOnline) {
    StatusPC.textContent = "ONLINE";
    StatusPC.style.backgroundColor = "green";
  } else {
    StatusPC.textContent = "SEM RESPOSTA";
    StatusPC.style.backgroundColor = "red";
  }
}
function returnPowerAvaiability() {
  if (!CommandFeedBackObject || CommandFeedBackObject.action != "standby") {
    PowerSubmit.textContent = "CONTROLADOR OCUPADO";
    PowerSubmit.style.backgroundColor = "red";
    return false
  }
  PowerSubmit.textContent = "ACIONAR COMPUTADOR";
  PowerSubmit.style.backgroundColor = "green";
  return true
}

function updateCommandFeedback(action, requestedAt, agent, success) {
  if (!action || requestedAt === undefined) {
    console.log("NOT ENOUGH INFO FOR COMMAND FEEDBACK");
    return;
  }

  let textContent;
  let formatedRequestedAt = requestedAt > 0 ? new Date(requestedAt).toLocaleString("pt-BR") : "NUNCA"


  if (success) {
    textContent = `COMANDO ${action} EXECUTADO EM ${formatedRequestedAt} AGENTE: ${agent}`;
    
  }
  else {
    textContent = `ERRO: ${action} EM ${formatedRequestedAt} AGENTE: ${agent}`
  }

  CommandFeedback.textContent = textContent;

}

onAuthStateChanged(auth, (user) => {
  if (user) {
    ToggleLoginPage(false);
    const StatusRef = ref(db, "pc/status");
    StoredUnsubscribeFunction = onValue(StatusRef, (snapshot) => {
      StoredObject = snapshot.val();
      if (!StoredObject) return;
      updatePCHud(StoredObject.online, StoredObject.lastHeartbeat);
    });

    PCHUDintervalID = setInterval(() => {
      if (!StoredObject) {
        return;
      }
      updatePCHud(StoredObject.online, StoredObject.lastHeartbeat);
    }, PCHUDintervalTime);

    const CommandRef = ref(db, "pc/command");
    StoredCommandFunction = onValue(CommandRef, (snapshot) => {
      if (!snapshot.val()) return;
      CommandFeedBackObject = snapshot.val();
      PowerSubmit.disabled = !returnPowerAvaiability();
      updateCommandFeedback(CommandFeedBackObject.action, CommandFeedBackObject.requestedAt, CommandFeedBackObject.agent, true);
    });
  } else {
    ToggleLoginPage(true);
  }
});

LoginForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const Email = LoginEmail.value;
  const Password = LoginPassword.value;

  signInWithEmailAndPassword(auth, Email, Password)
    .then((UserCredential) => {
      // Login Succeded
      displayLoginMessage("");
      LoginEmail.value = "";
      LoginPassword.value = "";
      const User = UserCredential.user;
    })
    .catch((error) => {
      // Login Failed
      displayLoginMessage(error.message);
    });
});

LogoutButton.addEventListener("click", (event) => {
  signOut(auth).then(() => {
    LoginEmail.value = "";
    LoginPassword.value = "";
    displayLoginMessage("Usuário Saiu Com Sucesso.");
  });
  if (StoredUnsubscribeFunction) {
    StoredUnsubscribeFunction();
  }

  if (StoredCommandFunction) {
    StoredCommandFunction();
  }

  if (PCHUDintervalID) {
    clearInterval(PCHUDintervalID);
    PCHUDintervalID = undefined;
  }

});

PowerSubmit.addEventListener("click", (event) => {
  event.preventDefault();

  if (!returnPowerAvaiability()) {
    updateCommandFeedback("CONTROLADOR NÃO PRONTO PARA EXECUTAR AÇÃO", Date.now(), "User", false)
    return
  }

  const CommandRef = ref(db, "pc/command");
  set(CommandRef, { action: "power_pulse", requestedAt: Date.now(), agent: "User" }).catch(
    (error) => {
      console.error(`ERROR: ${error} WHILE EXECUTING COMMAND`);
      updateCommandFeedback("FALHA DE COMUNICAÇÃO COM O SERVIDOR", Date.now(), "User", false);
    },
  );
});
