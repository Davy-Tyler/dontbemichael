# Don't Be Michael v0.7.0

**An AI office for your small business.** Pick your kind of business, pick your team, and Michael, your office manager, runs the floor while you run the business.

## What's new in 0.7.0

- **Claude Opus 5.6 and Sonnet 5.6 are here.** New offices start on Opus 5.6. It needs Claude Code 2.1.354 or later; on an older one your team keeps working on the model before it.
- **Michael tells you when a newer model comes.** A card on Needs you lists each team member with the model they are on. Tick who should move and press Upgrade: the app checks your Claude account can use the model, then each one switches when free and keeps their conversation. Nobody is moved unless you say so.
- **A team member's question comes to you.** When Claude stops a member to ask "may I run this?", you get a card on Needs you in plain words: Allow once, Always allow or Don't allow. Nobody waits in a terminal any more.
- **A good reply is never refused for the questions it asks,** and a reply waiting for your approval always reaches you.
- **Don't send can say why,** so the team member learns your reason, keeps it in memory and acts on it, for example by not following up with someone who is not a fit.
- **Background checks wait for Claude's whole answer,** so a reply is no longer held for Michael when Claude writes a sentence before its answer.
- **Fewer settings.** Autonomy, Circuit breaker, Max turns and token budgets are gone. Team members always act, and a guard that only sends notes is always on.
- **Three faults are fixed.** A member on Claude always starts Claude, a signed out Claude always asks you to sign in, and a message stopped by the loop guard reaches Michael with its text.
- **The business count says we may list your business on our site,** never sell it, and take it off when you email us.

Every feature, release by release: [docs/FEATURES.md](https://github.com/agentvivekkumar/dontbemichael/blob/main/docs/FEATURES.md)

## Download

| Platform | Download |
|---|---|
| Mac (Apple Silicon and Intel) | [`Dont-Be-Michael-0.7.0-mac-universal.dmg`](https://github.com/agentvivekkumar/dontbemichael/releases/latest/download/Dont-Be-Michael-0.7.0-mac-universal.dmg) |

<!-- windows -->
**Windows 11 (x64):** [`Dont-Be-Michael-0.7.0-win-x64-setup.exe`](https://github.com/agentvivekkumar/dontbemichael/releases/download/v0.7.0/Dont-Be-Michael-0.7.0-win-x64-setup.exe). ARM PCs aren't supported. It is signed by Vivek Kumar. While Windows is still getting to know a new signature, it may say **Windows protected your PC**: click **More info**, check the publisher reads Vivek Kumar, then click **Run anyway**.
<!-- /windows -->

<!-- linux -->
**Linux (x64):** for Ubuntu and Debian, [`Dont-Be-Michael-0.7.0-linux-x86_64.deb`](https://github.com/agentvivekkumar/dontbemichael/releases/download/v0.7.0/Dont-Be-Michael-0.7.0-linux-x86_64.deb). For other distributions, [`Dont-Be-Michael-0.7.0-linux-x86_64.AppImage`](https://github.com/agentvivekkumar/dontbemichael/releases/download/v0.7.0/Dont-Be-Michael-0.7.0-linux-x86_64.AppImage). It needs Ubuntu 24.04, Debian 13 or a system as new.
<!-- /linux -->

[Source code (zip)](https://github.com/agentvivekkumar/dontbemichael/archive/refs/tags/v0.7.0.zip) · [Source code (tar.gz)](https://github.com/agentvivekkumar/dontbemichael/archive/refs/tags/v0.7.0.tar.gz)

## Installing on your Mac

1. Open the downloaded `.dmg` and drag **Don't Be Michael** into your Applications folder.
2. Open it from Applications. The first time, macOS asks if you're sure you want to open an app downloaded from the internet. Click **Open**.

You only do this once. The app is signed with an Apple Developer ID and notarized by Apple.

You also need [Claude Code](https://docs.claude.com/en/docs/claude-code) installed and signed in.

When a new version comes out, the app tells you and links to the download. Install it the same way.

**On 0.2.5 or older?** Those versions can't install signed updates on their own: Restart to update keeps coming back. Download the `.dmg` above and install it the same way, once. Updates work as usual after that.

<!-- linux -->
## Installing on Linux

- **Ubuntu or Debian:** open the `.deb` with your software installer, or run `sudo apt install ./Dont-Be-Michael-0.7.0-linux-x86_64.deb` in the folder you downloaded it to.
- **Other distributions:** make the AppImage executable with `chmod +x Dont-Be-Michael-0.7.0-linux-x86_64.AppImage`, then run it. Some systems need FUSE (`libfuse2`) first. On Ubuntu 23.10 and later the AppImage does not start; use the `.deb` there.

When a new version comes out, the app offers it. Installing a `.deb` update asks for your password.
<!-- /linux -->
