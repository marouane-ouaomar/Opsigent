import { FirebaseError } from 'firebase/app';

/** Safe, user-facing messages. Never echo raw SDK errors or request content. */
export function friendlyError(e: unknown): string {
  if (e instanceof FirebaseError) {
    switch (e.code) {
      case 'permission-denied': return 'You don’t have permission to do that. Ask an administrator if you need access.';
      case 'unauthenticated': return 'Your session has expired. Sign in again.';
      case 'unavailable': return 'You appear to be offline or the service is unreachable. Try again when you’re connected.';
      case 'failed-precondition': return 'This query needs a database index that hasn’t been deployed yet. See the README (deploy Firestore indexes).';
      case 'not-found': return 'That item no longer exists.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found': return 'Email or password is incorrect.';
      case 'auth/email-already-in-use': return 'An account with this email already exists. Sign in instead.';
      case 'auth/weak-password': return 'Choose a stronger password (at least 8 characters).';
      case 'auth/too-many-requests': return 'Too many attempts. Wait a moment and try again.';
      case 'auth/network-request-failed': return 'Network error. Check your connection.';
      case 'auth/popup-closed-by-user': return 'Sign-in was cancelled.';
      case 'auth/invalid-email': return 'Enter a valid email address.';
      default: return 'Something went wrong. Try again.';
    }
  }
  return e instanceof Error && e.message && !/firebase|firestore/i.test(e.message) ? e.message : 'Something went wrong. Try again.';
}
export const isPermissionDenied = (e: unknown) => e instanceof FirebaseError && e.code === 'permission-denied';
