# Website: say that the app counts which businesses run it

Handoff for a website session. Written 2026-12-19 from the app repo session that built the count.

## Why

App release 0.6.7 adds a weekly record. Each office sends its business name, city, state, country
and kind of business to the developer's PostHog project. There is no switch, by the owner's decision
of 2026-12-18. The website still says "The app sends no usage data", which stops being true when
0.6.7 is released. The new words must be live **no later than the 0.6.7 release**. Publishing them
a little early is fine.

The app already says this in three places. Copy their meaning, not new promises:

- the info icon beside Business name, in setup and in Settings: "This app is 100% free. To justify
  the investment we need to see interest and impact, so the app tells us your business name, city,
  state, country and kind of business, and once a week that your office is running. We keep it in
  our PostHog account and never share or sell it to anyone. To have your business removed, email
  hello@dontbemichael.com."
- README.md, "Which businesses run the office" and "No other usage data"
- TELEMETRY.md, "Which businesses run the office" (the exact fields)

## Where the website repo is

- Folder: `/Users/moblizeit/Documents/GitHub/personal/dontbemichael_pro/website`
- Origin: `git@github.com:dontbemichael/dontbemichael_website.git`, branch `main`
- It deploys through Firebase App Hosting. **A push to main is a production release.** Push only
  when you mean to publish.
- Read the repo's own `CLAUDE.md` (Testing section) and `TESTING.md` first.

**Before you edit:** on 2026-12-19 the website checkout already had uncommitted changes that are
not part of this task. They were in `public/download.html`, `public/index.html`, `public/llms.txt`,
`test/browser.test.js` and `test/site.test.js`. Find out whose they are (`git diff`) before you
touch anything, and don't discard them. If they belong to other unfinished work, either finish and
commit that first, or keep this change separate. `public/index.html` and `public/llms.txt` are in
both.

## The four places that say "no usage data"

Line numbers are as of 2026-12-19; search for the quoted text.

| # | File | Where | Says today |
|---|---|---|---|
| 1 | `public/index.html` (about line 109) | FAQ structured data (JSON-LD), answer to "Where does my data go?" | "... through your own plan or API key. The app sends no usage data." |
| 2 | `public/index.html` (about line 714) | Facts card, "Your data" row | "Work, memory and mailbox passwords stay on your computer. No usage data sent." |
| 3 | `public/index.html` (about line 738) | Visible FAQ, "Where does my data go?" | same text as 1 |
| 4 | `public/llms.txt` (about line 11) | "Data:" bullet | "... through your own plan or API key. The app sends no usage data." |

Places 1 and 3 must say exactly the same thing. Search engines check that the structured answer
matches the visible one.

## Suggested words

Places 1, 3 and 4: replace "The app sends no usage data." with:

> Don't Be Michael is 100% free, so to see its impact the app tells us once a week your business
> name, city, state, country and kind of business. We never share or sell it, and you can have your
> business removed by emailing hello@dontbemichael.com. Nothing else about how you use the app is
> sent.

Place 2, the Facts card (keep it short, it is one line in a card):

> Work, memory and mailbox passwords stay on your computer. Only your business name, place and
> kind are sent, weekly.

In `index.html`, write the apostrophe in "Don't" the same way the page already does it near those
lines. In the JSON-LD block, keep the text valid JSON.

## Rules for the words

- **No dashes** of any kind (no em dash, en dash or hyphen used as a dash) in anything a visitor
  reads. Use commas, colons or a new sentence.
- Keep it short and plain. Don't explain PostHog or GDPR on the page.
- Don't promise more than the app does:
  - there is no off switch, so don't write "opt out" or "turn it off";
  - removal is by email;
  - no IP address is kept;
  - failure reports still exist, which is why the text says "nothing else about how you use the
    app", not "nothing else at all".
- The "Free. No paid version, no trial." price line stays as it is.
- Don't add a separate privacy page unless the owner asks for one.

## Check before you publish

1. Search the whole site for anything else that promises no data. This search found only the four
   places above, but check again in case pages changed:
   `grep -rniE 'usage data|no data|never leaves|nothing leaves|analytics|tracking' public test`
2. Run the site tests as the repo's CLAUDE.md and TESTING.md describe, and fix any test that pins
   the old words. On 2026-12-19 none did.
3. Look at the home page locally. Check that the Facts card row still fits on one card, and open
   "Where does my data go?" to read it.
4. Commit as Vivek Kumar (the owner's commit rules apply in this repo too).
5. Push to main only when the owner says to publish. That is the production deploy. It should
   happen before or with the 0.6.7 release.

## Done means

- All four places carry the new words, with 1 and 3 identical.
- No dashes in the new text.
- Site tests pass.
- The owner has published it (pushed to main) no later than the 0.6.7 release.
