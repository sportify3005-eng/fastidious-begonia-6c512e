// Passcode + WebAuthn helpers. Everything stays on-device.
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const randomSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)).buffer);

export async function hashPasscode(code: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  if (crypto.subtle) {
    const key = await crypto.subtle.importKey("raw", enc.encode(code), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 120000, hash: "SHA-256" }, key, 256);
    return hex(bits);
  }
  let h = 5381;
  for (const c of salt + code) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return String(h);
}

export const biometricsAvailable = async () => {
  try {
    return !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.()));
  } catch {
    return false;
  }
};

export async function registerBiometric(): Promise<string | null> {
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "Folio" },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "folio-local", displayName: "Folio" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;
    return cred ? b64(cred.rawId) : null;
  } catch {
    return null;
  }
}

export async function verifyBiometric(id: string): Promise<boolean> {
  try {
    const r = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ id: unb64(id), type: "public-key" }],
        userVerification: "required",
        timeout: 60000,
      },
    });
    return !!r;
  } catch {
    return false;
  }
}
