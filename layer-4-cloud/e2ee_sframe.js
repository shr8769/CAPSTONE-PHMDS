/**
 * WebRTC Insertable Streams for End-to-End Encryption (E2EE)
 * 
 * This module uses WebRTC Insertable Streams (SFrame format) to encrypt 
 * video and vitals streams before they are sent over the network.
 * This ensures that even the TURN server or signaling server cannot 
 * read the media stream data.
 * 
 * Target: layer-4-cloud/e2ee_sframe.js
 * Owner: Haseeb
 */

// A simple derived key for E2EE demonstration. 
// In a real system, this would be negotiated via a secure backchannel (e.g., MLS or Signal Protocol).
const SECRET_KEY = new TextEncoder().encode("PHMDS_SECURE_E2EE_KEY_2026_TEST!"); 

export async function generateCryptoKey() {
  const digest = await crypto.subtle.digest("SHA-256", SECRET_KEY);
  return await crypto.subtle.importKey(
    "raw",
    digest,
    "AES-GCM",
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts an outgoing WebRTC stream using Insertable Streams.
 * @param {RTCRtpSender} sender 
 */
export async function setupSenderTransform(sender) {
  if (!sender.createEncodedStreams) {
    console.warn("Insertable streams not supported by this browser.");
    return;
  }
  
  const senderStreams = sender.createEncodedStreams();
  const readableStream = senderStreams.readable;
  const writableStream = senderStreams.writable;
  
  const key = await generateCryptoKey();
  
  const transformStream = new TransformStream({
    async transform(encodedFrame, controller) {
      // Create a 12-byte IV for AES-GCM
      const iv = crypto.getRandomValues(new Uint8Array(12));
      
      const cipherText = await crypto.subtle.encrypt(
        {
          name: "AES-GCM",
          iv: iv
        },
        key,
        encodedFrame.data
      );
      
      // Append IV to the encrypted data so the receiver can decrypt
      const encryptedPayload = new Uint8Array(iv.length + cipherText.byteLength);
      encryptedPayload.set(iv, 0);
      encryptedPayload.set(new Uint8Array(cipherText), iv.length);
      
      encodedFrame.data = encryptedPayload.buffer;
      controller.enqueue(encodedFrame);
    }
  });
  
  readableStream
    .pipeThrough(transformStream)
    .pipeTo(writableStream)
    .catch((e) => console.error("Encryption pipe failed", e));
}

/**
 * Decrypts an incoming WebRTC stream using Insertable Streams.
 * @param {RTCRtpReceiver} receiver 
 */
export async function setupReceiverTransform(receiver) {
  if (!receiver.createEncodedStreams) {
    console.warn("Insertable streams not supported by this browser.");
    return;
  }
  
  const receiverStreams = receiver.createEncodedStreams();
  const readableStream = receiverStreams.readable;
  const writableStream = receiverStreams.writable;
  
  const key = await generateCryptoKey();
  
  const transformStream = new TransformStream({
    async transform(encodedFrame, controller) {
      const data = new Uint8Array(encodedFrame.data);
      
      // Extract the 12-byte IV
      const iv = data.slice(0, 12);
      const cipherText = data.slice(12);
      
      try {
        const plainText = await crypto.subtle.decrypt(
          {
            name: "AES-GCM",
            iv: iv
          },
          key,
          cipherText
        );
        encodedFrame.data = plainText;
        controller.enqueue(encodedFrame);
      } catch (e) {
        console.error("Decryption failed. Frame dropped.", e);
      }
    }
  });
  
  readableStream
    .pipeThrough(transformStream)
    .pipeTo(writableStream)
    .catch((e) => console.error("Decryption pipe failed", e));
}
