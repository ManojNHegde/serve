import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Download,
  ListPlus,
  Loader2,
  LogIn,
  LogOut,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { supabase, isConfigured } from './lib/supabase';
import { dateInputToISO, lastServedAt, todayInputValue } from './lib/format';
import { exportHistory } from './lib/exportHistory';
import AuthPanel from './components/AuthPanel';
import AdminPanel from './components/AdminPanel';
import ConfirmDialog from './components/ConfirmDialog';
import PersonCard from './components/PersonCard';
import Toast from './components/Toast';

export default function App() {
  // --- 1. STATE -------------------------------------------------
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);

  const [lists, setLists] = useState([]);
  const [activeListId, setActiveListId] = useState(null);
  const [people, setPeople] = useState([]);

  const [loading, setLoading] = useState(true);
  const [fatalError, setFatalError] = useState(null);
  const [toast, setToast] = useState(null);

  const [showAuth, setShowAuth] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [newName, setNewName] = useState('');
  const [newDate, setNewDate] = useState(todayInputValue());
  const [addingPerson, setAddingPerson] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');
  const [addingList, setAddingList] = useState(false);

  const toastTimer = useRef(null);

  // Only admins and owners can write. The database enforces this as well,
  // so hiding the buttons is cosmetic, not the actual protection.
  const canEdit = Boolean(profile?.is_admin || profile?.is_owner);

  const showToast = useCallback((next) => {
    clearTimeout(toastTimer.current);
    setToast(next);
    toastTimer.current = setTimeout(() => setToast(null), next.action ? 8000 : 4000);
  }, []);

  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // --- 2. AUTH SESSION ------------------------------------------
  useEffect(() => {
    if (!isConfigured) return;

    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  // --- 3. PROFILE (ROLE) ----------------------------------------
  useEffect(() => {
    if (!session) {
      setProfile(null);
      return;
    }

    let cancelled = false;

    supabase
      .from('profiles')
      .select('id, email, is_admin, is_owner')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) showToast({ type: 'error', message: error.message });
        else setProfile(data);
      });

    return () => {
      cancelled = true;
    };
  }, [session, showToast]);

  // --- 4. DATA FETCHING -----------------------------------------
  const fetchLists = useCallback(async () => {
    const { data, error } = await supabase
      .from('lists')
      .select('id, title')
      .order('created_at');

    if (error) {
      setFatalError(error.message);
      setLoading(false);
      return;
    }

    setLists(data ?? []);
  }, []);

  const fetchPeople = useCallback(async () => {
    if (!activeListId) {
      setPeople([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('people')
      .select('id, name, land_dates')
      .eq('list_id', activeListId);

    if (error) setFatalError(error.message);
    else setPeople(data ?? []);

    setLoading(false);
  }, [activeListId]);

  useEffect(() => {
    if (!isConfigured) {
      setFatalError(
        'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then restart the dev server.'
      );
      setLoading(false);
      return;
    }

    fetchLists();
  }, [fetchLists]);

  // Keep a valid tab selected as lists are added and removed.
  useEffect(() => {
    if (lists.length === 0) {
      setActiveListId(null);
      setLoading(false);
      return;
    }

    if (!lists.some((list) => list.id === activeListId)) {
      setActiveListId(lists[0].id);
    }
  }, [lists, activeListId]);

  useEffect(() => {
    if (!isConfigured) return;
    fetchPeople();
  }, [fetchPeople]);

  // --- 5. REALTIME SUBSCRIPTION ---------------------------------
  useEffect(() => {
    if (!isConfigured) return;

    const channel = supabase
      .channel('serve-rounds')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'people' },
        () => fetchPeople()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'lists' },
        () => fetchLists()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPeople, fetchLists]);

  // --- 6. SORTING LOGIC -----------------------------------------
  // Whoever served longest ago floats to the top.
  const sortedPeople = useMemo(() => {
    return [...people].sort((a, b) => {
      const lastA = lastServedAt(a.land_dates);
      const lastB = lastServedAt(b.land_dates);
      return new Date(lastA ?? 0) - new Date(lastB ?? 0);
    });
  }, [people]);

  // --- 7. SERVE / UNDO ------------------------------------------
  const setDates = useCallback(async (personId, dates) => {
    const { error } = await supabase
      .from('people')
      .update({ land_dates: dates })
      .eq('id', personId);

    return error;
  }, []);

  const performTick = useCallback(
    async (person, dateValue) => {
      const previous = person.land_dates ?? [];
      const served = dateInputToISO(dateValue) ?? new Date().toISOString();

      // Keep the history in chronological order even when a past date is
      // backfilled, so "last served" stays meaningful.
      const next = [...previous, served].sort((a, b) => new Date(a) - new Date(b));
      const error = await setDates(person.id, next);

      if (error) {
        showToast({ type: 'error', message: error.message });
        return;
      }

      await fetchPeople();

      // Confirmed or not, the tick also stays reversible for a few seconds.
      showToast({
        type: 'success',
        message: `${person.name} marked as served`,
        action: {
          label: 'Undo',
          onClick: async () => {
            const undoError = await setDates(person.id, previous);
            if (undoError) showToast({ type: 'error', message: undoError.message });
            else await fetchPeople();
          },
        },
      });
    },
    [setDates, showToast, fetchPeople]
  );

  const handleTick = useCallback(
    (person) => {
      setConfirm({
        title: `Mark ${person.name} as served?`,
        message: 'This goes into their history and moves them down the queue.',
        confirmLabel: 'Yes, mark served',
        withDate: true,
        onConfirm: (dateValue) => performTick(person, dateValue),
      });
    },
    [performTick]
  );

  // --- 8. DELETE PERSON -----------------------------------------
  const handleDelete = useCallback(
    (person) => {
      setConfirm({
        title: `Remove ${person.name}?`,
        message: 'They and their whole turn history go with them.',
        confirmLabel: 'Remove',
        tone: 'danger',
        onConfirm: async () => {
          const { error } = await supabase.from('people').delete().eq('id', person.id);
          if (error) {
            showToast({ type: 'error', message: error.message });
            return;
          }
          await fetchPeople();
          showToast({ type: 'success', message: `${person.name} removed` });
        },
      });
    },
    [showToast, fetchPeople]
  );

  // --- 9. ADD PERSON --------------------------------------------
  const handleAddPerson = useCallback(
    async (e) => {
      e.preventDefault();

      if (newName.trim() === '') return;

      // An empty date is allowed: that person has simply never served,
      // which puts them at the front of the queue.
      let lastDates = [];
      if (newDate) {
        const iso = dateInputToISO(newDate);
        if (!iso) {
          showToast({ type: 'error', message: 'That date is not valid.' });
          return;
        }
        lastDates = [iso];
      }

      const { error } = await supabase.from('people').insert({
        name: newName.trim(),
        land_dates: lastDates,
        list_id: activeListId,
      });

      if (error) {
        showToast({ type: 'error', message: error.message });
        return;
      }

      setNewName('');
      setNewDate(todayInputValue());
      setAddingPerson(false);
      await fetchPeople();
    },
    [newName, newDate, activeListId, showToast, fetchPeople]
  );

  // --- 10. LIST MANAGEMENT --------------------------------------
  const handleAddList = useCallback(
    async (e) => {
      e.preventDefault();
      if (newListTitle.trim() === '') return;

      const { data, error } = await supabase
        .from('lists')
        .insert({ title: newListTitle.trim() })
        .select('id')
        .single();

      if (error) {
        showToast({ type: 'error', message: error.message });
        return;
      }

      setNewListTitle('');
      setAddingList(false);

      // Refetch rather than waiting on the realtime subscription, so the
      // new tab appears immediately even if realtime is not delivering.
      await fetchLists();
      if (data) setActiveListId(data.id);
    },
    [newListTitle, showToast, fetchLists]
  );

  const handleDeleteList = useCallback(
    (list) => {
      setConfirm({
        title: `Delete "${list.title}"?`,
        message: 'Everyone in this list is deleted with it. This cannot be undone.',
        confirmLabel: 'Delete list',
        tone: 'danger',
        onConfirm: async () => {
          const { error } = await supabase.from('lists').delete().eq('id', list.id);
          if (error) {
            showToast({ type: 'error', message: error.message });
            return;
          }
          await fetchLists();
          showToast({ type: 'success', message: `"${list.title}" deleted` });
        },
      });
    },
    [showToast, fetchLists]
  );

  // --- 11. EXPORT -----------------------------------------------
  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      const sheetCount = await exportHistory();
      showToast({
        type: 'success',
        message: `Exported ${sheetCount} ${sheetCount === 1 ? 'list' : 'lists'} to Excel`,
      });
    } catch (err) {
      showToast({ type: 'error', message: err.message });
    } finally {
      setExporting(false);
    }
  }, [showToast]);

  const activeList = lists.find((list) => list.id === activeListId);

  // --- 12. RENDER -----------------------------------------------
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <h1 className="flex items-center gap-2 text-lg font-bold">
            <Users className="h-5 w-5 text-blue-600" />
            pali
          </h1>

          <div className="flex items-center gap-1">
            {lists.length > 0 && (
              <button
                onClick={handleExport}
                disabled={exporting}
                className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
                title="Download history as Excel"
                aria-label="Download history as Excel"
              >
                {exporting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Download className="h-5 w-5" />
                )}
              </button>
            )}

            {canEdit && (
              <button
                onClick={() => setShowAdmin(true)}
                className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                title="Manage admins"
                aria-label="Manage admins"
              >
                <Shield className="h-5 w-5" />
              </button>
            )}

            {session ? (
              <button
                onClick={() => supabase.auth.signOut()}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            ) : (
              <button
                onClick={() => setShowAuth(true)}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
              >
                <LogIn className="h-4 w-4" />
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-6">
        {/* Signed in but not yet granted edit rights */}
        {session && profile && !canEdit && (
          <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
            Signed in as <strong>{profile.email}</strong>. An admin needs to grant
            you edit access before you can change anything.
          </div>
        )}

        {fatalError && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <strong>Something went wrong:</strong> {fatalError}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center p-16">
            <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
          </div>
        ) : (
          <>
            {/* List switcher — only worth showing once there is a choice */}
            {lists.length > 1 && (
              <div className="mb-5 -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {lists.map((list) => (
                  <button
                    key={list.id}
                    onClick={() => setActiveListId(list.id)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      list.id === activeListId
                        ? 'bg-gray-900 text-white'
                        : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {list.title}
                  </button>
                ))}
              </div>
            )}

            {/* Active list heading */}
            {activeList && (
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-2xl font-bold">{activeList.title}</h2>
                  <p className="text-sm text-gray-500">
                    {people.length} {people.length === 1 ? 'person' : 'people'}
                  </p>
                </div>

                {canEdit && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => setAddingList(true)}
                      className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                      title="New list"
                      aria-label="New list"
                    >
                      <ListPlus className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDeleteList(activeList)}
                      className="rounded-lg p-2 text-gray-300 transition-colors hover:bg-red-50 hover:text-red-600"
                      title="Delete this list"
                      aria-label="Delete this list"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* New list form */}
            {canEdit && addingList && (
              <form onSubmit={handleAddList} className="mb-5 flex items-center gap-2">
                <input
                  autoFocus
                  type="text"
                  placeholder="New list name..."
                  value={newListTitle}
                  onChange={(e) => setNewListTitle(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingList(false);
                    setNewListTitle('');
                  }}
                  className="shrink-0 rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  aria-label="Cancel"
                >
                  <X className="h-5 w-5" />
                </button>
              </form>
            )}

            {/* No lists at all */}
            {lists.length === 0 && !addingList && (
              <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
                <Users className="mx-auto mb-3 h-8 w-8 text-gray-300" />
                <p className="font-medium text-gray-700">No lists yet</p>
                <p className="mt-1 text-sm text-gray-500">
                  {canEdit
                    ? 'Create your first rotation to get started.'
                    : 'An admin needs to create one.'}
                </p>
                {canEdit && (
                  <button
                    onClick={() => setAddingList(true)}
                    className="mx-auto mt-4 flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    New list
                  </button>
                )}
              </div>
            )}

            {/* The queue */}
            {activeList && (
              <div className="space-y-2.5">
                {sortedPeople.map((person, index) => (
                  <PersonCard
                    key={person.id}
                    person={person}
                    position={index + 1}
                    canEdit={canEdit}
                    onTick={handleTick}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}

            {/* Empty list */}
            {activeList && sortedPeople.length === 0 && (
              <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
                <p className="font-medium text-gray-700">Nobody in this list</p>
                <p className="mt-1 text-sm text-gray-500">
                  {canEdit
                    ? 'Add the people who take turns.'
                    : 'An admin needs to add people.'}
                </p>
              </div>
            )}

            {/* --- ADD NEW PERSON --- */}
            {canEdit && activeList && (
              <div className="mt-5">
                {addingPerson ? (
                  <form
                    onSubmit={handleAddPerson}
                    className="space-y-3 rounded-xl border border-gray-200 bg-white p-4"
                  >
                    <input
                      autoFocus
                      type="text"
                      placeholder="Name"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />

                    <label className="block">
                      <span className="mb-1 block text-sm text-gray-500">
                        Last served on — leave empty if they never have
                      </span>
                      <input
                        type="date"
                        value={newDate}
                        onChange={(e) => setNewDate(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                      />
                    </label>

                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="grow rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
                      >
                        Add person
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAddingPerson(false);
                          setNewName('');
                          setNewDate(todayInputValue());
                        }}
                        className="rounded-lg px-4 py-2 text-gray-500 hover:bg-gray-100"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    onClick={() => setAddingPerson(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-gray-300 bg-white py-3 font-medium text-gray-500 transition-colors hover:border-blue-400 hover:text-blue-600"
                  >
                    <UserPlus className="h-4 w-4" />
                    Add person
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          tone={confirm.tone}
          withDate={confirm.withDate}
          onConfirm={(dateValue) => {
            setConfirm(null);
            confirm.onConfirm(dateValue);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}

      {showAuth && <AuthPanel onClose={() => setShowAuth(false)} />}
      {showAdmin && (
        <AdminPanel currentProfile={profile} onClose={() => setShowAdmin(false)} />
      )}
      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
