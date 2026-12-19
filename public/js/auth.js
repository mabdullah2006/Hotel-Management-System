const ERRORS = {
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/missing-email': 'Enter your email first.',
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/invalid-login-credentials': 'Wrong email or password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-disabled': 'This account is disabled. Ask the owner.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes.',
  'auth/network-request-failed': 'No connection. Check your internet.',
  'auth/operation-not-allowed': 'Enable Email/Password sign-in in Firebase.',
  'auth/configuration-not-found': 'Enable Authentication in Firebase.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Invalid API key. Check js/firebase.js.'
};
const explain = x => Error(ERRORS[x.code] || 'Something went wrong (' + (x.code || x.message) + ').');

// Disables a button while its task runs, so it cannot be clicked twice.
async function busy(button, label, task) {
  const text = button.textContent;
  button.disabled = true;
  button.textContent = label;
  await run(task);
  button.disabled = false;
  button.textContent = text;
}

$('login').onsubmit = e => {
  e.preventDefault();
  busy(e.submitter || $('login').querySelector('button'), 'Signing in...', async () => {
    try {
      await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
      await auth.signInWithEmailAndPassword($('email').value.trim(), $('pass').value);
    } catch (x) { throw explain(x); }
    $('pass').value = '';
  });
};

$('reset').onclick = () => busy($('reset'), 'Sending...', async () => {
  const email = $('email').value.trim();
  if (!email) { $('email').focus(); throw Error('Enter your email first.'); }
  try { await auth.sendPasswordResetEmail(email); }
  catch (x) { if (x.code !== 'auth/user-not-found') throw explain(x); }
  toast('If the account exists, a reset email was sent. Check spam too.');
});

$('logout').onclick = () => run(async () => {
  await auth.signOut();
  location.reload();
});

// Theme is remembered on this device.
try { document.body.classList.toggle('dark', localStorage.getItem('theme') === 'dark'); } catch {}
$('theme').onclick = () => {
  const dark = document.body.classList.toggle('dark');
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
};

addEventListener('offline', () => $('net').hidden = false);
addEventListener('online', () => $('net').hidden = true);
$('net').hidden = navigator.onLine;

async function loadProfile(user) {
  let doc;
  try { doc = await col('users').doc(user.uid).get(); }
  catch (x) {
    await auth.signOut();
    throw Error(x.code === 'permission-denied'
      ? 'Profile blocked. Publish firestore.rules in Firebase.'
      : 'Could not load your profile (' + x.code + ').');
  }
  const data = doc.data();
  if (!data || data.active !== true) {
    await auth.signOut();
    throw Error(!data
      ? 'No staff profile. Create users/' + user.uid + ' in Firestore.'
      : 'Your profile is not active. The "active" field must be boolean true.');
  }
  if (!['owner', 'receptionist', 'kitchen', 'housekeeping'].includes(data.role)) {
    await auth.signOut();
    throw Error('Invalid role in your profile: ' + data.role);
  }
  return { id: user.uid, ...data };
}

auth.onAuthStateChanged(user => run(async () => {
  $('login').hidden = !!user;
  $('shell').hidden = true;
  if (!user) return;
  me = await loadProfile(user);
  $('who').textContent = me.name + ' (' + me.role + ')';
  const pages = Object.keys(PAGES).filter(p => p !== 'Bill' && PAGES[p][0].includes(me.role));
  $('nav').replaceChildren(...pages.map(p => btn(p, () => refresh(p))));
  $('shell').hidden = false;
  await refresh('Dashboard');
}));
