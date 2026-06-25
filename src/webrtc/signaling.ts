/**
 * Firebase Signaling Service for WebRTC
 *
 * Firestore schema:
 *   consultations/{id}/signaling/offer   → { type, sdp }
 *   consultations/{id}/signaling/answer  → { type, sdp }
 *   consultations/{id}/iceCandidates_offer/{auto}  → IceCandidateRecord
 *   consultations/{id}/iceCandidates_answer/{auto} → IceCandidateRecord
 *
 * Room lifecycle: waiting → active → ended
 * Cleanup happens AFTER both sides observe 'ended'.
 */

import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  onSnapshot,
  getDocs,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, isRealFirebase } from '@/utils/firebase';
import type { SignalingOffer, SignalingAnswer, IceCandidateRecord, RoomStatus } from './types';

// ── Room Lifecycle ──────────────────────────────────────────────

export async function createRoom(consultationId: string): Promise<void> {
  if (!isRealFirebase || !db) return;
  const roomRef = doc(db, 'consultations', consultationId);
  await setDoc(roomRef, {
    status: 'waiting' as RoomStatus,
    createdAt: new Date().toISOString(),
    endedAt: null,
  }, { merge: true });
}

export async function setRoomStatus(consultationId: string, status: RoomStatus): Promise<void> {
  if (!isRealFirebase || !db) return;
  const roomRef = doc(db, 'consultations', consultationId);
  const update: Record<string, unknown> = { status };
  if (status === 'ended') {
    update.endedAt = new Date().toISOString();
  }
  await updateDoc(roomRef, update);
}

export async function updateNetworkHealth(consultationId: string, role: 'patient' | 'doctor', health: Partial<import('./types').NetworkHealth>): Promise<void> {
  if (!isRealFirebase || !db) return;
  const roomRef = doc(db, 'consultations', consultationId);
  const updateKey = `networkHealth_${role}`;
  await setDoc(roomRef, { [updateKey]: health }, { merge: true });
}

export function listenToRoomStatus(
  consultationId: string,
  callback: (status: RoomStatus) => void
): Unsubscribe {
  if (!isRealFirebase || !db) return () => {};
  const roomRef = doc(db, 'consultations', consultationId);
  return onSnapshot(roomRef, (snap) => {
    if (snap.exists()) {
      const data = snap.data();
      if (data.status) callback(data.status as RoomStatus);
    }
  });
}

// ── Offer / Answer ──────────────────────────────────────────────

export async function sendOffer(consultationId: string, offer: SignalingOffer): Promise<void> {
  if (!isRealFirebase || !db) return;
  const offerRef = doc(db, 'consultations', consultationId, 'signaling', 'offer');
  await setDoc(offerRef, offer);
}

export async function sendAnswer(consultationId: string, answer: SignalingAnswer): Promise<void> {
  if (!isRealFirebase || !db) return;
  const answerRef = doc(db, 'consultations', consultationId, 'signaling', 'answer');
  await setDoc(answerRef, answer);
}

export function listenForOffer(
  consultationId: string,
  callback: (offer: SignalingOffer) => void
): Unsubscribe {
  if (!isRealFirebase || !db) return () => {};
  const offerRef = doc(db, 'consultations', consultationId, 'signaling', 'offer');
  return onSnapshot(offerRef, (snap) => {
    if (snap.exists()) {
      callback(snap.data() as SignalingOffer);
    }
  });
}

export function listenForAnswer(
  consultationId: string,
  callback: (answer: SignalingAnswer) => void
): Unsubscribe {
  if (!isRealFirebase || !db) return () => {};
  const answerRef = doc(db, 'consultations', consultationId, 'signaling', 'answer');
  return onSnapshot(answerRef, (snap) => {
    if (snap.exists()) {
      callback(snap.data() as SignalingAnswer);
    }
  });
}

// ── ICE Candidates ──────────────────────────────────────────────

export async function addIceCandidate(
  consultationId: string,
  role: 'offer' | 'answer',
  candidate: IceCandidateRecord
): Promise<void> {
  if (!isRealFirebase || !db) return;
  const colRef = collection(db, 'consultations', consultationId, `iceCandidates_${role}`);
  await addDoc(colRef, candidate);
}

export function listenForIceCandidates(
  consultationId: string,
  role: 'offer' | 'answer',
  callback: (candidate: IceCandidateRecord) => void
): Unsubscribe {
  if (!isRealFirebase || !db) return () => {};
  const colRef = collection(db, 'consultations', consultationId, `iceCandidates_${role}`);
  return onSnapshot(colRef, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        callback(change.doc.data() as IceCandidateRecord);
      }
    });
  });
}

// ── Cleanup ─────────────────────────────────────────────────────

/**
 * Deletes all signaling subcollection docs.
 * Call ONLY after both sides have observed status === 'ended'.
 */
export async function cleanupSignaling(consultationId: string): Promise<void> {
  if (!isRealFirebase || !db) return;

  const subcollections = [
    'signaling',
    'iceCandidates_offer',
    'iceCandidates_answer',
  ];

  for (const sub of subcollections) {
    const colRef = collection(db, 'consultations', consultationId, sub);
    const snap = await getDocs(colRef);
    const deletes = snap.docs.map((d) => deleteDoc(d.ref));
    await Promise.all(deletes);
  }
}
