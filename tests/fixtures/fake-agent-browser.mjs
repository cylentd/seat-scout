// Stand-in for the agent-browser CLI. Like the real one on its first call, it
// starts a long-lived background process (the real CLI's daemon) that inherits
// this process's stdout and stderr, prints its answer, and exits. The daemon
// writes its pid to argv[2] so the test can stop it.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [pidFile, holdMs] = process.argv.slice(2);
const daemon = spawn(process.execPath, ['-e', `setTimeout(() => {}, ${Number(holdMs)})`], {
  detached: true,
  stdio: ['ignore', 'inherit', 'inherit'],
});
writeFileSync(pidFile, String(daemon.pid));
daemon.unref();
process.stdout.write('"ok"\n');
