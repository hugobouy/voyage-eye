import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';

// Starts the app with `npm start` and stops it with Ctrl-C, as in a terminal.

const isWindows = process.platform === 'win32';
/** Building the page takes a few seconds, more on a small machine. */
const START_SECONDS = 90;
const STOP_SECONDS = 30;

export interface RunningApp {
  url: string;
  /** Presses Ctrl-C, and rejects when the app still answers after that. */
  stop: () => Promise<void>;
}

/** What the app prints goes to `log`, which must not exist yet. */
export async function startApp(log: string): Promise<RunningApp> {
  const pid = isWindows ? startOnWindows(log) : start(log);
  const url = await addressIn(log).catch((error) => {
    kill(pid);
    throw error;
  });
  return {
    url,
    async stop() {
      if (isWindows) pressCtrlCOnWindows(pid);
      // To the whole group, as a terminal does.
      else process.kill(-pid, 'SIGINT');
      try {
        await untilSilent(url);
      } finally {
        // On Windows, cmd still asks "Terminate batch job (Y/N)?" after the app has stopped.
        kill(pid);
      }
    },
  };
}

function start(log: string): number {
  const output = openSync(log, 'wx');
  const app = spawn('npm', ['start'], { detached: true, stdio: ['ignore', output, output] });
  closeSync(output);
  return pidOf(app);
}

function pidOf({ pid }: ChildProcess): number {
  if (!pid) throw new Error('npm start could not be run');
  return pid;
}

/** In a console of its own: Ctrl-C goes to all programs of a console, which would include this one. */
function startOnWindows(log: string): number {
  const command = `/d /c npm start > ""${log}"" 2>&1`;
  return Number(
    powershell(`(Start-Process cmd.exe -ArgumentList "${command}" -WindowStyle Hidden -PassThru).Id`).trim(),
  );
}

function pressCtrlCOnWindows(pid: number) {
  powershell(`
    $native = Add-Type -PassThru -Namespace Native -Name Console -MemberDefinition '
      [DllImport("kernel32.dll")] public static extern bool FreeConsole();
      [DllImport("kernel32.dll")] public static extern bool AttachConsole(uint pid);
      [DllImport("kernel32.dll")] public static extern bool SetConsoleCtrlHandler(IntPtr handler, bool add);
      [DllImport("kernel32.dll")] public static extern bool GenerateConsoleCtrlEvent(uint type, uint group);'
    [void]$native::FreeConsole()
    if (-not $native::AttachConsole(${pid})) { exit 1 }
    # So that it does not stop this script too.
    [void]$native::SetConsoleCtrlHandler([IntPtr]::Zero, $true)
    if (-not $native::GenerateConsoleCtrlEvent(0, 0)) { exit 2 }
    Start-Sleep -Seconds 1`);
}

function powershell(script: string): string {
  const { status, stdout, stderr } = spawnSync('powershell.exe', ['-NoProfile', '-Command', script], {
    encoding: 'utf8',
  });
  if (status !== 0) throw new Error(`PowerShell stopped with ${status}: ${stderr}`);
  return stdout;
}

/** What is left of it, if anything. */
function kill(pid: number) {
  if (isWindows) spawnSync('taskkill', ['/pid', String(pid), '/t', '/f']);
  else {
    try {
      process.kill(-pid, 'SIGKILL');
    } catch (error) {
      // Nothing is left. macOS says EPERM when the programs have ended a moment ago.
      if (!['ESRCH', 'EPERM'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    }
  }
}

async function addressIn(log: string): Promise<string> {
  for (let second = 0; second < START_SECONDS; second++) {
    const url = /Open (http:\S+) in your browser/.exec(await readFile(log, 'utf8').catch(() => ''))?.[1];
    if (url) return url;
    await wait(1000);
  }
  throw new Error(`npm start gave no address:\n${await readFile(log, 'utf8').catch(() => '(no output)')}`);
}

async function untilSilent(url: string) {
  for (let second = 0; second < STOP_SECONDS; second++) {
    const answers = await fetch(url).then(
      () => true,
      () => false,
    );
    if (!answers) return;
    await wait(1000);
  }
  throw new Error(`The app still answers ${STOP_SECONDS} seconds after Ctrl-C`);
}
