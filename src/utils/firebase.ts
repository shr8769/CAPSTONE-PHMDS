// src/utils/firebase.ts
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  addDoc, 
  onSnapshot, 
  query, 
  where,
  getDocs,
  updateDoc,
  deleteDoc
} from "firebase/firestore";
import type { Vitals } from "@/types";

const firebaseConfig = {
  apiKey: "AIzaSyADbmNULY3jUUsZ0_XBzXScLeka7aEQJqw",
  authDomain: "web-rtc-41ee1.firebaseapp.com",
  projectId: "web-rtc-41ee1",
  storageBucket: "web-rtc-41ee1.firebasestorage.app",
  messagingSenderId: "29251675601",
  appId: "1:29251675601:web:4d22b8d7f361032261acf0"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// --- PRESERVED EXISTING IOT VITALS FUNCTIONS ---
export function pushVitalsToFirebase(sessionId: string, vitals: Vitals) {
  const docRef = doc(db, "vitals", sessionId);
  return setDoc(docRef, {
    ...vitals,
    timestamp: Date.now()
  }, { merge: true });
}

export function listenToVitalsFromFirebase(sessionId: string, callback: (vitals: Vitals | null) => void) {
  const docRef = doc(db, "vitals", sessionId);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      callback(docSnap.data() as Vitals);
    } else {
      callback(null);
    }
  });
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
    where("doctorId", "==", doctorId)
  );
  
  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs
      .map(doc => {
        const data = doc.data();
        return { id: data.id || doc.id, ...data };
      })
      .filter((c: any) => c.status === "active");
    callback(requests);
  }, (error) => {
    console.error("Firestore consultations listener error:", error);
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

// ─── WEBRTC SIGNALING via Firestore ─────────────────────────────────

const STUN_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export function createPeerConnection() {
  return new RTCPeerConnection(STUN_SERVERS);
}

// Signaling document helpers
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
      [`ice_${role}`]: candidate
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

// ─── ADMIN FUNCTIONS ────────────────────────────────────────────────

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
