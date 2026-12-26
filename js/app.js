/**
 * SplitSmart - Application Bootstrap & Auth Controller
 * Controls pre-app login gateway, user sessions, and launches UI.
 */

import { auth } from './auth.js';
import { ui } from './ui.js';

let isUiInitialized = false;

document.addEventListener('DOMContentLoaded', () => {
  setupAuthGateway();

  // Check if active authenticated session exists
  if (auth.isAuthenticated()) {
    showMainApp(auth.getCurrentUser(), false);
  } else {
    showAuthScreen();
  }
});

/**
 * Configure all login, signup, demo, and logout events
 */
function setupAuthGateway() {
  const authScreen = document.getElementById('authScreen');
  const appContainer = document.getElementById('appContainer');
  const authAlert = document.getElementById('authAlert');
  const authAlertMsg = document.getElementById('authAlertMsg');
  const authAlertIcon = document.getElementById('authAlertIcon');

  const tabBtnSignIn = document.getElementById('tabBtnSignIn');
  const tabBtnSignUp = document.getElementById('tabBtnSignUp');
  const signInForm = document.getElementById('signInForm');
  const signUpForm = document.getElementById('signUpForm');

  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');
  const loginRememberMe = document.getElementById('loginRememberMe');
  const btnQuickDemoLogin = document.getElementById('btnQuickDemoLogin');

  const registerName = document.getElementById('registerName');
  const registerEmail = document.getElementById('registerEmail');
  const registerPassword = document.getElementById('registerPassword');
  const avatarButtons = document.querySelectorAll('.auth-avatar-option');

  const btnToggleLoginPass = document.getElementById('btnToggleLoginPass');
  const btnToggleRegisterPass = document.getElementById('btnToggleRegisterPass');
  const btnLogoutSidebar = document.getElementById('btnLogoutSidebar');

  let selectedAvatar = '😎';

  // Helper to show inline feedback alert
  function showAlert(message, type = 'error') {
    if (!authAlert) return;
    authAlert.className = `auth-alert auth-alert-${type}`;
    authAlertIcon.textContent = type === 'error' ? '⚠️' : '✓';
    authAlertMsg.textContent = message;
    authAlert.style.display = 'flex';
  }

  function hideAlert() {
    if (authAlert) authAlert.style.display = 'none';
  }

  // Tab switching: Sign In vs Create Account
  if (tabBtnSignIn && tabBtnSignUp) {
    tabBtnSignIn.addEventListener('click', () => {
      tabBtnSignIn.classList.add('active');
      tabBtnSignIn.setAttribute('aria-selected', 'true');
      tabBtnSignUp.classList.remove('active');
      tabBtnSignUp.setAttribute('aria-selected', 'false');

      signInForm.style.display = 'block';
      signUpForm.style.display = 'none';
      hideAlert();
    });

    tabBtnSignUp.addEventListener('click', () => {
      tabBtnSignUp.classList.add('active');
      tabBtnSignUp.setAttribute('aria-selected', 'true');
      tabBtnSignIn.classList.remove('active');
      tabBtnSignIn.setAttribute('aria-selected', 'false');

      signUpForm.style.display = 'block';
      signInForm.style.display = 'none';
      hideAlert();
    });
  }

  // Password visibility toggle
  if (btnToggleLoginPass && loginPassword) {
    btnToggleLoginPass.addEventListener('click', () => {
      const isPass = loginPassword.type === 'password';
      loginPassword.type = isPass ? 'text' : 'password';
      btnToggleLoginPass.textContent = isPass ? '🙈' : '👁️';
    });
  }

  if (btnToggleRegisterPass && registerPassword) {
    btnToggleRegisterPass.addEventListener('click', () => {
      const isPass = registerPassword.type === 'password';
      registerPassword.type = isPass ? 'text' : 'password';
      btnToggleRegisterPass.textContent = isPass ? '🙈' : '👁️';
    });
  }

  // Avatar selector for Sign Up
  avatarButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      avatarButtons.forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedAvatar = btn.dataset.avatar || '😎';
    });
  });

  // Handle Standard Sign In
  if (signInForm) {
    signInForm.addEventListener('submit', (e) => {
      e.preventDefault();
      hideAlert();

      const email = loginEmail ? loginEmail.value.trim() : '';
      const password = loginPassword ? loginPassword.value : '';
      const remember = loginRememberMe ? loginRememberMe.checked : true;

      if (!email || !password) {
        showAlert('Please enter both email and password.');
        return;
      }

      try {
        const user = auth.login(email, password, remember);
        showAlert('Authentication successful! Loading SplitSmart...', 'success');
        setTimeout(() => {
          showMainApp(user, true);
        }, 300);
      } catch (err) {
        showAlert(err.message || 'Login failed. Please check your credentials.');
      }
    });
  }

  // Handle 1-Click Instant Demo Login
  if (btnQuickDemoLogin) {
    btnQuickDemoLogin.addEventListener('click', () => {
      hideAlert();
      const user = auth.demoLogin('kunal');
      showAlert('Welcome! Logging in as Kunal Shinde...', 'success');
      setTimeout(() => {
        showMainApp(user, true);
      }, 300);
    });
  }

  // Handle Account Registration
  if (signUpForm) {
    signUpForm.addEventListener('submit', (e) => {
      e.preventDefault();
      hideAlert();

      const name = registerName ? registerName.value.trim() : '';
      const email = registerEmail ? registerEmail.value.trim() : '';
      const password = registerPassword ? registerPassword.value : '';

      try {
        const newUser = auth.register({
          name,
          email,
          password,
          avatar: selectedAvatar
        });
        showAlert('Account created successfully! Entering app...', 'success');
        setTimeout(() => {
          showMainApp(newUser, true);
        }, 300);
      } catch (err) {
        showAlert(err.message || 'Failed to create account.');
      }
    });
  }

  // Handle Logout from sidebar
  if (btnLogoutSidebar) {
    btnLogoutSidebar.addEventListener('click', () => {
      auth.logout();
      showAuthScreen();
      showAlert('You have been safely signed out.', 'success');
    });
  }
}

