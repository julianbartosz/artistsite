'use client';
import { useEffect, useState } from 'react';
import { getSession, signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { parseInternalPath } from '@/lib/utils';

export function safeCallbackUrl(raw: string | null | undefined): string {
  if (!raw) {
    return '/account';
  }

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return '/account';
  }

  const parsed = parseInternalPath(decoded);
  if (!parsed) {
    return '/account';
  }

  // next-auth reloads instead of navigating when the redirect URL carries a fragment.
  return `${parsed.pathname}${parsed.search}`;
}

export function destinationAfterSignIn(requested: string, isAdmin: boolean): string {
  if (requested !== '/account') {
    return requested;
  }

  return isAdmin ? '/admin' : '/account';
}

type SessionShape = Awaited<ReturnType<typeof getSession>>;

async function readSessionFromApi(): Promise<SessionShape> {
  try {
    const response = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.user ? data : null;
  } catch {
    return null;
  }
}

export async function waitForClientSession(maxAttempts = 20, delayMs = 200): Promise<SessionShape> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const session = (await getSession()) ?? (await readSessionFromApi());
    if (session?.user) {
      return session;
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return null;
}

export function authErrorMessage(errorCode: string | null | undefined): string {
  if (!errorCode) return '';
  switch (errorCode) {
    case 'CredentialsSignin':
      return 'Invalid email or password. Please try again.';
    case 'OAuthAccountNotLinked':
      return 'This email is already registered with another sign-in method.';
    case 'AccessDenied':
      return 'Sign-in was cancelled or denied.';
    default:
      return 'Unable to sign in. Please try again.';
  }
}

export default function SignInForm({
  callbackUrlParam,
  errorParam = null,
  initialEmail = '',
  googleEnabled = false,
}: {
  callbackUrlParam: string | null;
  errorParam?: string | null;
  initialEmail?: string;
  googleEnabled?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail.trim());
  const [password, setPassword] = useState('');
  const [error, setError] = useState(() => authErrorMessage(errorParam));
  const [isLoading, setIsLoading] = useState(false);
  const requestedCallbackUrl = safeCallbackUrl(callbackUrlParam);
  // Route default sign-ins through /account?from=signin so admins redirect straight to /admin server-side.
  const signInCallbackUrl = requestedCallbackUrl === '/account' ? '/account?from=signin' : requestedCallbackUrl;

  useEffect(() => {
    setError(authErrorMessage(errorParam));
  }, [errorParam]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const normalizedEmail = email.trim().toLowerCase();

    try {
      // Automatically route new visitors with no existing account straight into account creation.
      const lookup = await fetch('/api/auth/check-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail }),
      }).catch(() => null);

      if (lookup?.ok) {
        const lookupData = await lookup.json().catch(() => null);
        if (lookupData && lookupData.exists === false) {
          const params = new URLSearchParams({
            email: normalizedEmail,
            callbackUrl: requestedCallbackUrl,
            from: 'signin',
          });
          setIsLoading(false);
          router.push(`/auth/signup?${params.toString()}`);
          return;
        }
      }

      if (!password) {
        setError('Please enter your password to sign in.');
        setIsLoading(false);
        return;
      }

      // Full-page redirect avoids CSRF cookie races from client-side fetch sign-in.
      await signIn('credentials', {
        email: normalizedEmail,
        password,
        callbackUrl: signInCallbackUrl,
        redirect: true,
      });
    } catch {
      setError('An error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = () => {
    signIn('google', { callbackUrl: signInCallbackUrl });
  };

  return (
    <div className="min-h-screen bg-surface-muted flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
          Sign in to your account
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          New here?{' '}
          <Link
            href={`/auth/signup?callbackUrl=${encodeURIComponent(requestedCallbackUrl)}`}
            className="form-link"
          >
            Create an account
          </Link>
          {' '}or enter your email below to get started.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-surface py-8 px-4 shadow sm:rounded-lg sm:px-10">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Email address
              </label>
              <div className="mt-1">
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-input placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <div className="mt-1">
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-input placeholder-gray-400 focus:outline-none focus:ring-primary focus:border-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="text-sm">
                <Link href="/auth/forgot" className="font-medium text-gray-900 hover:text-gray-700">
                  Forgot your password?
                </Link>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full py-2 px-4 shadow-sm text-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50"
              >
                {isLoading ? 'Signing in...' : 'Sign in'}
              </button>
            </div>
          </form>

          {googleEnabled && (
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-surface text-gray-500">Or continue with</span>
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex justify-center py-2 px-4 border border-gray-300 rounded-button shadow-sm bg-surface text-sm font-medium text-gray-500 hover:bg-gray-50"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  <span className="ml-2">Sign in with Google</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
