# System design
Internal static web app for staff. Browser (HTML/CSS/JS) > Firebase Auth + Cloud Firestore; security rules are the only trusted layer. Hosted on Vercel (only `public/`).

Files: firebase.js (setup), database.js (transactions, billing), app.js (pages), auth.js (session), firestore.rules (access).

Workflow: book (one `nights` lock per room-night) > check in (room occupied) > kitchen orders > payments > check out (bill finalized, room cleaning) > housekeeping marks available.

Auth: email/password, session ends with the tab; role read from users/{uid}; menu filtered by role and rules enforce it.

Roles: owner, receptionist, kitchen, housekeeping. Database structure: DATABASE.md. Security: SECURITY.md.