/**
 * Show the authentication page and hide the main website
 */
function showAuthScreen() {
  const authScreen = document.getElementById('authScreen');
  const appContainer = document.getElementById('appContainer');

  if (authScreen) authScreen.style.display = 'flex';
  if (appContainer) appContainer.classList.add('hidden-app');
}

/**
 * Reveal the full website, update user profile, and initialize UI
 */
function showMainApp(user, showToast = false) {
  const authScreen = document.getElementById('authScreen');
  const appContainer = document.getElementById('appContainer');

  if (authScreen) authScreen.style.display = 'none';
  if (appContainer) appContainer.classList.remove('hidden-app');

  // Update user profile in sidebar
  updateSidebarProfile(user);

  // Initialize SplitSmart UI if not already initialized
  if (!isUiInitialized) {
    try {
      ui.init();
      isUiInitialized = true;
      console.log('⚡ SplitSmart website fully initialized.');
    } catch (err) {
      console.error('Failed to initialize SplitSmart UI:', err);
    }
  } else {
    // Re-render data view in case theme or group needs sync
    ui.renderAll();
  }

  if (showToast && ui && ui.showToast) {
    ui.showToast(`Welcome, ${user.name || 'User'}! Ready to optimize expenses. ⚡`, 'success');
  }
}

/**
 * Update the user badge and name in the sidebar
 */
function updateSidebarProfile(user) {
  const avatarEl = document.getElementById('sidebarUserAvatar');
  const nameEl = document.getElementById('sidebarUserName');
  const emailEl = document.getElementById('sidebarUserEmail');

  if (user) {
    if (avatarEl) avatarEl.textContent = user.avatar || '😎';
    if (nameEl) nameEl.textContent = user.name || 'Kunal Shinde';
    if (emailEl) emailEl.textContent = user.email || 'kunal@splitsmart.app';
  }
}
