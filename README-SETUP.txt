VCRT WEBSITE + QA PRACTICE LAB WITH SIGN-IN  -  SETUP GUIDE
===========================================================

WHAT IS NEW
- The QA Practice Lab now has 100 questions in each of 7 categories (700 in total).
- Every practice session ends with a summary: score, level and category breakdown, time, and the questions to revisit.
- Learners register with an email address. Only signed-in learners can see the questions.
- Their progress and session results are saved to their account, so they follow them to any device.
- You get an admin page that lists everyone who registered, with a CSV download (your email list).

WHY THERE IS NOW A SERVER PART
A page made only of static files cannot keep questions private: anyone could open the question file directly.
So the questions now live in the server code and are sent only after sign-in. This uses Cloudflare Pages Functions
and a Cloudflare D1 database. Both have a free plan.

THE FOLDERS
  public\      the website itself (home page, practice lab, privacy notice, admin page)
  functions\   the server code (sign-in, questions, progress). functions\_data\questions.js holds all 700 questions.
  scripts\     a small helper that keeps the public category counts in step with the questions
  review\      QUESTIONS-FOR-REVIEW.md : every question and answer in one readable file for the trainer to check
  wrangler.toml, package.json, .dev.vars   settings

PART 1 - TEST ON YOUR OWN COMPUTER
1. Install the current LTS version of Node.js from https://nodejs.org/ (version 22 or newer is required by the Wrangler tool).
   Check with:  node -v
2. Double-click START-TEST-SERVER.bat. The first run installs the tools (needs internet, 1-2 minutes).
3. Chrome opens http://localhost:8788/practice/
4. Register with any email. In this local test mode the 6-digit code is shown on the screen instead of being emailed.
5. Admin page: http://localhost:8788/admin/   key: local-admin-key-12345
6. Follow TEST-CHECKLIST.txt.
If the .bat file does not work, open Command Prompt in this folder (click the folder address bar, type cmd, press Enter) and type:
     npm install
     npm run dev
   then open http://localhost:8788/practice/ in Chrome. If port 8788 is busy, close other servers first.
Make sure you unzipped the folder first (Extract All). Running the .bat from inside the zip will not work.
Your local test accounts live in the hidden .wrangler folder. Delete that folder any time to start fresh.

PART 2 - GO LIVE ON CLOUDFLARE (free plan)
Important: dragging a folder into the Cloudflare dashboard cannot deploy the server code (Functions). Use the steps below.

Open Command Prompt in this folder (click the folder's address bar, type  cmd  and press Enter), then:

  1.  npm install
  2.  npx wrangler login                      (a browser window opens; allow access)
  3.  npx wrangler d1 create vcrt-lab         (creates the database)
      It prints a database_id. Open wrangler.toml and replace the zeros after  database_id =  with that id.
  4.  Make two long random secrets, one for each line below, by running this twice:
          node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
      Then store them (paste when asked):
          npx wrangler pages secret put SESSION_SECRET --project-name vcrt
          npx wrangler pages secret put ADMIN_KEY --project-name vcrt
      Keep the ADMIN_KEY somewhere safe: it opens your list of users.
  5.  npm run deploy
  6.  Open https://vcrt.pages.dev/practice/ , register, then open https://vcrt.pages.dev/admin/ and enter your ADMIN_KEY.

If your Cloudflare project is not called vcrt, change  name  in wrangler.toml and use that name in the commands.

PART 3 - CHOOSE HOW SIGN-IN EMAILS WORK
In wrangler.toml, the line  EMAIL_PROVIDER = "none"  is the launch mode:
- "none"   Learners type their email and are signed in immediately. Nothing is emailed and the address is NOT verified.
           Good for launching today and collecting leads, but anyone can enter anyone's email.
           The admin list shows "No (instant mode)" in the Verified column.
- "resend" or "brevo"   Learners must enter a 6-digit code sent to their email. This proves the address is real.
           It needs an email-sending account:
   Resend (https://resend.com): create an account, add and verify a domain you own (it asks you to add a few DNS records
   at your domain registrar, for example for vijayadigital.site), create an API key. Resend's free plan allows about
   100 emails a day and 3,000 a month (check their current limits). Sending to other people's addresses needs a verified domain.
   Brevo (https://www.brevo.com) is an alternative with a free plan (check its current daily limit).
   Then set in wrangler.toml:
          EMAIL_PROVIDER = "resend"            (or "brevo")
          MAIL_FROM_EMAIL = "noreply@your-domain"
          MAIL_FROM_NAME = "Vijaya Career Ready Technologies"
   and store the key:
          npx wrangler pages secret put EMAIL_API_KEY --project-name vcrt
   then run  npm run deploy  again.
Each new sign-in code uses one email, so the daily email limit is also the daily limit of new sign-ins.
A sign-in lasts 30 days on that device.

EVERYDAY TASKS
- See / export users: https://vcrt.pages.dev/admin/  (Download CSV).
- Delete one user and their data (replace the email):
    npx wrangler d1 execute vcrt-lab --remote --command "DELETE FROM progress WHERE user_id=(SELECT id FROM users WHERE email='person@example.com'); DELETE FROM results WHERE user_id=(SELECT id FROM users WHERE email='person@example.com'); DELETE FROM users WHERE email='person@example.com';"
- Add or edit questions: open functions\_data\questions.js, copy an existing entry, give it a new unique id and edit the text.
  Multiple choice entries need "options" and "answer" (the position of the right option, starting at 0; the lab shuffles the
  options for learners). Then run  npm run deploy  (it also refreshes the public counts).
- Read all questions in one go for review: review\QUESTIONS-FOR-REVIEW.md.

FREE PLAN LIMITS (from Cloudflare's documentation when this was prepared; please check current figures)
- Functions: about 100,000 requests per day in total. One lab visit uses about 3 requests, plus 1 for each answer saved.
- D1 database: about 5 million row reads and 100,000 row writes per day, and 5 GB of storage.
- Static pages and images do not count against the Functions allowance.
These are far above what a training institute's lab is likely to need at the start.

THINGS TO KNOW
- The question text is no longer public, so search engines cannot index the individual questions. The lab page itself,
  with its category list and description, can still be found. This is the cost of keeping the questions for registered learners.
- Review the privacy notice at /privacy/ (public\privacy\index.html) and adjust it to how you actually use the data.
  If you start emailing learners about courses, only contact those who ticked the optional updates box.
- Please have a trainer read review\QUESTIONS-FOR-REVIEW.md. The C#, Python, SQL, JavaScript and shell answers were
  checked automatically for syntax, and every SQL answer was run against sample data, but technical accuracy of the
  wording and your preferred approaches should still be confirmed by an expert.
- If something is misconfigured, the lab shows a message saying what is missing (for example the database or EMAIL_PROVIDER).
