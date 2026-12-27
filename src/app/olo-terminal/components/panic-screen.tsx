import { X } from "lucide-react";
import { useEffect, useEffectEvent } from "react";

import styles from "../styles.module.css";

const REBOOT_DELAY_MS = 5000;

const PANIC_LOG = `
[    0.000000] Kernel panic - not syncing: Attempted to kill init! exitcode=0x00000007
[    0.000000] CPU: 0 PID: 1 Comm: init Not tainted 5.15.0-fake-generic #1
[    0.000000] Hardware name: Browser Simulation Container
[    0.000000] Call Trace:
[    0.000000]  [<ffffffff8107ef4c>] dump_stack+0x4d/0x63
[    0.000000]  [<ffffffff81057e9b>] panic+0xc8/0x1d7
[    0.000000]  [<ffffffff8105c316>] do_exit+0xa56/0xa60
[    0.000000]  [<ffffffff8105c3fc>] do_group_exit+0x3c/0xa0
[    0.000000]  [<ffffffff8105c474>] __wake_up_parent+0x0/0x30
[    0.000000]  [<ffffffff8100215b>] system_call_fastpath+0x16/0x1b
[    0.000000] ---[ end Kernel panic - not syncing: Attempted to kill init! exitcode=0x00000007 ]---

CRITICAL FAULT: SYSTEM FILES DELETED.
Initiating hardware reboot sequence in 5 seconds...
`.trim();

export function PanicScreen({ onReboot }: { onReboot: () => void }) {
  const reboot = useEffectEvent(onReboot);

  useEffect(() => {
    const timer = setTimeout(() => reboot(), REBOOT_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      role="alert"
      className={`${styles.panic} flex min-h-dvh items-center justify-center bg-black px-3 py-14 font-mono font-bold text-[#ff0033] select-none sm:px-6`}
    >
      <div className="min-h-[60dvh] w-full max-w-4xl rounded-lg border-2 border-current/60 p-4 shadow-[0_0_30px_rgba(255,0,51,0.4)] sm:p-8">
        <div className="mb-4 flex items-center gap-2 border-b border-current/40 pb-2 text-sm sm:text-base">
          <X aria-hidden="true" className="size-5 animate-pulse" />
          !!! SYSTEM KERNEL PANIC !!!
        </div>
        <div className="text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere sm:text-sm sm:leading-loose">
          {PANIC_LOG}
        </div>
      </div>
    </div>
  );
}
