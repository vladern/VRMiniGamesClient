import { describe, expect, it } from 'vitest';
import { authErrorMessage } from './auth-error-message';

describe('authErrorMessage', () => {
  it('turns auth errors into next steps', () => {
    expect(authErrorMessage('Invalid username or password.')).toBe("That username and password don't match. Check them, or create an account.");
    expect(authErrorMessage('Username already exists.')).toBe("That username is taken. Try another one, or sign in if it's yours.");
    expect(authErrorMessage('Enter a username and password.')).toBe('Fill in both your username and your password.');
    expect(authErrorMessage('Username and password are required.')).toBe('Fill in both your username and your password.');
    expect(authErrorMessage('Server unavailable.')).toBe("We can't reach the server. Try again in a moment, or pick a name and play as a guest.");
    expect(authErrorMessage('boom')).toBe('Something went wrong. Wait a moment and try again.');
  });
});
