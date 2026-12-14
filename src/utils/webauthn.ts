function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let str = '';
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64url: string): ArrayBuffer {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes.buffer;
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials !== 'undefined'
  );
}

export async function registerPlatformBiometric(userName: string): Promise<string> {
  if (!isWebAuthnSupported()) {
    throw new Error('Trình duyệt hoặc thiết bị này không hỗ trợ WebAuthn.');
  }

  const challenge = new Uint8Array(32);
  window.crypto.getRandomValues(challenge);
  const userId = new Uint8Array(16);
  window.crypto.getRandomValues(userId);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'Quản lý dinh dưỡng',
        id: window.location.hostname || 'localhost',
      },
      user: {
        id: userId,
        name: userName || 'chinhchu',
        displayName: userName || 'Chính chủ',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },   // ES256
        { alg: -257, type: 'public-key' }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Không thể tạo khóa sinh trắc học.');
  }

  return bufferToBase64Url(credential.rawId);
}

export async function verifyPlatformBiometric(credentialId: string | null): Promise<boolean> {
  if (!isWebAuthnSupported()) {
    throw new Error('Thiết bị không hỗ trợ WebAuthn.');
  }

  const challenge = new Uint8Array(32);
  window.crypto.getRandomValues(challenge);

  const allowCredentials: PublicKeyCredentialDescriptor[] = credentialId
    ? [{ id: base64UrlToBuffer(credentialId), type: 'public-key' }]
    : [];

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: window.location.hostname || 'localhost',
      allowCredentials,
      userVerification: 'required',
      timeout: 60000,
    },
  });

  return Boolean(assertion);
}
