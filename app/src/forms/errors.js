// Error wording. e.user is set for messages written for people, here or in the database rules.
// The codes are Supabase's, from signing in.
const CODES={
  manual_linking_disabled:"That way of signing in isn't switched on yet.",provider_disabled:"That way of signing in isn't switched on yet.",email_provider_disabled:"That way of signing in isn't switched on yet.",
  otp_expired:'That code is wrong or has expired. Check it, or send a new one.',otp_disabled:'No account uses that email. Check it, or go back and create one.',
  access_denied:'Sign-in was cancelled.',over_email_send_rate_limit:'Too many emails sent. Wait a few minutes and try again.',over_request_rate_limit:'Too many tries. Wait a few minutes and try again.',
  email_address_invalid:"That email doesn't look right.",validation_failed:"That email doesn't look right."};
export const why=e=>e?.user||CODES[e?.code]||"That didn't save. Check your connection and try again.";
