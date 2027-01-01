import { useEffect, useRef, useState } from 'react';
import { Check, Mic, Shield, Smartphone, Square, Layers } from 'lucide-react';

interface ActionSpec {
  name: string;
  parameters: string;
  summary: string;
}

const AGENT_ACTIONS: ActionSpec[] = [
  {
    name: 'open_app',
    parameters: 'appName | targetText',
    summary: 'Finds an installed launcher activity matching the spoken app name and opens it.',
  },
  {
    name: 'web_search',
    parameters: 'query | inputText',
    summary: 'Launches the default browser with an encoded Google search query.',
  },
  {
    name: 'open_settings',
    parameters: 'targetText',
    summary: 'Jumps directly to Wi-Fi, Bluetooth, Display, Sound, or main Android Settings.',
  },
  {
    name: 'tap',
    parameters: 'targetText | x, y',
    summary: 'Clicks matching accessibility nodes or dispatches a 50 ms tap gesture.',
  },
  {
    name: 'type',
    parameters: 'inputText, x?, y?',
    summary: 'Optionally taps coordinates, then sets text on the focused or first editable field.',
  },
  {
    name: 'scroll',
    parameters: 'direction (up | down)',
    summary: 'Performs a 180 ms vertical swipe gesture across the active window.',
  },
  {
    name: 'back',
    parameters: 'none',
    summary: 'Triggers Android GLOBAL_ACTION_BACK immediately.',
  },
  {
    name: 'home',
    parameters: 'none',
    summary: 'Triggers Android GLOBAL_ACTION_HOME immediately.',
  },
  {
    name: 'wait',
    parameters: 'none',
    summary: 'Yields a reasoning cycle with zero artificial delay in v6.',
  },
  {
    name: 'done',
    parameters: 'reason',
    summary: 'Speaks the completion summary, hides the pill, and resumes wake listening.',
  },
];

const V6_FILES = [
  {
    path: 'app/src/main/java/com/click/agent/ScreenAgentService.kt',
    role: 'On-device SpeechRecognizer wake word ("Hey Click"), zero-delay action loop, 50 ms tap & 180 ms scroll gestures',
    updatedInV6: true,
  },
  {
    path: 'README.md',
    role: 'Architecture overview, Warm Alabaster palette specification, and v6 on-device speech notes',
    updatedInV6: true,
  },
  {
    path: 'app/src/main/java/com/click/agent/GeminiClient.kt',
    role: 'REST client targeting gemini-helium with gemini-3.5-flash-lite JSON fallback',
    updatedInV6: false,
  },
  {
    path: 'app/src/main/java/com/click/agent/MainActivity.kt',
    role: 'Setup-first onboarding screen for permissions and accessibility disclosure dialog',
    updatedInV6: false,
  },
  {
    path: 'app/src/main/java/com/click/agent/SecureKeyStore.kt',
    role: 'AES-256-GCM encrypted on-device storage via AndroidX Security Crypto',
    updatedInV6: false,
  },
  {
    path: 'app/src/main/java/com/click/agent/AgentModels.kt',
    role: 'UiNodeSnapshot and AgentAction data classes',
    updatedInV6: false,
  },
  {
    path: 'app/src/main/res/layout/overlay_voice_pill.xml',
    role: 'Slim floating bottom voice pill layout with live status text and Stop control',
    updatedInV6: false,
  },
  {
    path: '.github/workflows/build-apk.yml',
    role: 'GitHub Actions workflow building the debug APK on JDK 17, Gradle 8.9, and AGP 8.7.2',
    updatedInV6: false,
  },
];

interface SimulatedCommand {
  phrase: string;
  steps: { status: string; action: string }[];
}

const SAMPLE_COMMANDS: SimulatedCommand[] = [
  {
    phrase: 'Hey Click, open Wi-Fi settings',
    steps: [
      { status: 'Listening...', action: 'wake' },
      { status: 'Thinking...', action: 'analyze' },
      { status: 'Opening Wi-Fi settings', action: 'open_settings' },
      { status: 'Done', action: 'done' },
    ],
  },
  {
    phrase: 'Hey Click, search espresso ratio',
    steps: [
      { status: 'Listening...', action: 'wake' },
      { status: 'Thinking...', action: 'analyze' },
      { status: 'Searching Google for espresso ratio', action: 'web_search' },
      { status: 'Done', action: 'done' },
    ],
  },
  {
    phrase: 'Hey Click, scroll down and tap Save',
    steps: [
      { status: 'Listening...', action: 'wake' },
      { status: 'Thinking...', action: 'analyze' },
      { status: 'Scrolling down', action: 'scroll' },
      { status: 'Tapping Save', action: 'tap' },
      { status: 'Done', action: 'done' },
    ],
  },
];

