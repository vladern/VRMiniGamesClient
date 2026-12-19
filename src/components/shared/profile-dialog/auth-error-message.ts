/** Converts authentication errors into user-friendly messages. */
export function authErrorMessage(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('invalid')) {
    return "That username and password don't match. Check them, or create an account.";
  }
  if (lower.includes('exists')) {
    return "That username is taken. Try another one, or sign in if it's yours.";
  }
  if (lower.includes('enter a username') || lower.includes('required')) {
    return 'Fill in both your username and your password.';
  }
  if (lower.includes('unavailable')) {
    return "We can't reach the server. Try again in a moment, or pick a name and play as a guest.";
  }
  return 'Something went wrong. Wait a moment and try again.';
}
