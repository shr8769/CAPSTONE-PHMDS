import { useState, useCallback } from 'react';
import type { ConnectionState } from './types';

/**
 * Valid state transitions. Any transition not listed here is logged as a warning.
 */
const VALID_TRANSITIONS: Record<ConnectionState, ConnectionState[]> = {
  idle:              ['requesting_media'],
  requesting_media:  ['waiting', 'failed'],
  waiting:           ['connecting', 'ended', 'failed'],
  connecting:        ['connected', 'disconnected', 'failed'],
  connected:         ['disconnected', 'reconnecting', 'degraded', 'ended'],
  degraded:          ['connected', 'disconnected', 'reconnecting', 'ended'],
  reconnecting:      ['connecting', 'connected', 'failed', 'ended'],
  disconnected:      ['reconnecting', 'ended', 'failed'],
  ended:             ['idle'],   // Allow reset for a new call
  failed:            ['idle'],   // Allow reset for retry
};

/**
 * useConnectionState — finite state machine for WebRTC connection lifecycle.
 * No boolean spaghetti. One source of truth.
 */
export function useConnectionState() {
  const [state, setState] = useState<ConnectionState>('idle');

  const transition = useCallback((to: ConnectionState) => {
    setState((current) => {
      const allowed = VALID_TRANSITIONS[current];
      if (!allowed || !allowed.includes(to)) {
        console.warn(`[WebRTC State] Invalid transition: ${current} → ${to}`);
        return current;
      }
      console.log(`[WebRTC State] ${current} → ${to}`);
      return to;
    });
  }, []);

  return { state, transition };
}