export default function App() {
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);
  const [defaultAssistant, setDefaultAssistant] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [disclosureOpen, setDisclosureOpen] = useState(false);

  const [pillVisible, setPillVisible] = useState(false);
  const [pillStatus, setPillStatus] = useState('Listening...');
  const [activeCommandIndex, setActiveCommandIndex] = useState(0);
  const [runLog, setRunLog] = useState<string[]>([]);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const stopPill = () => {
    clearTimers();
    setPillVisible(false);
    setPillStatus('Listening...');
  };

  const launchVoicePill = (cmdIndex = activeCommandIndex) => {
    clearTimers();
    setActiveCommandIndex(cmdIndex);
    const command = SAMPLE_COMMANDS[cmdIndex];
    setPillVisible(true);
    setPillStatus(command.steps[0].status);
    setRunLog([`Wake phrase heard: "${command.phrase}"`]);

    command.steps.forEach((step, idx) => {
      const id = window.setTimeout(() => {
        setPillStatus(step.status);
        setRunLog((prev) => [...prev, `${step.action}: ${step.status}`]);
        if (step.action === 'done') {
          const hideId = window.setTimeout(() => {
            setPillVisible(false);
          }, 900);
          timersRef.current.push(hideId);
        }
      }, idx * 750);
      timersRef.current.push(id);
    });
  };

  const readyCount = [accessibilityEnabled, defaultAssistant, micGranted, overlayGranted].filter(
    Boolean
  ).length;

  return (
    <div className="min-h-screen bg-[#ECE5DF] text-[#2B1D16]">
      {/* Top Bar Contract: Brand — Nav Links — 1 Primary Action */}
      <header className="sticky top-0 z-30 border-b border-[#D6C9BD] bg-[#ECE5DF]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#setup"
            className="shrink-0 whitespace-nowrap text-xl font-bold tracking-tight text-[#702930]"
          >
            Click
          </a>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-[#6A5340] md:flex">
            <a
              href="#setup"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#2B1D16]"
            >
              Setup
            </a>
            <a
              href="#pill"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#2B1D16]"
            >
              Voice Pill
            </a>
            <a
              href="#actions"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#2B1D16]"
            >
              Actions
            </a>
            <a
              href="#source"
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#2B1D16]"
            >
              Source Files
            </a>
          </nav>

          <button
            type="button"
            onClick={() => launchVoicePill(activeCommandIndex)}
            className="shrink-0 whitespace-nowrap rounded-lg bg-[#702930] px-4 py-2 text-sm font-semibold text-[#FAF6F2] transition-colors hover:bg-[#5C2026] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#702930]"
          >
            Launch Pill
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 md:py-16">
        {/* Hero Split */}
        <section id="setup" className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-sm text-[#896B4F]">
              Android voice &amp; screen agent · On-device speech v6 · 35 files synced
            </p>
            <h1 className="mt-3 max-w-2xl text-balance text-4xl font-bold leading-tight tracking-tight text-[#2B1D16] md:text-5xl">
              Autonomous Android control from a single floating pill
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#6A5340]">
              Set up Click once on Android. Say &ldquo;Hey Click&rdquo; or trigger the system
              assistant shortcut to run multi-step tasks across apps, settings, and web searches
              using on-device Google SpeechRecognizer with zero artificial delays.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => launchVoicePill(activeCommandIndex)}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#702930] px-6 py-2.5 text-sm font-semibold text-[#FAF6F2] transition-colors hover:bg-[#5C2026] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#702930]"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                Preview Voice Pill
              </button>
              <a
                href="#source"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg border border-[#896B4F] px-6 py-2.5 text-sm font-semibold text-[#896B4F] transition-colors hover:bg-[#F5EFEA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#896B4F]"
              >
                Review v6 Files
              </a>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-[#D6C9BD] pt-6">
              <div>
                <div className="font-mono text-2xl font-bold tabular-nums text-[#2B1D16]">31+</div>
                <div className="mt-1 text-xs text-[#6A5340]">Android API for on-device speech</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold tabular-nums text-[#2B1D16]">0 ms</div>
                <div className="mt-1 text-xs text-[#6A5340]">Artificial delay per action step</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold tabular-nums text-[#2B1D16]">
                  50 ms
                </div>
                <div className="mt-1 text-xs text-[#6A5340]">Tap gesture stroke duration</div>
              </div>
            </div>
          </div>

          {/* Interactive Setup Mirror (activity_main.xml) */}
          <div className="flex flex-col rounded-2xl border border-[#D6C9BD] bg-[#F5EFEA] p-6 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-4 border-b border-[#D6C9BD] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#702930]">Click Setup Preview</h2>
                <p className="mt-0.5 text-xs text-[#6A5340]">
                  Interactive mirror of <span className="font-mono">activity_main.xml</span>
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#896B4F]">
                {readyCount}/4 enabled
              </span>
            </div>

            <div className="mt-5 flex flex-1 flex-col divide-y divide-[#D6C9BD]">
              <div className="pb-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#2B1D16]">
                    01. Encrypted Key Storage
                  </span>
                  <span className="text-xs text-[#896B4F]">AES-256-GCM</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6A5340]">
                  Configured inside the native Android app via{' '}
                  <span className="font-mono">SecureKeyStore.kt</span> (not prompted in this web
                  preview).
                </p>
              </div>

              <div className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#2B1D16]">
                    02. Accessibility Service
                  </span>
                  <span className="text-xs font-semibold text-[#702930]">
                    {accessibilityEnabled ? 'On' : 'Off'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6A5340]">
                  Reads visible UI nodes and performs taps, scrolls, and typing.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    accessibilityEnabled ? setAccessibilityEnabled(false) : setDisclosureOpen(true)
                  }
                  className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#702930] px-4 py-2 text-xs font-semibold text-[#FAF6F2] transition-colors hover:bg-[#5C2026]"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  {accessibilityEnabled ? 'Revoke Accessibility Access' : 'Allow Accessibility Access'}
                </button>
              </div>

              <div className="py-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#2B1D16]">
                    03. Default Voice Assistant
                  </span>
                  <span className="text-xs text-[#896B4F]">
                    {defaultAssistant ? 'Selected' : 'Optional'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDefaultAssistant((prev) => !prev)}
                  className="mt-3 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#896B4F] px-4 py-2 text-xs font-semibold text-[#896B4F] transition-colors hover:bg-[#ECE5DF]"
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  {defaultAssistant ? 'Default Assistant Enabled' : 'Set as Default Voice Assistant'}
                </button>
              </div>

              <div className="pt-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-[#2B1D16]">
                    04. Voice &amp; Pill Overlay
                  </span>
                  <span className="text-xs text-[#896B4F]">
                    {micGranted && overlayGranted ? 'Ready' : 'Pending'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMicGranted((prev) => !prev)}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      micGranted
                        ? 'border-[#702930] bg-[#F1E1E3] text-[#702930]'
                        : 'border-[#896B4F] text-[#896B4F] hover:bg-[#ECE5DF]'
                    }`}
                  >
                    {micGranted && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {micGranted ? 'Mic Allowed' : 'Allow Mic'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverlayGranted((prev) => !prev)}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      overlayGranted
                        ? 'border-[#702930] bg-[#F1E1E3] text-[#702930]'
                        : 'border-[#896B4F] text-[#896B4F] hover:bg-[#ECE5DF]'
                    }`}
                  >
                    {overlayGranted && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    {overlayGranted ? 'Pill Allowed' : 'Allow Pill'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Voice Pill Flow */}
        <section id="pill" className="mt-20 border-t border-[#D6C9BD] pt-14">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#2B1D16]">
                On-Device Voice Pill Simulation
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6A5340]">
                Choose a spoken command to step through the v6 wake-word capture and floating pill
                lifecycle defined in <span className="font-mono">ScreenAgentService.kt</span>.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-3 lg:col-span-5">
              {SAMPLE_COMMANDS.map((cmd, idx) => (
                <button
                  key={cmd.phrase}
                  type="button"
                  onClick={() => launchVoicePill(idx)}
                  className={`flex min-h-[52px] items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                    activeCommandIndex === idx
                      ? 'border-[#702930] bg-[#F5EFEA] font-semibold text-[#2B1D16]'
                      : 'border-[#D6C9BD] bg-transparent text-[#6A5340] hover:bg-[#F5EFEA]'
                  }`}
                >
                  <span className="truncate">&ldquo;{cmd.phrase}&rdquo;</span>
                  <span className="shrink-0 whitespace-nowrap text-xs text-[#702930]">Run</span>
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[#D6C9BD] bg-[#F5EFEA] p-6 lg:col-span-7">
              <div className="flex items-center justify-between gap-4 border-b border-[#D6C9BD] pb-3">
                <span className="text-sm font-semibold text-[#2B1D16]">Execution Trace</span>
                {pillVisible && (
                  <button
                    type="button"
                    onClick={stopPill}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#702930] px-3 py-1.5 text-xs font-semibold text-[#FAF6F2]"
                  >
                    <Square className="h-3 w-3" aria-hidden="true" />
                    Stop
                  </button>
                )}
              </div>

              {runLog.length === 0 ? (
                <p className="py-8 text-sm text-[#6A5340]">
                  Select a spoken phrase on the left or click Launch Pill to preview how Click
                  updates the floating overlay.
                </p>
              ) : (
                <ol className="mt-4 space-y-2.5 font-mono text-xs text-[#2B1D16]">
                  {runLog.map((entry, idx) => (
                    <li key={`${entry}-${idx}`} className="flex items-baseline gap-3">
                      <span className="tabular-nums text-[#896B4F]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{entry}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </section>

        {/* Action Table */}
        <section id="actions" className="mt-20 border-t border-[#D6C9BD] pt-14">
          <h2 className="text-2xl font-bold tracking-tight text-[#2B1D16]">
            Supported Accessibility Actions
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#6A5340]">
            Structured JSON commands returned by <span className="font-mono">GeminiClient.kt</span>{' '}
            and executed by <span className="font-mono">ScreenAgentService.kt</span>.
          </p>

          <div className="mt-6 overflow-x-auto border-y border-[#D6C9BD]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#D6C9BD] text-xs font-semibold text-[#896B4F]">
                  <th className="py-3 pr-6">Action</th>
                  <th className="py-3 pr-6">Parameters</th>
                  <th className="py-3">Behavior</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6C9BD]">
                {AGENT_ACTIONS.map((item) => (
                  <tr key={item.name}>
                    <td className="py-3.5 pr-6 font-mono text-xs font-medium text-[#702930]">
                      {item.name}
                    </td>
                    <td className="py-3.5 pr-6 font-mono text-xs text-[#6A5340]">
                      {item.parameters}
                    </td>
                    <td className="py-3.5 text-sm text-[#2B1D16]">{item.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Source Files (v6 intact) */}
        <section id="source" className="mt-20 border-t border-[#D6C9BD] pt-14">
          <div className="flex items-start gap-3">
            <Layers className="mt-1 h-5 w-5 shrink-0 text-[#702930]" aria-hidden="true" />
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#2B1D16]">
                Android Repository Files (v6 Intact)
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-[#6A5340]">
                All 35 files extracted from{' '}
                <span className="font-mono">Click-Voice-Agent-v6-OnDeviceSpeech.zip</span> remain
                unchanged in this workspace alongside this web preview.
              </p>
            </div>
          </div>

          <div className="mt-6 divide-y divide-[#D6C9BD] border-y border-[#D6C9BD]">
            {V6_FILES.map((file) => (
              <div
                key={file.path}
                className="flex flex-col gap-1 py-3.5 md:flex-row md:items-baseline md:justify-between md:gap-8"
              >
                <span className="font-mono text-xs font-medium text-[#2B1D16]">{file.path}</span>
                <span className="text-xs text-[#6A5340]">
                  {file.updatedInV6 ? 'Updated in v6 · ' : ''}
                  {file.role}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-12 border-t border-[#D6C9BD] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs text-[#6A5340]">
          <span>Click Voice Agent · Android Companion Preview</span>
          <span>Build APK via GitHub Actions on push to main</span>
        </div>
      </footer>

      {/* Floating Voice Pill Overlay (overlay_voice_pill.xml mirror) */}
      {pillVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-5 left-4 z-40 mx-auto max-w-md px-2"
        >
          <div className="flex h-[52px] items-center gap-3 rounded-full border border-[#D6C9BD] bg-[#F5EFEA] px-4 shadow-lg">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#702930]" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#2B1D16]">
              {pillStatus}
            </span>
            <button
              type="button"
              onClick={stopPill}
              className="inline-flex h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#702930] px-3.5 text-xs font-bold text-[#FAF6F2] transition-colors hover:bg-[#5C2026]"
            >
              Stop
            </button>
          </div>
        </div>
      )}

      {/* Accessibility Disclosure Dialog */}
      {disclosureOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="accessibility-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B1D16]/45 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#D6C9BD] bg-[#F5EFEA] p-6 shadow-xl">
            <h3 id="accessibility-dialog-title" className="text-lg font-bold text-[#2B1D16]">
              Accessibility Disclosure
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[#6A5340]">
              Allows Click to view visible screen content and perform taps, scrolls, and typing to
              complete your spoken commands. On Android 12+, speech capture runs on-device via
              Google SpeechRecognizer without cloud audio fallback.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDisclosureOpen(false)}
                className="min-h-[40px] rounded-lg border border-[#896B4F] px-4 py-2 text-sm font-semibold text-[#896B4F] transition-colors hover:bg-[#ECE5DF]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setAccessibilityEnabled(true);
                  setDisclosureOpen(false);
                }}
                className="min-h-[40px] rounded-lg bg-[#702930] px-4 py-2 text-sm font-semibold text-[#FAF6F2] transition-colors hover:bg-[#5C2026]"
              >
                Allow Permission
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
