/** What the terminal "types": this site's source, more or less. */
export const SOURCE_CODE = `"use client";

import { useEffect, useRef, useState } from "react";
import { Monitor, ShieldAlert, Terminal, RefreshCw } from "lucide-react";

// WARNING: 147 npm vulnerabilities found.
// STATUS: 146 critical, 1 moderate, proceeding anyway.
// npm audit fix --force was attempted. node_modules is ruined.
// ACCESS CODE: EXECUTING SOURCE EXTRACT...
// DECOMPILING RANDOM-WEB MAIN MAIN MAIN CORE...
// ACCESS CODE: HANDSHAKE ACCEPTED. SPOOFING SAFE MODE FLAGS...
// HYDRATION WARNING SUPPRESSED. PROBABLY FINE.
// INTRUSION DETECTED: AUTO-REBOOT BYPASSED
// If you can read this, the page source escaped the build pipeline.
const SYSTEM_FLAGS = { mobileReady: true, freeSimulation: "visible", taps: "armed" };
const MAINFRAME_STATUS = ["MEM_ALLOC: 0xFF00FF - OK", "SYS_CORE: ONLINE (PRIMARY)", "ENTROPY: STABLE_ISH"];

export function TerminalCore() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const kernel = useCoreKernel();
  const [isPlaying, setIsPlaying] = useState(true);
  const [typedChars, setTypedChars] = useState(0);
  const [accessGranted, setAccessGranted] = useState(false);
  const [entropy, setEntropy] = useState(0xDEADC0DE);

  // Initializing socket link override...
  // Setup canvas size once on mount and bind resize listener
  // Handle auto-scroll terminal console
  // Record keystroke timestamp for typing velocity speed multiplier
  // Screen taps should feel like keyboard input on desktop

  const initializeSecureBypass = async () => {
    const handshake = await kernel.sendBypassPacket({
      address: "127.0.0.1",
      payload: Math.random().toString(16),
      timestamp: Date.now()
    });

    if (handshake.status === "GRANTED") {
      kernel.grantSystemAccess();
      console.log("ALERT: SECURITY OVERRIDE COMPLETED");
    }
  };

  return (
    <div className="system-node bg-black/90 p-4 border border-green-500/30">
      <div className="status-grid text-green-500 text-xs">
        <span>{MAINFRAME_STATUS[0]}</span>
        <span>{MAINFRAME_STATUS[1]}</span>
        <span>ENTROPY: 0x{entropy.toString(16)}</span>
      </div>
      <button onClick={initializeSecureBypass} className="mt-4 px-2 py-1 bg-green-500/20 text-green-400">
        {isPlaying ? "Freeze Simulation" : "Resume Cascade"}
      </button>
    </div>
  );
}

// SOURCE RECOVERY COMPLETING...
// SUCCESS. MATRIX CASCADE ACTIVE.
// OVERRIDE COMPILER STATE = GRANTED.
// hidden_init(): TODOs=load_bearing; tests=null;
// final_build_status: working locally, good enough.
export default function MatrixRain() { return <TerminalCore />; }`;
