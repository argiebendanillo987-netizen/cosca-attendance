Colegio de Santa Catalina de Alejandria - Attendance system (web app)

FILES
  index.html     login page + admin and teacher dashboards
  style.css      theme (white background, red accents)
  config.js      put your Google OAuth Client ID here
  db.js          data layer (browser storage for now; swap for Supabase/Firebase/API)
  app.js         login, admin dashboard, teacher dashboard, NFC/QR scan, Google Sheets
  assets/logo.png  school seal

LOGINS
  First admin:  admin@csca.edu / admin123   (change this before real use)
  Admin adds/removes students and creates teacher accounts.
  Teachers scan attendance, link cards, and send students + attendance to their Google Sheet.

RUN
  Needs HTTPS (or localhost) for login hashing, NFC, camera and Google sign-in.
  Local test:  python3 -m http.server 8000   then open http://localhost:8000
  Online:      upload the folder to Netlify, GitHub Pages or Firebase Hosting.

GOOGLE SHEETS SETUP (one time)
  1. console.cloud.google.com > create a project > enable "Google Sheets API".
  2. APIs & Services > OAuth consent screen > add your teachers as test users.
  3. Credentials > Create OAuth client ID (Web). Add your site address
     (e.g. http://localhost:8000) under Authorized JavaScript origins.
  4. Paste the Client ID into config.js.
  The app uses the drive.file scope: it can only touch sheets it creates.

IMPORTANT
  The accounts and student records are stored in each browser (localStorage), so
  admin and teachers on different phones do NOT share data yet. For a shared school
  database, replace the functions in db.js with a real backend (Supabase or Firebase)
  and use its login instead of the built-in one.

SUPABASE DATABASE
  supabase/schema.sql creates the tables, security rules and triggers.
  1. supabase.com > New project.
  2. SQL Editor > New query > paste schema.sql > Run.
  3. Authentication > sign up your own account FIRST: it becomes the admin.
     Later sign-ups start as "pending" until the admin sets role = 'teacher'.
  4. Project Settings > API: copy the Project URL and the anon key (never the service_role key).
  The app still needs db.js switched to Supabase to use this database.
