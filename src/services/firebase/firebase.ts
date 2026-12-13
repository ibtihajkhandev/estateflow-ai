import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, initializeFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

interface FirebaseAppletConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

const configModules = import.meta.glob<FirebaseAppletConfig>(
  '../../../firebase-applet-config.json',
  { eager: true, import: 'default' }
);
const appletFirebaseConfig: FirebaseAppletConfig =
  Object.values(configModules)[0] ?? {};

function pickValid(envVal: unknown, fallback: string, isValid: (v: string) => boolean): string {
  if (typeof envVal === 'string') {
    const trimmed = envVal.trim();
    if (trimmed && isValid(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

const isNotPlaceholder = (v: string) =>
  !/^(your|my|replace|change|enter|todo|test|placeholder)/i.test(v) &&
  !/(YOUR_|MY_|REPLACE_)/i.test(v);

const firebaseConfig = {
  apiKey: pickValid(
    import.meta.env.VITE_FIREBASE_API_KEY,
    appletFirebaseConfig.apiKey ?? '',
    (v) => isNotPlaceholder(v) && /^AIza[0-9A-Za-z_-]{30,}$/.test(v)
  ),
  authDomain: pickValid(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    appletFirebaseConfig.authDomain ?? '',
    (v) => isNotPlaceholder(v) && v.includes('.')
  ),
  projectId: pickValid(
    import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appletFirebaseConfig.projectId ?? '',
    (v) => isNotPlaceholder(v) && /^[a-z0-9-]+$/.test(v)
  ),
  storageBucket: pickValid(
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    appletFirebaseConfig.storageBucket ?? '',
    (v) => isNotPlaceholder(v) && v.includes('.')
  ),
  messagingSenderId: pickValid(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appletFirebaseConfig.messagingSenderId ?? '',
    (v) => /^\d{6,}$/.test(v)
  ),
  appId: pickValid(
    import.meta.env.VITE_FIREBASE_APP_ID,
    appletFirebaseConfig.appId ?? '',
    (v) => /^\d+:\d+:web:[0-9a-f]+$/i.test(v)
  ),
};

const databaseId = pickValid(
  import.meta.env.VITE_FIREBASE_DATABASE_ID,
  appletFirebaseConfig.firestoreDatabaseId ?? '',
  (v) => isNotPlaceholder(v) && v.length >= 2
);

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

function initDb() {
  try {
    return initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      databaseId || undefined
    );
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = initDb();
export const storage = getStorage(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Persist session across browser refreshes
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Could not configure local auth persistence:', err);
});

export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.warn('Firestore connection temporarily offline; retrying automatically.');
      return false;
    }
    // A permission-denied response confirms the server is reachable.
    return true;
  }
}
