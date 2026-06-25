import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, doc, onSnapshot, setDoc, collection } from "firebase/firestore";
import { getStorage, ref, uploadBytes } from "firebase/storage";
import type { Vitals } from "@/types";

// Default/mock config. Users can override these with their actual Firebase environment variables.
const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || ""
};

let app: any = null;
let db: any = null;
let storage: any = null;
let isRealFirebase = false;

// Only initialize if we have a valid projectId configuration (prevent crashes)
if (firebaseConfig.projectId && firebaseConfig.apiKey) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    storage = getStorage(app);
    isRealFirebase = true;
    console.log("🔥 Firebase initialized successfully!");
  } catch (error) {
    console.error("⚠️ Failed to initialize Firebase, falling back to simulated store:", error);
  }
} else {
  console.warn("⚠️ Firebase configuration missing VITE_FIREBASE_PROJECT_ID/API_KEY. Operating in Simulated Firebase Mode.");
}

// SIMULATED DATABASE STATE (Simulates real-time Firestore updates locally across tabs/windows)
const SIMULATED_DB_KEY = "phmds_simulated_firestore";

interface SimulatedDb {
  sessions: Record<string, {
    vitals: Vitals | null;
  }>;
}

const getSimulatedDb = (): SimulatedDb => {
  try {
    const data = localStorage.getItem(SIMULATED_DB_KEY);
    return data ? JSON.parse(data) : { sessions: {} };
  } catch {
    return { sessions: {} };
  }
};

const saveSimulatedDb = (data: SimulatedDb) => {
  try {
    localStorage.setItem(SIMULATED_DB_KEY, JSON.stringify(data));
    // Trigger custom storage event to update other states/tabs
    window.dispatchEvent(new Event("storage"));
  } catch (e) {
    console.error("Failed to write to local simulated database:", e);
  }
};

/**
 * Pushes/Saves vitals data to Firebase (or simulated database)
 */
export async function pushVitalsToFirebase(sessionId: string, vitals: Vitals | null): Promise<void> {
  if (isRealFirebase && db) {
    try {
      const sessionRef = doc(db, "sessions", sessionId);
      await setDoc(sessionRef, { vitals }, { merge: true });
      console.log(`✅ Vitals successfully pushed to Firebase for Session: ${sessionId}`);
    } catch (err) {
      console.error("Error writing to Firebase Firestore:", err);
      // Fallback write
      writeLocalSimulated(sessionId, vitals);
    }
  } else {
    writeLocalSimulated(sessionId, vitals);
  }
}

const writeLocalSimulated = (sessionId: string, vitals: Vitals | null) => {
  const localDb = getSimulatedDb();
  if (!localDb.sessions[sessionId]) {
    localDb.sessions[sessionId] = { vitals: null };
  }
  localDb.sessions[sessionId].vitals = vitals;
  saveSimulatedDb(localDb);
  console.log(`💾 Vitals updated in Simulated Firebase database for Session: ${sessionId}`, vitals);
};

/**
 * Listens to vitals updates in real-time from Firebase (or simulated database)
 */
export function listenToVitalsFromFirebase(
  sessionId: string,
  callback: (vitals: Vitals | null) => void
): () => void {
  if (isRealFirebase && db) {
    console.log(`📡 Listening to Firebase Firestore updates for Session: ${sessionId}`);
    const sessionRef = doc(db, "sessions", sessionId);
    const unsubscribe = onSnapshot(
      sessionRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          callback(data.vitals !== undefined ? data.vitals : null);
        } else {
          callback(null);
        }
      },
      (err) => {
        console.error("Firestore subscription error, reverting to simulated listener:", err);
        // Fallback to simulated listener if Firestore errors
        setupSimulatedListener(sessionId, callback);
      }
    );
    return unsubscribe;
  } else {
    return setupSimulatedListener(sessionId, callback);
  }
}

function setupSimulatedListener(
  sessionId: string,
  callback: (vitals: Vitals | null) => void
): () => void {
  console.log(`📡 Listening to local Simulated Firebase updates for Session: ${sessionId}`);
  
  // Initial check
  const check = () => {
    const localDb = getSimulatedDb();
    const sessionData = localDb.sessions[sessionId];
    callback(sessionData ? sessionData.vitals : null);
  };
  
  check();

  // Listen to local storage changes to keep dual view columns in sync instantly
  const handleStorageChange = () => {
    check();
  };

  window.addEventListener("storage", handleStorageChange);
  
  // Periodically check as a failsafe
  const interval = setInterval(check, 1000);

  return () => {
    window.removeEventListener("storage", handleStorageChange);
    clearInterval(interval);
  };
}

export { isRealFirebase, db, storage, app };

export async function uploadPrescriptionImage(consultationId: string, jobId: string, file: File): Promise<string> {
  if (isRealFirebase && storage) {
    const storageRef = ref(storage, `prescriptions/raw/${consultationId}/${jobId}.jpg`);
    await uploadBytes(storageRef, file);
    return `prescriptions/raw/${consultationId}/${jobId}.jpg`;
  } else {
    // Simulated upload
    console.log("Simulating prescription upload", file.name);
    return `simulated_path/${jobId}.jpg`;
  }
}

export async function createOcrJob(jobId: string, patientId: string, consultationId: string, imagePath: string) {
  if (isRealFirebase && db) {
    const jobRef = doc(db, "ocr_jobs", jobId);
    await setDoc(jobRef, {
      jobId,
      patientId,
      consultationId,
      imagePath,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
  } else {
    const localDb = getSimulatedDb() as any;
    if (!localDb.ocr_jobs) localDb.ocr_jobs = {};
    localDb.ocr_jobs[jobId] = {
      jobId, patientId, consultationId, imagePath, status: "pending"
    };
    saveSimulatedDb(localDb);
  }
}

export function listenToOcrJob(jobId: string, callback: (data: any) => void) {
  if (isRealFirebase && db) {
    const jobRef = doc(db, "ocr_jobs", jobId);
    return onSnapshot(jobRef, (docSnap) => {
      if (docSnap.exists()) {
        callback(docSnap.data());
      }
    });
  } else {
    // Simulated listener
    const check = () => {
      const localDb = getSimulatedDb() as any;
      if (localDb.ocr_jobs && localDb.ocr_jobs[jobId]) {
        callback(localDb.ocr_jobs[jobId]);
      }
    };
    check();
    const handleStorageChange = () => check();
    window.addEventListener("storage", handleStorageChange);
    const interval = setInterval(check, 1000);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      clearInterval(interval);
    };
  }
}
