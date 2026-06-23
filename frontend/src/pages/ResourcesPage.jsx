import { useEffect, useState } from 'react';
import { api } from '../api/client';

export default function ResourcesPage() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', file_url: '', course_code: '' });
  const [submitting, setSubmitting] = useState(false);

  async function loadResources() {
    setLoading(true);
    try {
      const data = await api.get('/api/resources');
      setResources(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadResources();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/api/resources', form);
      setForm({ title: '', description: '', file_url: '', course_code: '' });
      setShowForm(false);
      await loadResources();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Study Resources</h2>
        <button className="primary-btn" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Cancel' : '+ Share Resource'}
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {showForm && (
        <form className="event-form" onSubmit={handleCreate}>
          <input
            placeholder="Title (e.g. 'CS201 Midterm Study Guide')"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <input
            placeholder="Course code (e.g. CS201)"
            value={form.course_code}
            onChange={(e) => setForm({ ...form, course_code: e.target.value })}
          />
          <input
            placeholder="Link to file (Google Drive, etc.)"
            value={form.file_url}
            onChange={(e) => setForm({ ...form, file_url: e.target.value })}
          />
          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <button type="submit" disabled={submitting} className="primary-btn">
            {submitting ? 'Sharing…' : 'Share Resource'}
          </button>
        </form>
      )}

      {loading ? (
        <p>Loading resources…</p>
      ) : resources.length === 0 ? (
        <p className="empty-state">No resources shared yet. Help out your classmates!</p>
      ) : (
        <div className="event-list">
          {resources.map((r) => (
            <div className="event-card" key={r.id}>
              <div className="event-card-header">
                <h3>{r.title}</h3>
                {r.course_code && <span className="badge">{r.course_code}</span>}
              </div>
              {r.description && <p>{r.description}</p>}
              {r.file_url && (
                <a href={r.file_url} target="_blank" rel="noreferrer">
                  Open resource ↗
                </a>
              )}
              <p className="event-meta">shared by {r.uploaded_by_name}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
