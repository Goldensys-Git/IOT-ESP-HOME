#define ENABLE_USER_AUTH
#define ENABLE_DATABASE

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <FirebaseClient.h>
#include "secrets.h"

constexpr uint8_t RELAY_PIN = 25;
constexpr uint8_t RELAY_ACTIVE = LOW;
constexpr uint8_t RELAY_INACTIVE = HIGH;

constexpr unsigned long PULSE_DURATION_MS = 500;
constexpr unsigned long PULSE_COOLDOWN_MS = 5000;
constexpr unsigned long WIFI_RECONNECT_INTERVAL_MS = 5000;

constexpr const char *COMMAND_ACTION_PATH = "/pc/command/action";

WiFiClientSecure sslClient;
WiFiClientSecure streamSslClient;

using AsyncClient = AsyncClientClass;
AsyncClient aClient(sslClient);
AsyncClient streamClient(streamSslClient);

// Token refreshes automatically before the 3600s Firebase Auth expiry.
UserAuth userAuth(FIREBASE_API_KEY, ESP_EMAIL, ESP_PASSWORD, 3000);
FirebaseApp app;
RealtimeDatabase database;

bool streamStarted = false;
bool initialSyncDone = false;
bool relayActive = false;

unsigned long relayStartMs = 0;
unsigned long lastPulseMs = 0;
unsigned long lastWifiAttemptMs = 0;

void processData(AsyncResult &aResult);

void resetCommandToStandby() {
  database.set<String>(aClient, COMMAND_ACTION_PATH, "standby", processData, "resetTask");
}

void triggerRelayPulse() {
  unsigned long now = millis();
  bool cooldownElapsed = (lastPulseMs == 0) || (now - lastPulseMs >= PULSE_COOLDOWN_MS);

  if (relayActive || !cooldownElapsed) {
    Serial.println("Pulse ignored: relay busy or cooldown active.");
    return;
  }

  digitalWrite(RELAY_PIN, RELAY_ACTIVE);
  relayActive = true;
  relayStartMs = now;
  lastPulseMs = now;
  Serial.println("Relay pulse started.");
}

void updateRelayPulse() {
  if (relayActive && (millis() - relayStartMs >= PULSE_DURATION_MS)) {
    digitalWrite(RELAY_PIN, RELAY_INACTIVE);
    relayActive = false;
    Serial.println("Relay pulse released.");
  }
}

void handleWifiReconnect() {
  if (WiFi.status() == WL_CONNECTED) {
    return;
  }

  unsigned long now = millis();
  if (now - lastWifiAttemptMs >= WIFI_RECONNECT_INTERVAL_MS) {
    lastWifiAttemptMs = now;
    Serial.println("Wi-Fi disconnected. Reconnecting...");
    WiFi.reconnect();
  }
}

void processData(AsyncResult &aResult) {
  if (!aResult.isResult()) {
    return;
  }

  if (aResult.isError()) {
    Serial.printf(
      "Error [%s]: %s (code %d)\n",
      aResult.uid().c_str(),
      aResult.error().message().c_str(),
      aResult.error().code()
    );
    return;
  }

  if (!aResult.available()) {
    return;
  }

  RealtimeDatabaseResult &stream = aResult.to<RealtimeDatabaseResult>();
  if (!stream.isStream()) {
    return;
  }

  String event = stream.event();
  if (event != "put" && event != "patch") {
    return;
  }

  String action = stream.to<String>();
  action.trim();

  // Ignore any pending command from before boot so a power outage never turns the PC on.
  if (!initialSyncDone) {
    initialSyncDone = true;
    Serial.printf("Initial command state: %s\n", action.c_str());

    if (action == "power_pulse") {
      Serial.println("Stale power_pulse ignored on boot. Resetting to standby.");
      resetCommandToStandby();
    }
    return;
  }

  if (action == "power_pulse") {
    triggerRelayPulse();
    resetCommandToStandby();
  }
}

void setup() {
  // Set output level HIGH before enabling OUTPUT to prevent a boot glitch on active-LOW relays.
  digitalWrite(RELAY_PIN, RELAY_INACTIVE);
  pinMode(RELAY_PIN, OUTPUT);

  Serial.begin(115200);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Connecting to Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(300);
  }
  Serial.println();
  Serial.print("Connected. IP: ");
  Serial.println(WiFi.localIP());

  sslClient.setInsecure();
  streamSslClient.setInsecure();

  initializeApp(aClient, app, getAuth(userAuth), processData, "authTask");
  app.getApp<RealtimeDatabase>(database);
  database.url(FIREBASE_DATABASE_URL);

  streamClient.setSSEFilters("get,put,patch,keep-alive,cancel,auth_revoked");
}

void loop() {
  updateRelayPulse();
  handleWifiReconnect();
  app.loop();

  if (app.ready() && !streamStarted) {
    streamStarted = true;
    Serial.println("Firebase ready. Starting command stream...");
    database.get(streamClient, COMMAND_ACTION_PATH, processData, true, "streamTask");
  }
}
