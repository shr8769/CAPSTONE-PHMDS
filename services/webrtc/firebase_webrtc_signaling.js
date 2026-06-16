/**
 * WebRTC Signaling via Firebase Firestore
 * 
 * Uses Firestore to exchange Session Description Protocol (SDP) offers, 
 * answers, and ICE candidates between peers.
 * 
 * Target: services/webrtc/firebase_webrtc_signaling.js
 * Owner: Haseeb
 */

import { collection, doc, setDoc, getDoc, updateDoc, onSnapshot, addDoc } from 'firebase/firestore';

// TURN Server configuration (Update later when Coturn is deployed)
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
 * @param {import('firebase/firestore').Firestore} db - The initialized Firestore instance
 * @param {RTCPeerConnection} peerConnection 
 * @param {string} roomId - Corresponds to the consultation_id
 */
export async function createOffer(db, peerConnection, roomId) {
  const roomDoc = doc(collection(db, 'webrtc_rooms'), roomId);
  const offerCandidates = collection(roomDoc, 'offerCandidates');
  const answerCandidates = collection(roomDoc, 'answerCandidates');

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

  await setDoc(roomDoc, { offer });

  // Listen for remote answer
  onSnapshot(roomDoc, (snapshot) => {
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
 * @param {import('firebase/firestore').Firestore} db - The initialized Firestore instance
 * @param {RTCPeerConnection} peerConnection 
 * @param {string} roomId - Corresponds to the consultation_id
 */
export async function answerCall(db, peerConnection, roomId) {
  const roomDoc = doc(collection(db, 'webrtc_rooms'), roomId);
  const offerCandidates = collection(roomDoc, 'offerCandidates');
  const answerCandidates = collection(roomDoc, 'answerCandidates');

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      addDoc(answerCandidates, event.candidate.toJSON());
    }
  };

  const roomData = (await getDoc(roomDoc)).data();
  if (!roomData?.offer) {
    throw new Error('No offer found in this room.');
  }
  const offerDescription = roomData.offer;
  await peerConnection.setRemoteDescription(new RTCSessionDescription(offerDescription));

  const answerDescription = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answerDescription);

  const answer = {
    type: answerDescription.type,
    sdp: answerDescription.sdp,
  };

  await updateDoc(roomDoc, { answer });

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
