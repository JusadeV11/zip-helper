# Click — Autonomous Android Voice & Screen Agent

**Click** is a setup-first autonomous Android assistant. Once configured, you don't need to open the main app: trigger Click as your **Default Voice Assistant** (long-press power/home or swipe from corner), and a **slim floating pill** appears at the bottom of the screen to listen and execute multi-step tasks across any app using Android's `AccessibilityService` and the Gemini REST API.

## Architecture
- **Setup & Intro Only (`MainActivity.kt`):** Clean onboarding screen for entering your Gemini API key, reviewing and accepting the **Accessibility Disclosure & Allow Permission Dialog**, granting Microphone and Overlay permissions, and setting Click as the **Default Voice Assistant**.
- **Slim Floating Voice Pill (`VoiceOverlayService.kt`):** Appears over any app when voice-activated (listening, thinking, executing step, or auto-dismiss on completion).
- **Default Voice Assistant (`ClickVoiceInteractionService.kt` + `ClickVoiceInteractionSession.kt`):** Registers Click with Android's system assistant role (`android.intent.action.ASSIST` & `VoiceInteractionService`).
- **Accessibility Eyes & Hands (`ScreenAgentService.kt`):** Reads visible UI hierarchy and executes `open_app`, `web_search`, `open_settings`, `tap`, `type`, `scroll`, `back`, `home`, `wait`, and `done`.
- **Gemini Reasoning (`GeminiClient.kt`):** Calls `gemini-helium` (with fallback to `gemini-3.5-flash-lite`) using `responseMimeType: "application/json"`.
- **Encrypted Key Storage (`SecureKeyStore.kt`):** AES-256-GCM encrypted local storage.

## Color Palette (Green Excluded)
- **Warm Alabaster (`#ECE5DF`)** — Canvas ground
- **Stepped Alabaster (`#F5EFEA`)** — Opaque card surfaces
- **Warm Umber (`#896B4F`)** — Borders, labels, secondary actions
- **Deep Burgundy (`#702930`)** — Primary actions, branding, active pill highlight
- **Espresso Ink (`#2B1D16`)** — High-contrast primary text

## Automated Debug APK Build
Push to `main` on GitHub to trigger `.github/workflows/build-apk.yml` (JDK 17, Gradle 8.9, AGP 8.7.2).

## On-Device Speech Recognition (v6)
- Uses Android's built-in **On-Device Google SpeechRecognizer** (`SpeechRecognizer.createOnDeviceSpeechRecognizer`, Android 12+ / API 31+) for zero-network-latency wake word (`"Hey Click"`) and command capture.
- No cloud fallback is configured. If the device does not have Google's on-device speech pack downloaded, Click notifies you on the floating pill instead of routing audio to the cloud.
