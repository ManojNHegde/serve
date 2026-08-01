import { useCallback, useEffect, useState } from 'react';
import { Crown, Loader2, Shield, ShieldOff, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

// Every registered user, with a toggle to grant or revoke admin.
// The database enforces all of this too — the buttons are only the UI half.
export default function AdminPanel({ currentProfile, onClose }) {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState(null);

  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, is_admin, is_owner')
      .order('created_at');

    if (error) setError(error.message);
    else setProfiles(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  const toggleAdmin = async (profile) => {
    setSavingId(profile.id);
    setError(null);

    const { error } = await supabase
      .from('profiles')
      .update({ is_admin: !profile.is_admin })
      .eq('id', profile.id);

    if (error) setError(error.message);
    else await fetchProfiles();

    setSavingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[80vh] w-full max-w-md flex-col rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Admins</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <p className="mb-3 rounded-lg bg-red-100 p-2 text-sm text-red-700">{error}</p>
        )}

        {loading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          </div>
        ) : (
          <ul className="flex-1 space-y-2 overflow-y-auto">
            {profiles.map((profile) => {
              const isSelf = profile.id === currentProfile?.id;

              return (
                <li
                  key={profile.id}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-3"
                >
                  <div className="min-w-0 grow">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {profile.email}
                      {isSelf && <span className="ml-1 text-gray-400">(you)</span>}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-gray-500">
                      {profile.is_owner ? (
                        <>
                          <Crown className="h-3 w-3" /> Owner
                        </>
                      ) : profile.is_admin ? (
                        'Admin'
                      ) : (
                        'Read only'
                      )}
                    </p>
                  </div>

                  {/* Owners are not demotable from the UI at all. */}
                  {!profile.is_owner && (
                    <button
                      onClick={() => toggleAdmin(profile)}
                      disabled={savingId === profile.id}
                      className={`ml-3 flex shrink-0 items-center gap-1 rounded-lg px-3 py-2 text-sm transition-colors disabled:opacity-60 ${
                        profile.is_admin
                          ? 'text-red-600 hover:bg-red-100'
                          : 'text-green-700 hover:bg-green-100'
                      }`}
                    >
                      {savingId === profile.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : profile.is_admin ? (
                        <ShieldOff className="h-4 w-4" />
                      ) : (
                        <Shield className="h-4 w-4" />
                      )}
                      {profile.is_admin ? 'Revoke' : 'Make admin'}
                    </button>
                  )}
                </li>
              );
            })}

            {profiles.length === 0 && (
              <p className="p-4 text-center text-sm text-gray-500">
                Nobody has registered yet.
              </p>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
