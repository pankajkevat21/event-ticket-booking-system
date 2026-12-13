import React, { useState, useEffect } from 'react';
import {
  Ticket,
  Calendar,
  MapPin,
  Search,
  Plus,
  Edit3,
  Trash2,
  LogOut,
  Users,
  CheckCircle2,
  XCircle,
  Sparkles,
  Filter,
} from 'lucide-react';
import { authAPI, eventsAPI, bookingsAPI } from './api';

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', role: 'user' });
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('events'); // 'events' | 'bookings' | 'admin'
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  // Search Filters
  const [filters, setFilters] = useState({
    name: '',
    venue: '',
    category: '',
    min_price: '',
    max_price: '',
  });

  // Booking Modal State
  const [bookingEvent, setBookingEvent] = useState(null);
  const [ticketCount, setTicketCount] = useState(1);

  // Admin Event Form Modal
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState({
    event_code: '',
    name: '',
    venue: '',
    category: 'concert',
    date_time: '',
    ticket_price: '',
    seats_available: '',
  });

  // Admin Add Seats Modal
  const [seatModalEvent, setSeatModalEvent] = useState(null);
  const [seatsToAdd, setSeatsToAdd] = useState(20);

  const showNotification = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (user) {
      fetchEvents();
      fetchBookings();
    }
  }, [user]);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const res = await eventsAPI.getUpcoming();
      setEvents(res.data);
    } catch (err) {
      showNotification(err.response?.data?.detail || 'Failed to fetch events', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchBookings = async () => {
    try {
      const res = await bookingsAPI.getMyBookings();
      setBookings(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (authMode === 'register') {
        await authAPI.register(authForm);
        showNotification('Registration successful! Logging you in...');
      }
      const res = await authAPI.login({
        email: authForm.email,
        password: authForm.password,
      });
      localStorage.setItem('token', res.data.access_token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      setUser(res.data.user);
    } catch (err) {
      setAuthError(err.response?.data?.detail || 'Authentication failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setEvents([]);
    setBookings([]);
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '') params[k] = v;
      });
      const res = Object.keys(params).length
        ? await eventsAPI.search(params)
        : await eventsAPI.getUpcoming();
      setEvents(res.data);
    } catch (err) {
      showNotification('Search failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const resetFilters = () => {
    setFilters({ name: '', venue: '', category: '', min_price: '', max_price: '' });
    fetchEvents();
  };

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    try {
      await eventsAPI.book(bookingEvent.id, Number(ticketCount));
      showNotification(`Booked ${ticketCount} ticket(s) for ${bookingEvent.name}!`);
      setBookingEvent(null);
      setTicketCount(1);
      fetchEvents();
      fetchBookings();
    } catch (err) {
      showNotification(err.response?.data?.detail || 'Booking failed', 'error');
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await bookingsAPI.cancel(bookingId);
      showNotification('Booking cancelled and seats restored.');
      fetchEvents();
      fetchBookings();
    } catch (err) {
      showNotification(err.response?.data?.detail || 'Cancellation failed', 'error');
    }
  };

  const openCreateEvent = () => {
    setEditingEvent(null);
    setEventForm({
      event_code: '',
      name: '',
      venue: '',
      category: 'concert',
      date_time: '',
      ticket_price: '',
      seats_available: '',
    });
    setShowEventForm(true);
  };

  const openEditEvent = (ev) => {
    setEditingEvent(ev);
    const localDt = new Date(ev.date_time).toISOString().slice(0, 16);
    setEventForm({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      date_time: localDt,
      ticket_price: ev.ticket_price,
      seats_available: ev.seats_available,
    });
    setShowEventForm(true);
  };

  const handleEventFormSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...eventForm,
        date_time: new Date(eventForm.date_time).toISOString(),
        ticket_price: Number(eventForm.ticket_price),
        seats_available: Number(eventForm.seats_available),
      };
      if (editingEvent) {
        await eventsAPI.update(editingEvent.id, payload);
        showNotification('Event updated successfully!');
      } else {
        await eventsAPI.create(payload);
        showNotification('Event created successfully!');
      }
      setShowEventForm(false);
      fetchEvents();
    } catch (err) {
      showNotification(err.response?.data?.detail || 'Failed to save event', 'error');
    }
  };

  const handleDeleteEvent = async (id) => {
    if (!window.confirm('Are you sure you want to delete this event?')) return;
    try {
      await eventsAPI.remove(id);
      showNotification('Event deleted.');
      fetchEvents();
    } catch (err) {
      showNotification(err.response?.data?.detail || 'Delete failed', 'error');
    }
  };

  const handleAddSeatsSubmit = async (e) => {
    e.preventDefault();
    try {
      await eventsAPI.addSeats(seatModalEvent.id, Number(seatsToAdd));
      showNotification(`Added ${seatsToAdd} seats to ${seatModalEvent.name}`);
      setSeatModalEvent(null);
      fetchEvents();
    } catch (err) {
      showNotification(err.response?.data?.detail || 'Failed to add seats', 'error');
    }
  };

  // ==================== AUTH SCREEN ====================
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 flex items-center justify-center p-4">
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl max-w-md w-full p-8">
          <div className="flex items-center justify-center gap-2 text-indigo-600 mb-2">
            <Ticket className="w-8 h-8" />
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">TicketCraft</span>
          </div>
          <p className="text-center text-slate-500 text-sm mb-6">
            Discover, book & manage live experiences seamlessly
          </p>

          <div className="flex bg-slate-100 p-1 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                authMode === 'login' ? 'bg-white text-indigo-600 shadow' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition ${
                authMode === 'register' ? 'bg-white text-indigo-600 shadow' : 'text-slate-600'
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={authForm.name}
                  onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  placeholder="Pankaj Kewat"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Email Address</label>
              <input
                type="email"
                required
                value={authForm.email}
                onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
              />
            </div>

            {authMode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Account Role</label>
                <select
                  value={authForm.role}
                  onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 outline-none text-sm bg-white"
                >
                  <option value="user">Attendee (Standard User)</option>
                  <option value="admin">Event Organizer (Admin)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-lg shadow-indigo-500/30 transition cursor-pointer"
            >
              {authMode === 'login' ? 'Sign In' : 'Register & Continue'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==================== MAIN APP ====================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'
          }`}
        >
          {toast.type === 'error' ? <XCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          {toast.message}
        </div>
      )}

      {/* Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-indigo-600 text-white p-2 rounded-xl">
              <Ticket className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-xl tracking-tight">TicketCraft</span>
            <span className="ml-2 text-xs px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold uppercase">
              {user.role}
            </span>
          </div>

          <nav className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('events')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                activeTab === 'events' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Upcoming Events
            </button>
            <button
              onClick={() => setActiveTab('bookings')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                activeTab === 'bookings' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              My Bookings ({bookings.filter((b) => b.status === 'confirmed').length})
            </button>
            {user.role === 'admin' && (
              <button
                onClick={openCreateEvent}
                className="ml-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer"
              >
                <Plus className="w-4 h-4" /> New Event
              </button>
            )}
            <div className="h-6 w-px bg-slate-200 mx-2" />
            <span className="text-sm font-medium text-slate-700 hidden sm:inline">{user.name}</span>
            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* ==================== TAB 1: UPCOMING EVENTS ==================== */}
        {activeTab === 'events' && (
          <>
            {/* Search & Filter Panel */}
            <form
              onSubmit={handleSearch}
              className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 mb-8"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-3">
                <Filter className="w-4 h-4 text-indigo-600" /> Search & Filter Events
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <input
                  type="text"
                  placeholder="Event name..."
                  value={filters.name}
                  onChange={(e) => setFilters({ ...filters, name: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <input
                  type="text"
                  placeholder="Venue / City..."
                  value={filters.venue}
                  onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <select
                  value={filters.category}
                  onChange={(e) => setFilters({ ...filters, category: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                >
                  <option value="">All Categories</option>
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="Min Price (₹)"
                  value={filters.min_price}
                  onChange={(e) => setFilters({ ...filters, min_price: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Max Price (₹)"
                  value={filters.max_price}
                  onChange={(e) => setFilters({ ...filters, max_price: e.target.value })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl px-4 py-2 transition cursor-pointer"
                  >
                    <Search className="w-4 h-4" /> Search
                  </button>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl border border-slate-300 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </form>

            {/* Events Grid */}
            {loading ? (
              <div className="text-center py-16 text-slate-500">Loading events...</div>
            ) : events.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
                <Sparkles className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                <p className="text-slate-600 font-medium">No upcoming events found.</p>
                {user.role === 'admin' && (
                  <button
                    onClick={openCreateEvent}
                    className="mt-4 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl"
                  >
                    Create First Event
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {events.map((ev) => {
                  const isPast = new Date(ev.date_time) <= new Date();
                  const isSoldOut = ev.seats_available <= 0;
                  const disabled = isPast || isSoldOut;

                  return (
                    <div
                      key={ev.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between overflow-hidden"
                    >
                      <div className="p-6">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                            {ev.category}
                          </span>
                          <span className="text-xs font-mono text-slate-400">{ev.event_code}</span>
                        </div>

                        <h3 className="text-lg font-bold text-slate-900 mb-3">{ev.name}</h3>

                        <div className="space-y-2 text-sm text-slate-600">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-slate-400" />
                            <span>{ev.venue}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-slate-400" />
                            <span>{new Date(ev.date_time).toLocaleString()}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Users className="w-4 h-4 text-slate-400" />
                            <span
                              className={
                                isSoldOut ? 'text-red-600 font-semibold' : 'text-emerald-700 font-medium'
                              }
                            >
                              {isSoldOut ? 'Sold Out' : `${ev.seats_available} seats available`}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <span className="text-xs text-slate-500 block">Price / ticket</span>
                          <span className="text-lg font-extrabold text-slate-900">₹{ev.ticket_price}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          {user.role === 'admin' && (
                            <>
                              <button
                                onClick={() => {
                                  setSeatModalEvent(ev);
                                  setSeatsToAdd(20);
                                }}
                                title="Add Seats"
                                className="p-2 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => openEditEvent(ev)}
                                title="Edit Event"
                                className="p-2 text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteEvent(ev.id)}
                                title="Delete Event"
                                className="p-2 text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          <button
                            disabled={disabled}
                            onClick={() => {
                              setBookingEvent(ev);
                              setTicketCount(1);
                            }}
                            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                              disabled
                                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                : 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                            }`}
                          >
                            {isPast ? 'Ended' : isSoldOut ? 'Sold Out' : 'Book'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ==================== TAB 2: MY BOOKINGS ==================== */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900 mb-4">My Ticket Bookings</h2>
            {bookings.length === 0 ? (
              <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
                You haven&apos;t booked any tickets yet.
              </div>
            ) : (
              bookings.map((bk) => {
                const eventStarted = bk.event ? new Date(bk.event.date_time) <= new Date() : true;
                const canCancel = bk.status === 'confirmed' && !eventStarted;

                return (
                  <div
                    key={bk.id}
                    className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2.5 mb-1">
                        <span className="font-bold text-lg text-slate-900">
                          {bk.event?.name || `Event #${bk.event_id}`}
                        </span>
                        <span
                          className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            bk.status === 'confirmed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {bk.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">
                        Venue: <strong>{bk.event?.venue}</strong> • Event Date:{' '}
                        {bk.event ? new Date(bk.event.date_time).toLocaleString() : 'N/A'}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Booked on {new Date(bk.booked_at).toLocaleString()} • {bk.tickets} Ticket(s) • Total:{' '}
                        <strong className="text-slate-700">₹{bk.total_price}</strong>
                      </p>
                    </div>

                    {canCancel && (
                      <button
                        onClick={() => handleCancelBooking(bk.id)}
                        className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-sm rounded-xl border border-red-200 transition cursor-pointer self-start sm:self-center"
                      >
                        Cancel Booking
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>

      {/* ==================== MODAL: BOOK TICKETS ==================== */}
      {bookingEvent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-40">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Book Tickets</h3>
            <p className="text-sm text-slate-500 mb-4">{bookingEvent.name}</p>

            <form onSubmit={handleBookSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Number of Tickets (Max {bookingEvent.seats_available})
                </label>
                <input
                  type="number"
                  min={1}
                  max={bookingEvent.seats_available}
                  required
                  value={ticketCount}
                  onChange={(e) => setTicketCount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="p-3 bg-indigo-50 rounded-xl flex justify-between items-center">
                <span className="text-sm text-indigo-900 font-medium">Total Payable</span>
                <span className="text-lg font-extrabold text-indigo-700">
                  ₹{(bookingEvent.ticket_price * Number(ticketCount || 0)).toFixed(2)}
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingEvent(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADMIN CREATE/EDIT EVENT ==================== */}
      {showEventForm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-40">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              {editingEvent ? 'Edit Event' : 'Create New Event'}
            </h3>

            <form onSubmit={handleEventFormSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Event Code</label>
                <input
                  type="text"
                  required
                  placeholder="EVT-2026"
                  value={eventForm.event_code}
                  onChange={(e) => setEventForm({ ...eventForm, event_code: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Category</label>
                <select
                  value={eventForm.category}
                  onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Event Name</label>
                <input
                  type="text"
                  required
                  placeholder="Arijit Singh Live in Concert"
                  value={eventForm.name}
                  onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Venue</label>
                <input
                  type="text"
                  required
                  placeholder="Nehru Stadium, Indore"
                  value={eventForm.venue}
                  onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  required
                  value={eventForm.date_time}
                  onChange={(e) => setEventForm({ ...eventForm, date_time: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Ticket Price (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={eventForm.ticket_price}
                  onChange={(e) => setEventForm({ ...eventForm, ticket_price: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Seats Available</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={eventForm.seats_available}
                  onChange={(e) => setEventForm({ ...eventForm, seats_available: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEventForm(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  {editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: ADMIN ADD SEATS ==================== */}
      {seatModalEvent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-40">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Add Seats</h3>
            <p className="text-sm text-slate-500 mb-4">{seatModalEvent.name}</p>
            <form onSubmit={handleAddSeatsSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Additional Seats
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={seatsToAdd}
                  onChange={(e) => setSeatsToAdd(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSeatModalEvent(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  Add Seats
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
