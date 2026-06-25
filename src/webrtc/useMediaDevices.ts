import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useMediaDevices — manages local camera/mic access.
 *
 * Handles:
 * - getUserMedia request
 * - Permission denied gracefully
 * - Camera not found
 * - Track enable/disable without re-requesting media
 * - Cleanup on unmount
 */
export function useMediaDevices() {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let cancelled = false;

    const constraints = {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: {
        width: { ideal: 640, max: 854 },
        height: { ideal: 480, max: 480 },
        frameRate: { ideal: 24, max: 24 },
        facingMode: "user",
      }
    };

    const requestMedia = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setLocalStream(stream);
      } catch (err: any) {
        if (cancelled) return;
        
        // Audio fallback if video fails
        console.warn("Video constraint failed or denied. Falling back to audio-only.", err);
        try {
          const audioOnlyStream = await navigator.mediaDevices.getUserMedia({ audio: constraints.audio, video: false });
          if (cancelled) {
            audioOnlyStream.getTracks().forEach((t) => t.stop());
            return;
          }
          setIsVideoEnabled(false);
          streamRef.current = audioOnlyStream;
          setLocalStream(audioOnlyStream);
        } catch (audioErr: any) {
          if (cancelled) return;
          if (audioErr.name === 'NotAllowedError') {
            setError('Camera/microphone permission denied. Please allow access in your browser settings.');
          } else if (audioErr.name === 'NotFoundError') {
            setError('No camera or microphone found on this device.');
          } else {
            setError(`Media error: ${audioErr.message}`);
          }
        }
      }
    };

    requestMedia();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const toggleAudio = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setIsAudioEnabled((prev) => !prev);
    }
  }, []);

  const toggleVideo = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = !t.enabled;
      });
      setIsVideoEnabled((prev) => !prev);
    }
  }, []);

  const stopAll = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setLocalStream(null);
    }
  }, []);

  return {
    localStream,
    error,
    isAudioEnabled,
    isVideoEnabled,
    toggleAudio,
    toggleVideo,
    stopAll,
  };
}
