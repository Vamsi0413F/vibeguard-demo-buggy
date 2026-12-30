import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import bcrypt from 'bcryptjs';
import db from './db.js';
import { signToken, requireAuth } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/signup', (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const cleanUsername = username.trim();
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanUsername);
  if (existing) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
    .run(cleanUsername, passwordHash);

  const user = { id: Number(result.lastInsertRowid), username: cleanUsername };
  const token = signToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const cleanUsername = username.trim();
  const user = db
    .prepare('SELECT id, username, password_hash FROM users WHERE username = ?')
    .get(cleanUsername);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = signToken(user);
  res.json({ token, user: { id: user.id, username: user.username } });
});

app.post('/api/notes', requireAuth, (req, res) => {
  const { title, content = '' } = req.body || {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }

  const result = db
    .prepare('INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)')
    .run(req.user.id, title.trim(), typeof content === 'string' ? content : '');

  const note = db
    .prepare('SELECT id, user_id, title, content, created_at, updated_at FROM notes WHERE id = ?')
    .get(Number(result.lastInsertRowid));

  res.status(201).json(note);
});

app.get('/api/notes', requireAuth, (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const notes = q
    ? db
        .prepare(
          'SELECT id, user_id, title, content, created_at, updated_at FROM notes WHERE user_id = ? AND title LIKE ? ORDER BY id DESC'
        )
        .all(req.user.id, `%${q}%`)
    : db
        .prepare('SELECT id, user_id, title, content, created_at, updated_at FROM notes WHERE user_id = ? ORDER BY id DESC')
        .all(req.user.id);
  res.json(notes);
});

app.get('/api/notes/:id', requireAuth, (req, res) => {
  const noteId = Number(req.params.id);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  const note = db
    .prepare('SELECT id, user_id, title, content, created_at, updated_at FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user.id);

  if (!note) {
    return res.status(404).json({ error: 'Note not found' });
  }

  res.json(note);
});

app.put('/api/notes/:id', requireAuth, (req, res) => {
  const noteId = Number(req.params.id);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  const { title, content } = req.body || {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }

  const existing = db
    .prepare('SELECT id, user_id FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Note not found' });
  }

  db.prepare(
    'UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?'
  ).run(title.trim(), typeof content === 'string' ? content : '', noteId, req.user.id);

  const updated = db
    .prepare('SELECT id, user_id, title, content, created_at, updated_at FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user.id);

  res.json(updated);
});

app.delete('/api/notes/:id', requireAuth, (req, res) => {
  const noteId = Number(req.params.id);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    return res.status(400).json({ error: 'Invalid note ID' });
  }

  const existing = db
    .prepare('SELECT id, user_id FROM notes WHERE id = ? AND user_id = ?')
    .get(noteId, req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Note not found' });
  }

  db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(noteId, req.user.id);
  res.json({ deleted: true, id: noteId });
});

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
