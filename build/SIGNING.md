# macOS code signing & notarization (maintainer runbook)

Signing binds the app's TCC grants (Documents/Desktop/Downloads access) to a
**stable code signature**, so users are prompted for folder access **once**
instead of on every agent action. Notarization clears Gatekeeper so the app
opens without the "unidentified developer" warning.

Local and dry builds need none of this: with no credentials present,
`npm run dist:mac` and a manual (`workflow_dispatch`) run of the release
workflow produce a working build sealed ad hoc (`build/notarize.cjs`). A tagged
release is different: since v0.2.6 every release is signed and notarized, and
RELEASE.md tells Mac owners to click Open, so a tag pushed without the
Developer ID certificate fails (`REQUIRE_DEVELOPER_ID`) instead of shipping ad hoc.

## One-time Apple setup

1. Enrol in the Apple Developer Program ($99/yr) and note your **Team ID**
   (Apple Developer → Membership).
2. Create a **Developer ID Application** certificate (Apple Developer →
   Certificates → +), download it, and double-click to import into your login
   keychain.
3. Create an **app-specific password** for notarization at
   <https://appleid.apple.com> → Sign-In and Security → App-Specific Passwords.

## Local signed build

```sh
# Export the cert from Keychain Access → My Certificates → "Developer ID
# Application: …" → right-click → Export → .p12 (set an export password).
export CSC_LINK="$(base64 -i DeveloperIDApplication.p12)"   # or a file path
export CSC_KEY_PASSWORD="<the .p12 export password>"
export APPLE_ID="you@example.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="XXXXXXXXXX"
npm run dist:mac
```

Keep these out of git — `.env.signing`, `*.p12`, and `*.p8` are gitignored.
Source them from a local `.env.signing` if you like.

## CI (tagged release) setup

`.github/workflows/release.yml` reads the secrets below and passes them to
electron-builder on the macOS runner. Add them under **Settings → Secrets and
variables → Actions** (required for a tagged release):

| GitHub secret                  | Value                                              |
| ------------------------------ | -------------------------------------------------- |
| `APPLE_CERTIFICATE_P12`        | `base64 -i DeveloperIDApplication.p12` (one line)  |
| `APPLE_CERTIFICATE_PASSWORD`   | the .p12 export password                           |
| `APPLE_ID`                     | your Apple ID email                                |
| `APPLE_APP_SPECIFIC_PASSWORD`  | the app-specific password from above               |
| `APPLE_TEAM_ID`                | your 10-char Team ID                               |

Then push a `v*` tag as usual; the produced `.dmg` will be signed, notarized,
and stapled.

## Verify a build is properly signed

```sh
codesign --verify --deep --strict --verbose=2 "dist/mac-universal/Don't Be Michael.app"
spctl --assess --type execute --verbose "dist/mac-universal/Don't Be Michael.app"   # → "accepted, source=Notarized Developer ID"
xcrun stapler validate "dist/mac-universal/Don't Be Michael.app"
```

See `electron-builder.yml` (the `mac:` block) and `build/notarize.cjs` for how
these credentials are consumed.

# Windows code signing (maintainer runbook)

Windows installers are signed with Microsoft Artifact Signing (formerly Trusted
Signing), chosen by the owner on 2026-12-16. Until the repository variable
`WIN_SIGN_ACCOUNT` is set, `release.yml` builds the Windows installer unsigned and
Windows shows "Windows protected your PC" (README: More info, Run anyway).

## One-time Azure setup (owner)

1. Create an Azure account whose billing account type is **Individual**. The legal
   name and sold-to address on it must match your government ID: they go into the
   certificate, so check them before step 4.
2. In the subscription, Settings, **Resource providers**: register
   `Microsoft.CodeSigning`.
3. Create an **Artifact Signing account** (Basic plan, billed monthly from
   creation). Note its name and its region endpoint, for example
   `https://eus.codesigning.azure.net` for East US.
4. On that account, Access control (IAM): give yourself the **Artifact Signing
   Identity Verifier** role (without it New identity stays greyed out). Then start
   an **identity validation** for an Individual Developer and wait for it to
   complete (US or Canada only for individuals).
5. Create a **certificate profile** of type Public Trust on that validation. Note
   its name and the subject name it shows (your name as Windows will show it).
6. Create an **app registration** in Microsoft Entra ID (no client secret). Under
   Certificates & secrets, Federated credentials, add one for GitHub Actions:
   organization `agentvivekkumar`, repository `dontbemichael`, entity type
   Environment, environment `release`. Give the app registration the **Artifact
   Signing Certificate Profile Signer** role on the account.

## CI setup

Repository **variables** (Settings, Secrets and variables, Actions, Variables):

| Variable | Value |
|---|---|
| `WIN_SIGN_ENDPOINT` | the account's region endpoint |
| `WIN_SIGN_ACCOUNT` | the Artifact Signing account name (setting it turns signing on) |
| `WIN_SIGN_PROFILE` | the certificate profile name |
| `WIN_SIGN_PUBLISHER` | the certificate's subject name, exactly |

| `AZURE_TENANT_ID` | the directory (tenant) ID of the app registration |
| `AZURE_CLIENT_ID` | the app registration's application (client) ID |
| `AZURE_SUBSCRIPTION_ID` | the subscription that holds the signing account |

No secrets: the build signs in with GitHub's own identity token, which Azure
trusts for the `release` environment only. There is no password to renew.

Only a `v*` release tag signs; a manual run builds unsigned. Limit the `release`
environment to those tags too (Settings, Environments, `release`, Deployment
branches and tags: selected, tag rule `v*`), so no branch can get a token Azure
accepts.

Set `WIN_SIGN_ACCOUNT` last. Once it is set, a missing value fails the Windows leg
(the Mac release still goes out), and a built `.exe` not signed by
`WIN_SIGN_PUBLISHER` fails it too. Never turn signing off again after a signed
release: a signed install only accepts updates signed by the same publisher, so an
unsigned release would leave those installs unable to update.

## Verify a Windows build

On Windows, right-click the installer, Properties, Digital Signatures: the signer
is `WIN_SIGN_PUBLISHER`. In PowerShell:
`Get-AuthenticodeSignature .\Dont-Be-Michael-<version>-win-x64-setup.exe`
shows Status Valid. A new signature can still get a SmartScreen warning until
Windows has seen enough installs.
