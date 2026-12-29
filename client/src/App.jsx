import { useEffect, useState } from 'react';

const TOKEN_KEY = 'notes_token';
const USER_KEY = 'notes_user';

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  });

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [notes, setNotes] = useState([]);
  const [notesError, setNotesError] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  useEffect(() => {
    if (!token) {
      setNotes([]);
      return;
    }
    fetchNotes();
  }, [token]);

  async function apiFetch(url, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  async function fetchNotes() {
    setNotesError('');
    try {
      const data = await apiFetch('/api/notes');
      setNotes(data);
    } catch (err) {
      setNotesError(err.message);
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    const endpoint = mode === 'signup' ? '/api/signup' : '/api/login';
    try {
      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setUsername('');
      setPassword('');
    } catch (err) {
      setAuthError(err.message);
    }
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken('');
    setUser(null);
    setNotes([]);
    setEditingId(null);
    setNotesError('');
  }

  async function handleCreateNote(e) {
    e.preventDefault();
    setNotesError('');
    try {
      const created = await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({ title: newTitle, content: newContent })
      });
      setNotes((prev) => [created, ...prev]);
      setNewTitle('');
      setNewContent('');
    } catch (err) {
      setNotesError(err.message);
    }
  }

  function startEdit(note) {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditContent(note.content);
  }

  async function handleSaveEdit(id) {
    setNotesError('');
    try {
      const updated = await apiFetch(`/api/notes/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ title: editTitle, content: editContent })
      });
      setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
      setEditingId(null);
    } catch (err) {
      setNotesError(err.message);
    }
  }

  async function handleDeleteNote(id) {
    setNotesError('');
    try {
      await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setNotesError(err.message);
    }
  }

  if (!token) {
    return (
      <div className="container">
        <h1>Notes</h1>
        <div className="tabs">
          <button
            type="button"
            className={`tab ${mode === 'login' ? 'active' : ''}`}
            data-testid="tab-login"
            onClick={() => {
              setMode('login');
              setAuthError('');
            }}
          >
            Log In
          </button>
          <button
            type="button"
            className={`tab ${mode === 'signup' ? 'active' : ''}`}
            data-testid="tab-signup"
            onClick={() => {
              setMode('signup');
              setAuthError('');
            }}
          >
            Sign Up
          </button>
        </div>

        {authError && (
          <div className="error" data-testid="auth-error">
            {authError}
          </div>
        )}

        <form onSubmit={handleAuthSubmit} data-testid="auth-form">
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            data-testid="username-input"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            data-testid="password-input"
            required
          />
          <button type="submit" className="primary" data-testid="auth-submit">
            {mode === 'signup' ? 'Sign Up' : 'Log In'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="header">
        <h1>Notes</h1>
        <div className="actions">
          <span data-testid="current-user">{user?.username}</span>
          <button type="button" onClick={handleLogout} data-testid="logout-button">
            Log Out
          </button>
        </div>
      </div>

      {notesError && (
        <div className="error" data-testid="notes-error">
          {notesError}
        </div>
      )}

      <form onSubmit={handleCreateNote} data-testid="create-note-form">
        <input
          type="text"
          placeholder="Note title"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          data-testid="note-title-input"
          required
        />
        <textarea
          placeholder="Note content"
          rows={3}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          data-testid="note-content-input"
        />
        <button type="submit" className="primary" data-testid="create-note-submit">
          Create Note
        </button>
      </form>

      <div className="notes-list" data-testid="notes-list">
        {notes.map((note) => (
          <div key={note.id} className="note-card" data-testid={`note-item-${note.id}`}>
            {editingId === note.id ? (
              <div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSaveEdit(note.id);
                  }}
                >
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    data-testid={`edit-title-input-${note.id}`}
                    required
                  />
                  <textarea
                    rows={3}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    data-testid={`edit-content-input-${note.id}`}
                  />
                  <div className="actions">
                    <button
                      type="submit"
                      className="primary"
                      data-testid={`save-note-${note.id}`}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      data-testid={`cancel-edit-${note.id}`}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div>
                <h3 data-testid={`note-title-${note.id}`}>{note.title}</h3>
                <p data-testid={`note-content-${note.id}`}>{note.content}</p>
                <div className="actions">
                  <button
                    type="button"
                    onClick={() => startEdit(note)}
                    data-testid={`edit-note-${note.id}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => handleDeleteNote(note.id)}
                    data-testid={`delete-note-${note.id}`}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
