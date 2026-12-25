import type { E2EConfig, StepExecutor } from 'e2e';
import { mobile } from '@e2e-dev/mobile';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';

// Each booted simulator takes gigabytes of memory. On a Mac with a sim-guard pool, use one
// of its shared simulators instead of booting another. Other Macs can name any simulator.
function testDevice(): string {
  const udid = process.env.WAYFARER_TEST_DEVICE?.trim();
  const pool = `${homedir()}/.config/sim-guard/pool`;
  const acquire = '~/.claude/skills/sim-guard/sim-guard.sh acquire';
  if (!udid) throw new Error(`Set WAYFARER_TEST_DEVICE to a simulator UDID. With sim-guard, get one from: ${acquire}`);
  const physical = /^[0-9A-F]{8}-[0-9A-F]{16}$/i.test(udid);
  if (!physical && existsSync(pool) && !readFileSync(pool, 'utf8').toUpperCase().includes(udid.toUpperCase())) {
    throw new Error(`WAYFARER_TEST_DEVICE=${udid} is not in ${pool}. Get a simulator from: ${acquire}`);
  }
  return udid;
}

// The native multiline field has an internal scroll bar that the mobile
// engine's fill hit-test treats as an overlay. Use e2e's recorded keyboard
// action after the test has explicitly focused that field. No model or API.
const referenceKeyboard: StepExecutor = {
  name: 'reference-keyboard', version: '1', cache: 'off',
  async runStep(ctx) {
    const text = ctx.step.params?.text;
    if (ctx.step.kind !== 'act' || ctx.step.instruction !== 'Type into the focused reference note' || typeof text !== 'string') {
      return { status: 'blocked', errorCode: 'AUTOMATION_UNSUPPORTED', summary: 'Only explicit reference-note keyboard input is supported.' };
    }
    // Tests open a fresh, empty note field. Do not clear a focused field:
    // the mobile engine deliberately requires a node for that operation.
    await ctx.actions.typeText(text);
    return { status: 'passed', summary: 'Typed into the focused field. The test checks its value separately.' };
  },
};

export default {
  targets: [{
    name: 'iphone',
    engine: mobile({ platform: 'ios', device: testDevice(), session: process.env.WAYFARER_TEST_SESSION ?? 'wayfarer-native', settle: false, transition: 750 }),
    app: {
      bundleId: 'com.prateek.wayfarer',
      appPath: process.env.WAYFARER_USE_INSTALLED === '1' ? undefined : process.env.WAYFARER_APP_PATH ?? './work/DerivedData/Build/Products/Debug-iphonesimulator/Wayfarer.app',
    },
  }],
  tests: 'tests/**/*.e2e.ts',
  agents: { default: { executor: referenceKeyboard } },
  workers: 1,
  retries: 0,
  timeout: 600_000,
  assertionTimeout: 120_000,
  actionTimeout: 90_000,
  output: 'work/e2e',
  video: 'off',
} satisfies E2EConfig;
