import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let auth = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  const app =
    getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
}

export { auth, googleProvider };

export async function signInWithGoogle() {
  if (!auth || !googleProvider) {
    throw new Error('Firebase client keys are not configured in .env');
  }
  const result = await signInWithPopup(auth, googleProvider);
  const idToken = await result.user.getIdToken();
  return {
    user: {
      uid: result.user.uid,
      name: result.user.displayName || result.user.email || 'Firebase User',
      email: result.user.email || '',
      mode: 'firebase-v10',
    },
    token: idToken,
  };
}

export async function signOutFirebase() {
  if (auth) {
    await signOut(auth);
  }
}

export function subscribeFirebaseAuth(callback) {
  if (!auth) return () => {};
  return onAuthStateChanged(auth, callback);
}
