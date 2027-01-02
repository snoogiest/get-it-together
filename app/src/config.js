// Settings that change with where the app is hosted. Invite links start with this address.
export const APP_URL=import.meta.env.VITE_APP_URL||location.origin+location.pathname;
// Ways to sign in that are switched on in Supabase, in the order shown: apple, google, email. None: people stay guests.
export const WAYS=(import.meta.env.VITE_SIGN_IN||'').split(',').filter(w=>['apple','google','email'].includes(w));
// Notifications. Off unless the database has them and the push function is live.
export const PUSH=import.meta.env.VITE_PUSH==='on';
