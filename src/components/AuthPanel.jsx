import { useState } from 'react';
import { Loader2, Mail, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Magic-link sign in. There is no password and no separate sign-up step:
// an unknown email simply gets an account created for it, with no powers.
// An admin has to grant access from the Admins panel afterwards.
export default function AuthPanel({ onClose }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });

      if (error) throw error;
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Sign in</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {sent ? (
          <div className="py-4 text-center">
            <Mail className="mx-auto mb-3 h-10 w-10 text-blue-500" />
            <p className="text-gray-800">
              We sent a sign-in link to <strong>{email}</strong>.
            </p>
            <p className="mt-2 text-sm text-gray-500">
              Open it on this device and you will be signed in. The link expires
              after an hour.
            </p>
            <button
              onClick={() => {
                setSent(false);
                setEmail('');
              }}
              className="mt-4 text-sm text-blue-600 hover:underline"
            >
              Use a different email
            </button>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-gray-500">
              Enter your email and we will send you a link. No password needed.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col space-y-3">
              <input
                type="email"
                required
                autoFocus
                autoComplete="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-gray-300 p-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />

              {error && (
                <p className="rounded-lg bg-red-100 p-2 text-sm text-red-700">{error}</p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex items-center justify-center rounded-lg bg-blue-500 p-2 px-4 text-white hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
              >
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send magic link
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
