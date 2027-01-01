window.TRACE_SERVER = "";
// Only for a trusted server run by the same project owner.
window.TRACE_REWARDS = false;
window.traceToken = async () => {
  if (!window.TRACE_REWARDS) return;
  const { getAuth } =
    await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js");
  await import("../firebase.js?v=9.9");
  const auth = getAuth();
  await auth.authStateReady();
  return auth.currentUser?.getIdToken();
};
