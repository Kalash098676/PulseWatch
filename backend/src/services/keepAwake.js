// Free Render services sleep after 15 minutes without a visitor, and a sleeping
// monitor notices nothing. A request to our own public address counts as a visit.
const EVERY_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 30_000;

// Does nothing without a public address, for example on your own computer.
export function startKeepAwake(publicUrl) {
  if (!publicUrl) return null;
  const visit = async () => {
    try {
      const response = await fetch(`${publicUrl}/api/health`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      await response.text();
      if (!response.ok) console.error(`Keep-awake request got status ${response.status}.`);
    } catch (err) {
      console.error(`Keep-awake request failed: ${err.message}`);
    }
  };
  console.log('Keep-awake is on.');
  return setInterval(visit, EVERY_MS);
}
