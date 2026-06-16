/**
 * WebRTC Signaling via Firebase Firestore
 * 
 * Uses Firestore to exchange Session Description Protocol (SDP) offers, 
 * answers, and ICE candidates between peers.
 * 
 * Target: layer-4-cloud/firebase_webrtc_signaling.js
 * Owner: Haseeb
 */

import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, doc, setDoc, getDoc, updateDoc, onSnapshot, addDoc 
} from 'firebase/firestore';

// Initialize Firebase
const firebaseConfig = {
  apiKey: "AIzaSyBtC0FAaTBYqfmXDfoaPnflYESUuikY1b0",
  authDomain: "cap-final-work.firebaseapp.com",
  projectId: "cap-final-work",
  storageBucket: "cap-final-work.firebasestorage.app",
  messagingSenderId: "971997964051",
  appId: "1:971997964051:web:6a84a09369a98b8aba1ce6",
  measurementId: "G-EP1YDD0TLP"
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// TURN Server configuration
export const rtcConfig = {
  iceServers: [
    {
      urls: [
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
      ],
    },
    {
      urls: process.env.COTURN_URL || 'turn:your-coturn-server.com:3478',
      username: process.env.COTURN_USERNAME || 'phmds_user',
      credential: process.env.COTURN_PASSWORD || 'phmds_secure_pass',
    },
  ],
  iceCandidatePoolSize: 10,
};

/**
 * Creates an offer and saves it to Firestore to initiate a call.
 * 
 * @param {RTCPeerConnection} peerConnection 
 * @param {string} callId 
 */
export async function createOffer(peerConnection, callId) {
  const callDoc = doc(collection(db, 'calls'), callId);
  const offerCandidates = collection(callDoc, 'offerCandidates');
  const answerCandidates = collection(callDoc, 'answerCandidates');

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      addDoc(offerCandidates, event.candidate.toJSON());
    }
  };

  const offerDescription = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offerDescription);

  const offer = {
    sdp: offerDescription.sdp,
    type: offerDescription.type,
  };

  await setDoc(callDoc, { offer });

  // Listen for remote answer
  onSnapshot(callDoc, (snapshot) => {
    const data = snapshot.data();
    if (!peerConnection.currentRemoteDescription && data?.answer) {
      const answerDescription = new RTCSessionDescription(data.answer);
      peerConnection.setRemoteDescription(answerDescription);
    }
  });

  // Listen for remote ICE candidates
  onSnapshot(answerCandidates, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        const candidate = new RTCIceCandidate(change.doc.data());
        peerConnection.addIceCandidate(candidate);
      }
    });
  });
}

/**
 * Answers a call by providing an answer SDP to Firestore.
 * 
 * @param {RTCPeerConnection} peerConnection 
 * @param {string} callId 
 */
export async function answerCall(peerConnection, callId) {
  const callDoc = doc(collection(db, 'calls'), callId);
  const offerCandidates = collection(callDoc, 'offerCandidates');
  const answerCandidates = collection(callDoc, 'answerCandidates');

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      addDoc(answerCandidates, event.candidate.toJSON());
    }
  };

  const callData = (await getDoc(callDoc)).data();
  const offerDescription = callData.offer;
  await peerConnection.setRemoteDescription(new RTCSessionDescription(offerDescription));

  const answerDescription = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answerDescription);

  const answer = {
    type: answerDescription.type,
    sdp: answerDescription.sdp,
  };

  await updateDoc(callDoc, { answer });

  // Listen for remote ICE candidates
  onSnapshot(offerCandidates, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      if (change.type === 'added') {
        const candidate = new RTCIceCandidate(change.doc.data());
        peerConnection.addIceCandidate(candidate);
      }
    });
  });
}
