"use client";

import { useState } from "react";

import { createShell } from "../lib/shell";
import { BootScreen } from "./boot-screen";
import { PanicScreen } from "./panic-screen";
import { TerminalWindow } from "./terminal-window";

export function OloTerminal() {
  const [shell, setShell] = useState(createShell);

  const reboot = () => setShell({ ...createShell(), theme: shell.theme });

  if (shell.power === "booting") {
    return <BootScreen onDone={() => setShell({ ...shell, power: "on" })} />;
  }
  if (shell.power === "panic") return <PanicScreen onReboot={reboot} />;
  return <TerminalWindow shell={shell} onChange={setShell} onReboot={reboot} />;
}
