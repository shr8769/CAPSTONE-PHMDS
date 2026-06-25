// ============================
// WebRTC Connection State Machine
// ============================

export type ConnectionState =
  | 'idle'
  | 'requesting_media'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'degraded'
  | 'reconnecting'
  | 'disconnected'
  | 'ended'
  | 'failed';

export interface NetworkHealth {
  iceState: string;
  candidateType: string;
  lastReconnect: string | null;
  lastSeen: string;
  packetLoss?: number;
  jitter?: number;
}

// ============================
// Firebase Signaling Types
// ============================

export interface SignalingOffer {
  type: 'offer';
  sdp: string;
}

export interface SignalingAnswer {
  type: 'answer';
  sdp: string;
}

export interface IceCandidateRecord {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  timestamp: number;
}

// ============================
// Room Lifecycle
// ============================

export type RoomStatus = 'waiting' | 'active' | 'ended';

export interface ConsultationRoom {
  consultationId: string;
  status: RoomStatus;
  createdAt: string;
  endedAt: string | null;
}
