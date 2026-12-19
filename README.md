# Hotel Plaza Park
1. console.firebase.google.com > Add project.
2. Project settings > Your apps > Web (</>) > register. Copy the config.
3. Build > Authentication > Get started > enable Email/Password.
4. Build > Firestore Database > Create > Production mode.
5. Firestore > Rules: paste all of `firestore.rules` > Publish.
6. Firestore > Indexes > Single field > Add exemption: collection ID `payments`, field `date`, scopes Collection and Collection group; enable Ascending for both.
7. Authentication > Users > Add user (your owner login). Copy the User UID.
8. Firestore > Data > Start collection `users`. Document ID = that UID. Fields: `name` (string), `role` (string) = `owner`, `active` (boolean) = `true`.
9. Paste your config into `public/js/firebase.js`.
10. Double-click `public/index.html` and sign in. Open Rooms > Create rooms 101-118, then set rates (default 5000).
11. Add staff: create the login in Authentication, then use the Staff page. Run the tests in SECURITY.md.
12. GitHub > New repository (private) > "uploading an existing file". Drag in the unzipped contents (not the ZIP). Never upload `.env` files, keys, service account JSON, `.vercel/`, `.firebase/`, logs or backups.
13. vercel.com > Add New > Project > Import the repository. Framework: Other. Leave Root Directory as is.
14. Click Deploy. Then Firebase > Authentication > Settings > Authorized domains: add your Vercel domain.
15. Edit files on GitHub's `main` branch; Vercel redeploys automatically.
16. Rule and index changes do not deploy with Vercel. Publish them again in Firebase Console (steps 5-6).
