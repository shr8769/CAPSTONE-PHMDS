export const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    ...(import.meta.env?.VITE_TURN_URL ? [{
      urls: import.meta.env.VITE_TURN_URL,
      username: import.meta.env.VITE_TURN_USERNAME || '',
      credential: import.meta.env.VITE_TURN_CREDENTIAL || '',
    }] : []),
  ],
  iceTransportPolicy: 'all',
};
/** How long to wait for ICE negotiation before declaring failure */
export const ICE_TIMEOUT_MS = 10_000;

/** Delay between reconnection attempts */
export const RECONNECT_DELAY_MS = 2_000;

/** Maximum ICE restart attempts before giving up */
export const MAX_RECONNECT_ATTEMPTS = 3;
