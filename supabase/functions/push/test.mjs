// Checks the encryption against the worked example in RFC 8291, and the signature.   Run: node supabase/functions/push/test.mjs
import { b64, bytes, encrypt, fit, newKey, signer } from './webpush.js';
let bad = 0; const ok = (what, v) => { console.log((v ? 'ok   ' : 'FAIL ') + what); if (!v) bad++ };
const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', raw = bytes(pub), jwk = { kty: 'EC', crv: 'P-256', x: b64(raw.slice(1, 33)), y: b64(raw.slice(33)) }, kind = { name: 'ECDH', namedCurve: 'P-256' };
const pair = { publicKey: await crypto.subtle.importKey('jwk', jwk, kind, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, kind, true, ['deriveBits']) };
const out = await encrypt('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, pair, bytes('DGv6ra1nlYgDCS1FRnbzlw'));
ok('encrypts like the standard', b64(out) === 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
const k = await newKey(), head = await (await signer(k.vapid, 'https://example.com/'))('https://fcm.googleapis.com/fcm/send/x'), [, t, kk] = head.match(/^vapid t=(.+), k=(.+)$/), [h, c, s] = t.split('.');
ok('names the key', kk === k.pub); ok('is for that push service', JSON.parse(atob(c)).aud === 'https://fcm.googleapis.com');
ok('signature holds', await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('raw', bytes(k.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), bytes(s), new TextEncoder().encode(h + '.' + c)));
ok('long messages are shortened to fit', new TextEncoder().encode(JSON.stringify(fit('😀"\n'.repeat(2000), 2800))).length < 2820 && fit('hi', 9) === 'hi');
process.exit(bad ? 1 : 0);
