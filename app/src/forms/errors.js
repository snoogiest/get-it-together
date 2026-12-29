// Error wording.
export const why=e=>e?.code==='invalid_argument'||e?.code==='not_granted'?"You can view this but not save. Ask the person who invited you to make you an Editor.":e?.code==='quota_exceeded'?'Storage is full. Delete old entries or photos first.':e?.user||"That didn't save. Check your connection and try again.";
