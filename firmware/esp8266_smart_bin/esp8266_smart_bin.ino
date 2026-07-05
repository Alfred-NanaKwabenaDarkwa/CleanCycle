#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClient.h>

// --- Wi-Fi Credentials ---
const char* ssid = "CAMPUS_WIFI_SSID";
const char* password = "CAMPUS_WIFI_PASSWORD";

// --- CleanCycle Backend Configuration ---
// Point to the hosted backend server or local IP if running inside same campus subnet
const char* serverUrl = "http://192.168.1.100:8000/api/bins/telemetry"; 

// --- Pin Allocations for Dual Ultrasonic Sensors ---
// Organic Compartment Sensor
const int TRIG_PIN_ORG = D1;
const int ECHO_PIN_ORG = D2;

// Inorganic Compartment Sensor
const int TRIG_PIN_INORG = D5;
const int ECHO_PIN_INORG = D6;

// Measurement settings
const unsigned long MEASUREMENT_INTERVAL_MS = 10000; // Report every 10 seconds for real-time visualization

void setup() {
  Serial.begin(115250);
  delay(100);

  // Set up Ultrasonic pins
  pinMode(TRIG_PIN_ORG, OUTPUT);
  pinMode(ECHO_PIN_ORG, INPUT);
  pinMode(TRIG_PIN_INORG, OUTPUT);
  pinMode(ECHO_PIN_INORG, INPUT);

  // Establish Wi-Fi Connection
  Serial.println();
  Serial.print("Connecting to Wi-Fi SSID: ");
  Serial.println(ssid);
  
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("");
  Serial.println("Wi-Fi connected successfully!");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());
  Serial.print("Board MAC Address: ");
  Serial.println(WiFi.macAddress());
}

float measureDistance(int trigPin, int echoPin) {
  // Clear the trigger pin
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  
  // Set trigger pin HIGH for 10 microseconds
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  
  // Read echo travel time in microseconds
  long duration = pulseIn(echoPin, HIGH, 30000); // 30ms timeout (approx 5 meters max range)
  
  if (duration == 0) {
    // If pulseIn timed out, return a default out-of-range value (e.g. empty)
    return 100.0;
  }
  
  // Calculate speed of sound distance conversion: distance = duration * 0.034 / 2
  float distanceCm = duration * 0.0343 / 2.0;
  return distanceCm;
}

void loop() {
  // Check Wi-Fi state before initiating transmission
  if (WiFi.status() == WL_CONNECTED) {
    
    // 1. Fetch distances from sensors
    float distOrg = measureDistance(TRIG_PIN_ORG, ECHO_PIN_ORG);
    float distInorg = measureDistance(TRIG_PIN_INORG, ECHO_PIN_INORG);
    
    Serial.print("Sensor Readings -> Organic: ");
    Serial.print(distOrg);
    Serial.print(" cm | Inorganic: ");
    Serial.print(distInorg);
    Serial.println(" cm");

    // 2. Setup HTTP client and payload
    WiFiClient client;
    HTTPClient http;
    
    http.begin(client, serverUrl);
    http.addHeader("Content-Type", "application/json");

    // Retrieve unique hardware board MAC
    String boardMac = WiFi.macAddress();

    // Construct raw JSON payload
    String jsonPayload = "{\"mac_address\":\"" + boardMac + "\","
                         "\"organic_distance\":" + String(distOrg, 2) + ","
                         "\"inorganic_distance\":" + String(distInorg, 2) + "}";

    Serial.print("Transmitting Payload: ");
    Serial.println(jsonPayload);

    // 3. Dispatch POST request
    int httpResponseCode = http.POST(jsonPayload);

    if (httpResponseCode > 0) {
      String response = http.getString();
      Serial.print("Telemetry acknowledged. Server code: ");
      Serial.println(httpResponseCode);
      Serial.println("Response payload: " + response);
    } else {
      Serial.print("Transmission failed. Error string: ");
      Serial.println(http.errorToString(httpResponseCode).c_str());
    }

    http.end();
  } else {
    Serial.println("Wi-Fi disconnected! Retrying connection...");
    WiFi.begin(ssid, password);
  }

  // Await next scheduled measurement
  delay(MEASUREMENT_INTERVAL_MS);
}
