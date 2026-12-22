'use strict';

// Windows signing with Microsoft Artifact Signing (owner, 2026-12-16; TODOS.md
// "Sign the Windows installer"). Off until the repository variable
// WIN_SIGN_ACCOUNT is set, and then strict: a signed install only takes updates
// from the same publisher (electron-updater checks it), so a release must never
// fall back to unsigned once signing is on.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const yml = fs.readFileSync(path.join(root, '.github/workflows/release.yml'), 'utf8');

/** The `run: |` block of a named step, dedented. */
function stepRun(name) {
  const lines = yml.split('\n');
  const at = lines.findIndex((l) => l.trim() === `- name: ${name}`);
  assert.ok(at >= 0, `step ${name}`);
  const runAt = lines.findIndex((l, i) => i > at && l.trim() === 'run: |');
  const indent = lines[runAt + 1].match(/^ */)[0].length;
  const body = [];
  for (const l of lines.slice(runAt + 1)) {
    if (l.trim() && l.match(/^ */)[0].length < indent) break;
    body.push(l.slice(indent));
  }
  return body.join('\n').trim() + '\n';
}

/** The step's whole text, from its name to the next step. */
function stepText(name) {
  const from = yml.indexOf(`- name: ${name}`);
  const next = yml.indexOf('\n      - name: ', from + 1);
  return yml.slice(from, next < 0 ? undefined : next);
}

const FULL = {
  WIN_SIGN_ENDPOINT: 'https://eus.codesigning.azure.net/',
  WIN_SIGN_ACCOUNT: 'office-signing',
  WIN_SIGN_PROFILE: 'public-trust',
  WIN_SIGN_PUBLISHER: 'Jane Doe',
  AZURE_TENANT_ID: 't', AZURE_CLIENT_ID: 'c', AZURE_SUBSCRIPTION_ID: 's'
};

function runSetup(env) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'winsign-'));
  const r = spawnSync('bash', ['-eo', 'pipefail', '-c', stepRun('Set up Windows signing')], {
    env: { PATH: process.env.PATH, RUNNER_TEMP: tmp, ...env }, encoding: 'utf8'
  });
  const file = path.join(tmp, 'win-sign.args');
  const args = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean) : null;
  fs.rmSync(tmp, { recursive: true, force: true });
  return { status: r.status, out: r.stdout + r.stderr, args };
}

const posixOnly = { skip: process.platform === 'win32' ? 'runs the workflow step in bash' : false };

test('without WIN_SIGN_ACCOUNT the installer is built unsigned and the leg does not fail', posixOnly, () => {
  // Value: protects=a release before the owner's account exists; fails_when=unset signing stops the Windows leg or passes signing options; why_new=Windows signing wiring; seam=the step's own bash; no_claim=Artifact Signing itself
  const { WIN_SIGN_ACCOUNT, ...rest } = FULL;
  const r = runSetup({ ...rest, AZURE_SUBSCRIPTION_ID: '' });
  assert.equal(r.status, 0, r.out);
  assert.equal(r.args, null);
  assert.match(r.out, /built unsigned/);
});

test('with WIN_SIGN_ACCOUNT set, any missing value fails the Windows leg and names it', posixOnly, () => {
  // Value: protects=signed installs never get an unsigned update they would refuse; fails_when=a half set up account builds unsigned; why_new=electron-updater checks the publisher of a signed install; seam=the step's own bash; no_claim=the Mac leg (continue-on-error is pinned in release-mac-only)
  const r = runSetup({ ...FULL, WIN_SIGN_PROFILE: '', AZURE_SUBSCRIPTION_ID: '' });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /missing: WIN_SIGN_PROFILE AZURE_SUBSCRIPTION_ID/);
  assert.equal(r.args, null);
});

test('with everything set, the signing options reach electron-builder intact', posixOnly, () => {
  // Value: protects=the account, profile and a publisher name with a space get to the signer; fails_when=an option is lost or split; why_new=Windows signing wiring; seam=the step's bash plus electron-builder's own CLI parser; no_claim=Invoke-TrustedSigning
  const r = runSetup(FULL);
  assert.equal(r.status, 0, r.out);
  assert.equal(r.args.length, 4);
  const yargs = require('yargs');
  const builder = require('electron-builder/out/builder');
  const parsed = builder.normalizeOptions(builder.configureBuildCommand(yargs(['--win', '--publish', 'never', ...r.args])).parse());
  assert.deepEqual(parsed.config, { win: { azureSignOptions: {
    publisherName: 'Jane Doe', endpoint: 'https://eus.codesigning.azure.net/',
    codeSigningAccountName: 'office-signing', certificateProfileName: 'public-trust'
  } } });
});

