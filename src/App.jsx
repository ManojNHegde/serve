import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createClient } from '@supabase/supabase-js';
import { CheckSquare, Loader2, Trash2 } from 'lucide-react';

// --- 1. SUPABASE CLIENT SETUP ---
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- 2. MAIN APP COMPONENT ---
export default function App() {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [newName, setNewName] = useState('');
  // *** 1. ADDED NEW STATE FOR THE DATE INPUT ***
  const [newDate, setNewDate] = useState('');

  // --- 3. DATA FETCHING ---
  const fetchPeople = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('people')
        .select('id, name, land_dates');

      if (error) throw error;

      if (data) {
        setPeople(data);
      }
    } catch (err) {
      console.error('Error fetching data:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // --- 4. RUN ONCE ON LOAD ---
  useEffect(() => {
    if (
      SUPABASE_URL === 'YOUR_SUPABASE_URL_HERE' ||
      SUPABASE_ANON_KEY === 'YOUR_SUPABASE_ANON_KEY_HERE'
    ) {
      setError('Please update the Supabase URL and Key in src/App.jsx');
      setLoading(false);
      setPeople([
        { id: 1, name: 'John Doe', land_dates: ['2024-10-20T10:00:00Z'] },
        { id: 2, name: 'Jane Smith', land_dates: ['2024-10-22T11:00:00Z'] },
        { id: 3, name: 'Alice Brown', land_dates: ['2024-10-21T09:00:00Z'] },
      ]);
      return;
    }

    fetchPeople();
  }, [fetchPeople]);

  // --- 5. REALTIME SUBSCRIPTION ---
  useEffect(() => {
    if (
      SUPABASE_URL === 'YOUR_SUPABASE_URL_HERE' ||
      SUPABASE_ANON_KEY === 'YOUR_SUPABASE_ANON_KEY_HERE'
    )
      return;

    const channel = supabase
      .channel('public:people')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'people' },
        (payload) => {
          console.log('Change received!', payload);
          // This is your auto-refresh
          fetchPeople();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPeople]);

  // --- 6. SORTING LOGIC ---
  const sortedPeople = useMemo(() => {
    return [...people].sort((a, b) => {
      const lastDateA =
        a.land_dates && a.land_dates.length > 0
          ? new Date(a.land_dates[a.land_dates.length - 1])
          : new Date(0);
      const lastDateB =
        b.land_dates && b.land_dates.length > 0
          ? new Date(b.land_dates[b.land_dates.length - 1])
          : new Date(0);

      return lastDateA - lastDateB;
    });
  }, [people]);

  // --- 7. UPDATE LOGIC (TICK) ---
  const handleTick = useCallback(async (person) => {
    try {
      const currentDate = new Date().toISOString();
      const updatedDates = [...(person.land_dates || []), currentDate];

      const { error } = await supabase
        .from('people')
        .update({ land_dates: updatedDates })
        .eq('id', person.id);

      if (error) throw error;
    } catch (err) {
      console.error('Error updating person:', err);
      setError(err.message);
    }
  }, []);

  // --- 8. DELETE FUNCTION ---
  const handleDelete = useCallback(async (personId) => {
    if (!window.confirm('Are you sure you want to delete this person?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('people')
        .delete()
        .eq('id', personId);

      if (error) throw error;
    } catch (err) {
      console.error('Error deleting person:', err);
      setError(err.message);
    }
  }, []);

  // --- 9. ADD PERSON FUNCTION (*** UPDATED ***) ---
  const handleAddPerson = useCallback(
    async (e) => {
      e.preventDefault();
      if (newName.trim() === '' || newDate.trim() === '') {
        alert('Please fill in both name and date.');
        return;
      }

      // 1. Validate and parse the date string (dd/mm/yyyy)
      const dateParts = newDate.trim().split('/');
      if (dateParts.length !== 3 || dateParts[0].length !== 2 || dateParts[1].length !== 2 || dateParts[2].length !== 4) {
        alert('Please enter the date in dd/mm/yyyy format.');
        return;
      }

      const day = parseInt(dateParts[0], 10);
      const month = parseInt(dateParts[1], 10); // 1-indexed
      const year = parseInt(dateParts[2], 10);

      // 2. Create a Date object (month is 0-indexed for constructor)
      // We set time to noon to avoid timezone issues near midnight
      const dateObj = new Date(year, month - 1, day, 12, 0, 0);

      // 3. Check if the date is valid (e.g., 31/02/2025)
      if (dateObj.getFullYear() !== year || dateObj.getMonth() !== month - 1 || dateObj.getDate() !== day) {
        alert('Invalid date. Please check the day, month, and year.');
        return;
      }

      // 4. Convert to ISO string for Supabase (timestamptz)
      const isoDateString = dateObj.toISOString();

      try {
        const { error } = await supabase
          .from('people')
          .insert({
            name: newName.trim(),
            land_dates: [isoDateString], // Save it as the first date in the array
          });

        if (error) throw error;

        setNewName('');
        setNewDate(''); // Clear the date field
      } catch (err) {
        console.error('Error adding person:', err);
        setError(err.message);
      }
    },
    [newName, newDate] // 5. Added newDate to dependency array
  );

  // --- 10. FORMAT DATE HELPER ---
  const formatLastDate = (dates) => {
    if (!dates || dates.length === 0) return 'No date';
    const lastDateString = dates[dates.length - 1];
    const lastDate = new Date(lastDateString);
    const day = String(lastDate.getDate()).padStart(2, '0');
    const month = String(lastDate.getMonth() + 1).padStart(2, '0');
    const year = lastDate.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // --- 11. RENDER THE UI (*** UPDATED FORM ***) ---
  return (
    <div className="flex justify-center min-h-screen bg-white font-inter">
      <div className="w-full max-w-md p-4 sm:p-6 md:p-8">
        <h1 className="text-3xl font-bold text-center text-gray-800 mb-6">
          Meal Serve List
        </h1>

        {loading && (
          <div className="flex justify-center items-center p-10">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          </div>
        )}

        {error && (
          <div className="p-4 text-center text-red-700 bg-red-100 rounded-lg">
            <strong>Error:</strong> {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <div className="space-y-4">
              {sortedPeople.map((person) => (
                <div
                  key={person.id}
                  className="flex items-start space-x-4 p-4 bg-white rounded-lg shadow-md border border-gray-200"
                >
                  <button
                    onClick={() => handleTick(person)}
                    className="p-3 text-green-600 rounded-lg hover:bg-green-100 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 transition-colors mt-1"
                    aria-label={`Mark ${person.name} as done`}
                  >
                    <CheckSquare className="w-6 h-6" />
                  </button>

                  <div className="flex-grow">
                    <h2 className="text-xl font-semibold text-gray-900">
                      {person.name}
                    </h2>
                    <p className="text-sm text-gray-500">
                      Last Date: {formatLastDate(person.land_dates)}
                    </p>
                  </div>

                  <button
                    onClick={() => handleDelete(person.id)}
                    className="p-3 text-red-500 rounded-lg hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50 transition-colors mt-1"
                    aria-label={`Delete ${person.name}`}
                  >
                    <Trash2 className="w-6 h-6" />
                  </button>
                </div>
              ))}
            </div>

            {/* --- ADD NEW PERSON FORM (UPDATED) --- */}
            <form
              onSubmit={handleAddPerson}
              className="flex flex-col space-y-3 mt-6 pt-6 border-t"
            >
              <input
                type="text"
                placeholder="Add new person..."
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                placeholder="Last Date (dd/mm/yyyy)"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="p-2 px-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                Add
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}