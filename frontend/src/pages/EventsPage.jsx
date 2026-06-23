import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', location: '', start_time: '' });
  const [submitting, setSubmitting] = useState(false);

  async function loadEvents() {
    setLoading(true);
    try {
      const data = await api.get('/api/events');
      setEvents(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/api/events', form);
      setForm({ title: '', description: '', location: '', start_time: '' });
      setShowForm(false);
      await loadEvents();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRsvp(eventId, status) {
    try {
      await api.post(`/api/events/${eventId}/rsvp`, { status });
      await loadEvents();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Upcoming Events</h2>
        <button className="primary-btn" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ New Event'}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {showForm && (
        <form className="event-form" onSubmit={handleCreate}>
          <input
            placeholder="Event title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <input
            placeholder="Location"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <input
            type="datetime-local"
            value={form.start_time}
            onChange={(e) => setForm({ ...form, start_time: e.target.value })}
            required
          />
          <button type="submit" disabled={submitting} className="primary-btn">
            {submitting ? 'Creating…' : 'Create Event'}
          </button>
        </form>
      )}

      {loading ? (
        <p>Loading events…</p>
      ) : events.length === 0 ? (
        <p className="empty-state">No upcoming events yet. Be the first to post one!</p>
      ) : (
        <div className="event-list">
          {events.map((event) => (
            <div className="event-card" key={event.id}>
              <div className="event-card-header">
                <h3>{event.title}</h3>
                {event.category && <span className="badge">{event.category}</span>}
              </div>
              <p className="event-meta">
                {new Date(event.start_time).toLocaleString()} {event.location && `· ${event.location}`}
              </p>
              {event.description && <p>{event.description}</p>}
              <p className="event-meta">{event.going_count} going · posted by {event.created_by_name}</p>
              <div className="rsvp-buttons">
                <button onClick={() => handleRsvp(event.id, 'going')}>Going</button>
                <button onClick={() => handleRsvp(event.id, 'interested')}>Interested</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