test('the package step passes the options to electron-builder', () => {
  // Value: protects=the signer gets its options; fails_when=the args file is not read or the options are not passed; why_new=Windows signing wiring; seam=source pins; no_claim=none beyond protects
  const pack = stepText('Package installers');
  assert.match(pack, /while IFS= read -r a; do SIGN\+=\("\$a"\); done < "\$RUNNER_TEMP\/win-sign\.args"/);
  assert.match(pack, /npx electron-builder \$\{\{ matrix\.args \}\} --publish never "\$\{SIGN\[@\]\}"/);
  assert.match(stepText('Set up Windows signing'), /if: matrix\.os == 'windows-2022'/);
  assert.ok(!/azureSignOptions/.test(fs.readFileSync(path.join(root, 'electron-builder.yml'), 'utf8')), 'signing is turned on only by the workflow');
});

test('Windows signing signs in to Azure with GitHub\'s identity, never a stored password', () => {
  // Value: protects=no Azure password to leak or expire and break updates of signed installs; fails_when=a client secret comes back, the job loses id-token or its environment, or sign in runs with signing off or after packaging; why_new=owner 2026-12-16 chose no password; seam=source pins; no_claim=Azure's federated trust itself (set up in the portal)
  assert.ok(!/AZURE_CLIENT_SECRET|secrets\.AZURE/.test(yml), 'no Azure secret anywhere');
  assert.match(yml, /\n    environment: release\n    permissions:\n      contents: write\n      id-token: write\n/);
  const login = stepText('Sign in to Azure for Windows signing');
  assert.match(login, /if: matrix\.os == 'windows-2022' && vars\.WIN_SIGN_ACCOUNT != '' && startsWith\(github\.ref, 'refs\/tags\/v'\)\n/, 'only a release tag signs in');
  assert.match(yml, /WIN_SIGN_ACCOUNT: \$\{\{ startsWith\(github\.ref, 'refs\/tags\/v'\) && vars\.WIN_SIGN_ACCOUNT \|\| '' \}\}/, 'a manual run builds unsigned');
  assert.match(login, /uses: azure\/login@v2/);
  for (const k of ['client-id: ${{ vars.AZURE_CLIENT_ID }}', 'tenant-id: ${{ vars.AZURE_TENANT_ID }}', 'subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}']) assert.ok(login.includes(k), k);
  const warm = stepText('Check the Windows signing sign in');
  assert.match(warm, /az account get-access-token --resource https:\/\/codesigning\.azure\.net/);
  const order = ['Set up Windows signing', 'Sign in to Azure for Windows signing', 'Check the Windows signing sign in', 'Package installers'].map((n) => yml.indexOf(`- name: ${n}`));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test('with signing on, an installer not signed by the publisher fails before upload', () => {
  // Value: protects=a silently unsigned or wrongly signed installer never ships; fails_when=the check is dropped, runs with signing off, or skips the publisher; why_new=Windows signing wiring; seam=source pins (PowerShell, Windows only); no_claim=Windows' download filter reputation
  const check = stepText('Check the Windows signature');
  assert.match(check, /if: matrix\.os == 'windows-2022' && vars\.WIN_SIGN_ACCOUNT != '' && startsWith\(github\.ref, 'refs\/tags\/v'\)\n/);
  assert.match(check, /Get-AuthenticodeSignature/);
  assert.match(check, /\$sig\.Status -ne 'Valid' -or \$who -ne \$env:WIN_SIGN_PUBLISHER/);
  // An empty dist must fail too, or the check passes having looked at nothing.
  assert.match(check, /if \(\$files\.Count -eq 0\) \{[^}]*exit 1 \}/);
  assert.ok(yml.indexOf('- name: Check the Windows signature') < yml.indexOf('- name: Upload build artifacts'));
});
