// Web push with nothing but built-in cryptography: encrypts a message for one device (RFC 8291) and signs who it is from (RFC 8292).
const text = new TextEncoder(), P256 = { name: 'ECDH', namedCurve: 'P-256' };
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
export const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const join = (...l) => { const r = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length } return r };
const derive = async (secret, salt, info, size) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']), size * 8));

// pair and salt are only given by the test. Otherwise both are new for every message.
export async function encrypt(message, { p256dh, auth }, pair, salt = crypto.getRandomValues(new Uint8Array(16))) {
  pair ??= await crypto.subtle.generateKey(P256, true, ['deriveBits']);
  const theirs = bytes(p256dh), ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, P256, false, []) }, pair.privateKey, 256));
  const secret = await derive(shared, bytes(auth), join(text.encode('WebPush: info\0'), theirs, ours), 32);
  const key = await crypto.subtle.importKey('raw', await derive(secret, salt, text.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const body = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await derive(secret, salt, text.encode('Content-Encoding: nonce\0'), 12) }, key, join(text.encode(message), new Uint8Array([2])));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), ours, new Uint8Array(body));
}

export async function newKey() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { vapid: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64(await crypto.subtle.exportKey('raw', pair.publicKey)) };
}

// Answers with who is sending, for one push service. about: a web address where the push service can find us.
export async function signer(vapid, about) {
  const key = await crypto.subtle.importKey('jwk', vapid, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), pub = b64(join(new Uint8Array([4]), bytes(vapid.x), bytes(vapid.y))), made = {};
  const part = v => b64(text.encode(JSON.stringify(v)));
  return endpoint => made[new URL(endpoint).origin] ??= (async () => {
    const t = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: about });
    return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(t)))}, k=${pub}`;
  })();
}

// Shortens to what fits in one message, without cutting a character in half.
export function fit(s, max) { let n = 0, out = ''; for (const c of s) { n += text.encode(JSON.stringify(c)).length - 2; if (n > max) return out + '…'; out += c } return out }
