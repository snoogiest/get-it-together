// Settings that change with where the app is hosted. Invite links start with this address.
export const APP_URL=import.meta.env.VITE_APP_URL||location.origin+location.pathname+location.search;
