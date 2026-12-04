export type AccountType = 'landlord' | 'tenant';

/** Holds the type picked on the sign-up form while a Google/Lovable sign-in redirects away and back. */
export const PENDING_ACCOUNT_TYPE_KEY = 'miftah-pending-account-type';

export function isAccountType(value: unknown): value is AccountType {
  return value === 'landlord' || value === 'tenant';
}

/** Reads the account type stored in a Supabase user's metadata. */
export function readAccountType(metadata: unknown): AccountType | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const value = (metadata as Record<string, unknown>)['account_type'];
  return isAccountType(value) ? value : null;
}

/** Landlords land on the property dashboard; tenants and accounts without a type on the personal page. */
export function accountHome(type: AccountType | null): '/dashboard' | '/profile' {
  return type === 'landlord' ? '/dashboard' : '/profile';
}

/** Set when a sign-in/sign-up starts, so the user lands on their own page once the session arrives (also after an email link or Google redirect). */
export const POST_AUTH_REDIRECT_KEY = 'miftah-post-auth-redirect';

export function markPostAuthRedirect(): void {
  try { localStorage.setItem(POST_AUTH_REDIRECT_KEY, '1'); } catch { /* Without storage the user stays on the page they return to. */ }
}

/** Returns true once if a redirect was requested, and clears it. */
export function takePostAuthRedirect(): boolean {
  try {
    if (localStorage.getItem(POST_AUTH_REDIRECT_KEY) !== '1') return false;
    localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
    return true;
  } catch {
    return false;
  }
}

export function readPendingAccountType(): AccountType | null {
  try {
    const value = localStorage.getItem(PENDING_ACCOUNT_TYPE_KEY);
    return isAccountType(value) ? value : null;
  } catch {
    return null;
  }
}

export function writePendingAccountType(type: AccountType | null): void {
  try {
    if (type) localStorage.setItem(PENDING_ACCOUNT_TYPE_KEY, type);
    else localStorage.removeItem(PENDING_ACCOUNT_TYPE_KEY);
  } catch {
    /* Without storage the user can still pick a type later on the profile page. */
  }
}
