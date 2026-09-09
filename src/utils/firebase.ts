import { initializeApp, getApps, getApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  updateDoc,
  addDoc
} from "firebase/firestore";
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
    console.log(" Firebase initialized successfully!");
  } catch (error) {
    console.error(" Failed to initialize Firebase, falling back to simulated store:", error);
  }
} else {
  console.warn(" Firebase configuration missing VITE_FIREBASE_PROJECT_ID/API_KEY. Operating in Simulated Firebase Mode.");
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
      console.log(` Vitals successfully pushed to Firebase for Session: ${sessionId}`);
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
  console.log(` Vitals updated in Simulated Firebase database for Session: ${sessionId}`, vitals);
};

/**
 * Listens to vitals updates in real-time from Firebase (or simulated database)
 */
export function listenToVitalsFromFirebase(
  sessionId: string,
  callback: (vitals: Vitals | null) => void
): () => void {
  if (isRealFirebase && db) {
    console.log(` Listening to Firebase Firestore updates for Session: ${sessionId}`);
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
  console.log(` Listening to local Simulated Firebase updates for Session: ${sessionId}`);
  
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

export async function createOcrJob(jobId: string, patientId: string, consultationId: string, imagePath: string, base64Image?: string) {
  if (isRealFirebase && db) {
    const jobRef = doc(db, "ocr_jobs", jobId);
    await setDoc(jobRef, {
      jobId,
      patientId,
      consultationId,
      imagePath,
      base64Image: base64Image || null,
      status: "pending",
      createdAt: new Date().toISOString()
    });
  } else {
    const localDb = getSimulatedDb() as any;
    if (!localDb.ocr_jobs) localDb.ocr_jobs = {};
    localDb.ocr_jobs[jobId] = {
      jobId, patientId, consultationId, imagePath, base64Image: base64Image || null, status: "pending", createdAt: new Date().toISOString()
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


// --- NEW COMMERCIAL REAL-TIME SYNC ENGINE ---


/**
 * Real-time Listener for Active Consultation Requests
 * Mirrors updates instantly on laptop and mobile dashboards
 * Uses single-field query + client filter to avoid needing a composite index
 */
export function listenToLiveConsultations(doctorId: string, callback: (requests: any[]) => void) {
  const q = query(
    collection(db, "consultations"),
    where("doctorId", "==", doctorId),
    where("status", "in", ["active", "in-progress"]) // Now filtered server-side! Requires composite index.
  );
  
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs
      .map(doc => {
        const data = doc.data();
        return { id: data.id || doc.id, ...data };
      });
    callback(requests);
  }, (error) => {
    console.error("Firestore consultations listener error. You likely need to click the index link in the Firebase console:", error);
  });
}

/**
 * Publishes Consultation Request from Patient Portal to Firestore
 */
export async function createConsultationRequest(payload: any) {
  return await addDoc(collection(db, "consultations"), {
    ...payload,
    status: "active",
    createdAt: new Date().toISOString()
  });
}

/**
 * Update consultation status in Firestore (e.g. "in-progress", "completed")
 */
export async function updateConsultationStatus(consultationId: string, status: string) {
  const q = query(collection(db, "consultations"), where("id", "==", consultationId));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    await updateDoc(doc(db, "consultations", snapshot.docs[0].id), { status });
  }
}

/**
 * Real-time listener for consultation status changes (patient side)
 */
export function listenToConsultationStatus(consultationId: string, callback: (status: string | null) => void) {
  const q = query(collection(db, "consultations"), where("id", "==", consultationId));
  return onSnapshot(q, (snapshot) => {
    if (!snapshot.empty) {
      const data = snapshot.docs[0].data();
      callback(data.status || null);
    } else {
      callback(null);
    }
  }, (error) => {
    console.error("Consultation status listener error:", error);
    callback(null);
  });
}

/**
 * Registers new doctor accounts in Firebase and returns a unique entry UID
 */
export async function registerDoctorInFirebase(doctorData: any) {
  const newDoctorRef = doc(collection(db, "doctors"));
  const generatedUid = `DR-${Math.floor(1000 + Math.random() * 9000)}`;
  
  await setDoc(newDoctorRef, {
    ...doctorData,
    id: generatedUid,
    createdAt: new Date().toISOString()
  });
  return generatedUid;
}

/**
 * Authenticates practicing doctors with their dynamic UID tokens
 */
export function checkDoctorAuthentication(uid: string, callback: (doctor: any) => void) {
  const q = query(collection(db, "doctors"), where("id", "==", uid.trim().toUpperCase()));
  return onSnapshot(q, (snapshot) => {
    if (!snapshot.empty) {
      callback({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
    } else {
      callback(null);
    }
  });
}

/**
 * One-time UID verification for login (no real-time listener)
 */
export async function verifyDoctorUid(uid: string): Promise<any> {
  const q = query(collection(db, "doctors"), where("id", "==", uid.trim().toUpperCase()));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
  }
  return null;
}

/**
 * Fetch all doctors from Firebase for the matching engine
 */
export async function fetchAllDoctors(): Promise<any[]> {
  const snapshot = await getDocs(collection(db, "doctors"));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

/**
 * Register a new patient in Firebase
 */
export async function registerPatientInFirebase(patientData: any) {
  const patientId = patientData.id || `PAT-${Date.now().toString().slice(-4)}-${Math.random().toString(36).slice(2, 4)}`;
  const patientRef = doc(collection(db, "patients"), patientId);
  await setDoc(patientRef, {
    ...patientData,
    id: patientId,
    registeredDate: patientData.registeredDate || new Date().toISOString(),
    createdAt: new Date().toISOString()
  });
  return patientId;
}

/**
 * Look up a patient by phone number
 */
export async function findPatientByPhone(phone: string): Promise<any | null> {
  const q = query(collection(db, "patients"), where("phone", "==", phone));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
  }
  return null;
}

/**
 * Fetch all consultations for a patient (for pre-fill intake from previous visit)
 */
export async function fetchConsultationsByPatient(patientId: string): Promise<any[]> {
  const q = query(collection(db, "consultations"), where("patientId", "==", patientId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

// ΓöÇΓöÇΓöÇ 

// --- ADMIN FUNCTIONS ---

export function listenToAllConsultations(callback: (requests: any[]) => void) {
  const q = query(collection(db, "consultations"), where("status", "in", ["active", "in-progress"]));
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs.map(doc => {
      const data = doc.data();
      return { _firestoreId: doc.id, id: data.id || doc.id, ...data };
    });
    callback(requests);
  }, (error) => {
    console.error("Admin consultations listener error:", error);
  });
}

export async function fetchAllPatients(): Promise<any[]> {
  const snapshot = await getDocs(collection(db, "patients"));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function forceEndConsultation(consultationId: string) {
  const q = query(collection(db, "consultations"), where("id", "==", consultationId));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    await updateDoc(doc(db, "consultations", snapshot.docs[0].id), { status: "completed" });
  }
}

/**
 * Fetch past consultations for a doctor (status: "completed" or "in-progress")
 */
export async function fetchConsultationsByDoctor(doctorId: string): Promise<any[]> {
  const q = query(
    collection(db, "consultations"),
    where("doctorId", "==", doctorId)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs
    .map(doc => {
      const data = doc.data();
      return { _firestoreId: doc.id, id: data.id || doc.id, ...data };
    })
    .filter(c => c.status === "completed" || c.status === "in-progress")
    .sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
}

/**
 * Store generated OTP in Firebase Firestore
 */
export async function storeOtpInFirebase(phone: string, otp: string): Promise<boolean> {
  if (db && isRealFirebase) {
    try {
      await setDoc(doc(db, "otps", phone), {
        phone,
        otp,
        createdAt: new Date().toISOString(),
        verified: false,
      });
      console.log("✅ OTP saved to Firestore collection 'otps' for phone:", phone);
      return true;
    } catch (e) {
      console.warn("Firestore OTP write failed, falling back to simulated store:", e);
    }
  }
  const sim = getSimulatedDb() as any;
  if (!sim.otps) sim.otps = {};
  sim.otps[phone] = { otp, createdAt: new Date().toISOString(), verified: false };
  saveSimulatedDb(sim);
  return true;
}

/**
 * Verify OTP from Firebase Firestore
 */
export async function verifyOtpInFirebase(phone: string, enteredOtp: string): Promise<boolean> {
  if (db && isRealFirebase) {
    try {
      const snap = await getDoc(doc(db, "otps", phone));
      if (snap.exists()) {
        const data = snap.data();
        if (data.otp === enteredOtp) {
          await updateDoc(doc(db, "otps", phone), { verified: true, verifiedAt: new Date().toISOString() });
          return true;
        }
      }
    } catch (e) {
      console.warn("Firestore OTP verify error, fallback to simulated store:", e);
    }
  }
  const sim = getSimulatedDb() as any;
  if (sim.otps && sim.otps[phone] && sim.otps[phone].otp === enteredOtp) {
    sim.otps[phone].verified = true;
    saveSimulatedDb(sim);
    return true;
  }
  return false;
}

/**
 * Record a verified patient phone number in Firebase Firestore
 */
export async function recordPatientPhoneVerification(phone: string, authUid?: string): Promise<boolean> {
  if (db && isRealFirebase) {
    try {
      await setDoc(doc(db, "otps", phone), {
        phone,
        verified: true,
        verifiedAt: new Date().toISOString(),
        authUid: authUid || null,
        lastLogin: new Date().toISOString(),
      }, { merge: true });
      console.log("✅ Phone login recorded in Firestore 'otps':", phone);
      return true;
    } catch (e) {
      console.warn("Firestore record write failed:", e);
    }
  }
  return true;
}