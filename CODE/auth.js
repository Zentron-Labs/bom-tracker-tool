// Auth Module - Firebase Auth (username mapped to email)

let firebaseApp = null;
let firebaseAuth = null;
let currentUser = null;
let currentProfile = null;
let authInitialized = false;

function initFirebase() {
  if (firebaseApp) return true;
  if (!FIREBASE_CONFIG || FIREBASE_CONFIG.apiKey === 'your-api-key') {
    return false;
  }
  firebaseApp = firebase.initializeApp(FIREBASE_CONFIG);
  firebaseAuth = firebase.auth(firebaseApp);
  return true;
}

async function initAuth() {
  if (!initFirebase()) return;
  authInitialized = true;

  return new Promise((resolve) => {
    firebaseAuth.onAuthStateChanged(async (user) => {
      currentUser = user;
      if (user) {
        await loadProfile();
        hideAuthModal();
        onAuthChange(true);
      } else {
        currentProfile = null;
        if (authInitialized) {
          showAuthModal();
          onAuthChange(false);
        }
      }
      resolve();
    });
  });
}

async function loadProfile() {
  if (!currentUser || !firebase.database()) return;
  try {
    const snapshot = await firebase.database().ref('profiles/' + currentUser.uid).once('value');
    if (snapshot.exists()) {
      currentProfile = snapshot.val();
    }
  } catch (e) {
    console.error('Error loading profile:', e);
  }
}

async function handleLogin(username, password) {
  if (!initFirebase()) return { error: { message: 'Firebase not configured. Set up your credentials in CODE/firebase-config.js' } };

  const email = `${username.toLowerCase().replace(/[^a-z0-9]/g, '')}@bomtracker.app`;
  try {
    const result = await firebaseAuth.signInWithEmailAndPassword(email, password);
    currentUser = result.user;
    await loadProfile();
    hideAuthModal();
    onAuthChange(true);
    return { success: true };
  } catch (error) {
    return { error };
  }
}

async function handleSignup(username, displayName, password, role) {
  if (!initFirebase()) return { error: { message: 'Firebase not configured. Set up your credentials in CODE/firebase-config.js' } };

  const email = `${username.toLowerCase().replace(/[^a-z0-9]/g, '')}@bomtracker.app`;
  try {
    const result = await firebaseAuth.createUserWithEmailAndPassword(email, password);
    const user = result.user;

    await user.updateProfile({ displayName });

    await firebase.database().ref('profiles/' + user.uid).set({
      username: username.toLowerCase(),
      displayName: displayName,
      role: role || 'worker',
      createdAt: Date.now()
    });

    showToast('Account created! Logging you in...', 'success');
    currentUser = user;
    await loadProfile();
    hideAuthModal();
    onAuthChange(true);
    return { success: true };
  } catch (error) {
    return { error };
  }
}

async function handleLogout() {
  if (!firebaseAuth) return;
  await firebaseAuth.signOut();
  currentUser = null;
  currentProfile = null;
  showAuthModal();
  onAuthChange(false);
}

function isLoggedIn() {
  return !!currentUser;
}

function getCurrentUserDisplayName() {
  if (currentProfile) return currentProfile.displayName;
  if (currentUser && currentUser.displayName) return currentUser.displayName;
  return currentUser ? currentUser.email || 'Unknown' : 'Unknown';
}

function getCurrentUserId() {
  return currentUser ? currentUser.uid : null;
}

function isManager() {
  return currentProfile && currentProfile.role === 'manager';
}

function showAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'flex';
  const app = document.querySelector('.container');
  if (app) app.style.display = 'none';
}

function hideAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.style.display = 'none';
  const app = document.querySelector('.container');
  if (app) app.style.display = 'block';
}

function setupAuthUI() {
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const showSignupLink = document.getElementById('show-signup');
  const showLoginLink = document.getElementById('show-login');
  const logoutBtn = document.getElementById('logout-btn');
  const userInfo = document.getElementById('user-info');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      const submitBtn = loginForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Logging in...';
      const result = await handleLogin(username, password);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Login';
      if (result && result.error) {
        showToast('Login failed: ' + result.error.message, 'error');
      }
    });
  }

  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('signup-username').value.trim();
      const displayName = document.getElementById('signup-display-name').value.trim();
      const password = document.getElementById('signup-password').value;
      const role = document.getElementById('signup-role').value;
      const submitBtn = signupForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating...';
      const result = await handleSignup(username, displayName, password, role);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
      if (result && result.error) {
        showToast('Signup failed: ' + result.error.message, 'error');
      }
    });
  }

  if (showSignupLink) {
    showSignupLink.addEventListener('click', (e) => {
      e.preventDefault();
      loginForm.style.display = 'none';
      signupForm.style.display = 'block';
    });
  }

  if (showLoginLink) {
    showLoginLink.addEventListener('click', (e) => {
      e.preventDefault();
      signupForm.style.display = 'none';
      loginForm.style.display = 'block';
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleLogout);
  }

  if (userInfo) {
    if (isLoggedIn()) {
      userInfo.textContent = `${getCurrentUserDisplayName()}${isManager() ? ' (Manager)' : ''}`;
    }
  }
}

function onAuthChange(loggedIn) {
  document.querySelectorAll('.auth-required').forEach(el => {
    el.style.display = loggedIn ? '' : 'none';
  });
  document.querySelectorAll('.auth-hidden').forEach(el => {
    el.style.display = loggedIn ? 'none' : '';
  });
  const userInfo = document.getElementById('user-info');
  const logoutBtn = document.getElementById('logout-btn');
  if (loggedIn) {
    if (userInfo) userInfo.textContent = `${getCurrentUserDisplayName()}${isManager() ? ' (Manager)' : ''}`;
    if (userInfo) userInfo.style.display = 'inline';
    if (logoutBtn) logoutBtn.style.display = 'inline';
  } else {
    if (userInfo) userInfo.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'none';
  }
  if (typeof refreshUI === 'function') refreshUI();
}
