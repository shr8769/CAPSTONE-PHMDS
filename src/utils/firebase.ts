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
  addDoc,
  deleteDoc,
  arrayUnion
} from "firebase/firestore";
import { getStorage, ref, uploadBytes } from "firebase/storage";
import type { Vitals } from "@/types";

const firebaseConfig = {
  apiKey: "AIzaSyBtC0FAaTBYqfmXDfoaPnflYESUuikY1b0",
  authDomain: "cap-final-work.firebaseapp.com",
  projectId: "cap-final-work",
  storageBucket: "cap-final-work.firebasestorage.app",
  messagingSenderId: "971997964051",
  appId: "1:971997964051:web:6a84a09369a98b8aba1ce6",
  measurementId: "G-EP1YDD0TLP"
};

let app: any = null;
let db: any = null;
let storage: any = null;
let isRealFirebase = false;

if (firebaseConfig.projectId && firebaseConfig.apiKey) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app);
    storage = getStorage(app);
    isRealFirebase = true;
    console.log("Firebase initialized successfully!");
  } catch (error) {
    console.error("Failed to initialize Firebase, falling back to simulated store:", error);
  }
} else {
  console.warn("Firebase configuration missing VITE_FIREBASE_PROJECT_ID/API_KEY. Operating in Simulated Firebase Mode.");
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
    window.dispatchEvent(new Event("storage"));
  } catch (e) {
    console.error("Failed to write to local simulated database:", e);
  }
};

export async function pushVitalsToFirebase(sessionId: string, vitals: Vitals | null): Promise<void> {
  if (isRealFirebase && db) {
    try {
      const sessionRef = doc(db, "vitals", sessionId);
      await setDoc(sessionRef, { ...vitals, timestamp: Date.now() }, { merge: true });
      console.log(`Vitals successfully pushed to Firebase for Session: ${sessionId}`);
    } catch (err) {
      console.error("Error writing to Firebase Firestore:", err);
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
  console.log(`Vitals updated in Simulated Firebase database for Session: ${sessionId}`, vitals);
};

export function listenToVitalsFromFirebase(
  sessionId: string,
  callback: (vitals: Vitals | null) => void
): () => void {
  if (isRealFirebase && db) {
    console.log(`Listening to Firebase Firestore updates for Session: ${sessionId}`);
    const sessionRef = doc(db, "vitals", sessionId);
    const unsubscribe = onSnapshot(
      sessionRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          callback(data as Vitals);
        } else {
          callback(null);
        }
      },
      (err) => {
        console.error("Firestore subscription error, reverting to simulated listener:", err);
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
  console.log(`Listening to local Simulated Firebase updates for Session: ${sessionId}`);
  
  const check = () => {
    const localDb = getSimulatedDb();
    const sessionData = localDb.sessions[sessionId];
    callback(sessionData ? sessionData.vitals : null);
  };
  
  check();

  const handleStorageChange = () => {
    check();
  };

  window.addEventListener("storage", handleStorageChange);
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

export function listenToLiveConsultations(doctorId: string, callback: (requests: any[]) => void) {
  const q = query(
    collection(db, "consultations"),
    where("doctorId", "==", doctorId)
  );
  
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs
      .map(doc => {
        const data = doc.data();
        return { id: data.id || doc.id, ...data };
      })
      .filter((c: any) => c.status === "active" || c.status === "in-progress");
    callback(requests);
  }, (error) => {
    console.error("Firestore consultations listener error:", error);
  });
}

export async function createConsultationRequest(payload: any) {
  return await addDoc(collection(db, "consultations"), {
    ...payload,
    status: "active",
    createdAt: new Date().toISOString()
  });
}

export async function updateConsultationStatus(consultationId: string, status: string) {
  const q = query(collection(db, "consultations"), where("id", "==", consultationId));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    await updateDoc(doc(db, "consultations", snapshot.docs[0].id), { status });
  }
}

export async function updateConsultationPrescription(consultationId: string, prescription: any) {
  const q = query(collection(db, "consultations"), where("id", "==", consultationId));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    await updateDoc(doc(db, "consultations", snapshot.docs[0].id), { prescription });
  }
}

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

export async function verifyDoctorUid(uid: string): Promise<any> {
  const q = query(collection(db, "doctors"), where("id", "==", uid.trim().toUpperCase()));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
  }
  return null;
}

export async function fetchAllDoctors(): Promise<any[]> {
  const snapshot = await getDocs(collection(db, "doctors"));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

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

export async function findPatientByPhone(phone: string): Promise<any | null> {
  const q = query(collection(db, "patients"), where("phone", "==", phone));
  const snapshot = await getDocs(q);
  if (!snapshot.empty) {
    return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
  }
  return null;
}

export async function fetchConsultationsByPatient(patientId: string): Promise<any[]> {
  const q = query(collection(db, "consultations"), where("patientId", "==", patientId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

const STUN_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    {
      urls: ["turn:relay1.expressturn.com:3478"],
      username: "efITLKGCFWSHQCCYPL",
      credential: "uS1C0gAMEFqAoF1A"
    },
    {
      urls: ["turn:openrelay.metered.ca:443?transport=tcp"],
      username: "openrelayproject",
      credential: "openrelayproject"
    },
    {
      urls: ["turn:numb.viagenie.ca"],
      username: "webrtc@live.com",
      credential: "muazkh"
    }
  ],
};

export function createPeerConnection() {
  return new RTCPeerConnection(STUN_SERVERS);
}

export function signalingDocRef(sessionId: string) {
  return doc(db, "signaling", sessionId);
}

export async function writeOffer(sessionId: string, offer: any) {
  await setDoc(signalingDocRef(sessionId), {
    offer: { sdp: offer.sdp, type: offer.type },
    candidates: [],
    createdAt: Date.now(),
  });
}

export async function writeAnswer(sessionId: string, answer: any) {
  await setDoc(signalingDocRef(sessionId), {
    answer: { sdp: answer.sdp, type: answer.type },
  }, { merge: true });
}

export async function addIceCandidate(sessionId: string, candidate: any, role: "patient" | "doctor") {
  try {
    await setDoc(signalingDocRef(sessionId), {
      [`ice_${role}`]: arrayUnion(candidate)
    }, { merge: true });
  } catch (e) {
    console.warn("ICE candidate write failed:", e);
  }
}

export async function deleteSignalingDoc(sessionId: string) {
  try {
    await deleteDoc(signalingDocRef(sessionId));
  } catch (e) {
    console.warn("Signaling doc cleanup failed:", e);
  }
}

export function listenForOffer(sessionId: string, callback: (offer: RTCSessionDescriptionInit) => void) {
  return onSnapshot(signalingDocRef(sessionId), (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      if (data.offer) {
        callback(data.offer);
      }
    }
  });
}

export function listenForAnswer(sessionId: string, callback: (answer: RTCSessionDescriptionInit) => void) {
  return onSnapshot(signalingDocRef(sessionId), (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      if (data.answer) {
        callback(data.answer);
      }
    }
  });
}

export function listenForIceCandidate(sessionId: string, role: "patient" | "doctor", callback: (candidate: any) => void) {
  return onSnapshot(signalingDocRef(sessionId), (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      const field = `ice_${role}`;
      if (data[field]) {
        callback(data[field]);
      }
    }
  });
}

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
