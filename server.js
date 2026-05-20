const express = require('express');
const session = require('express-session');
const path = require('path');
const db = require('./database');
const auth = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
  secret: 'votre-secret-key-changez-moi',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // mettre true si HTTPS
}));

// Middleware pour vérifier si l'utilisateur est connecté
function requireLogin(req, res, next) {
  if (req.session.userId) {
    next();
  } else {
    res.status(401).json({ error: 'Non autorisé' });
  }
}

// ----- Routes d'authentification -----
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username et password requis' });
  }
  try {
    const userId = await auth.registerUser(username, password);
    req.session.userId = userId;
    res.json({ success: true, userId });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const userId = await auth.loginUser(username, password);
    req.session.userId = userId;
    res.json({ success: true, userId });
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', requireLogin, (req, res) => {
  res.json({ userId: req.session.userId });
});

// ----- Routes CRUD des tâches (protégées) -----
app.get('/api/tasks', requireLogin, (req, res) => {
  db.all('SELECT * FROM tasks WHERE user_id = ? ORDER BY created_at DESC', 
    [req.session.userId], 
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
});

app.post('/api/tasks', requireLogin, (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'Le titre est requis' });
  db.run(
    'INSERT INTO tasks (user_id, title, description) VALUES (?, ?, ?)',
    [req.session.userId, title, description],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID, title, description, completed: 0 });
    });
});

app.put('/api/tasks/:id', requireLogin, (req, res) => {
  const { title, description, completed } = req.body;
  const id = req.params.id;
  db.run(
    'UPDATE tasks SET title = ?, description = ?, completed = ? WHERE id = ? AND user_id = ?',
    [title, description, completed ? 1 : 0, id, req.session.userId],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Tâche non trouvée' });
      res.json({ success: true });
    });
});

app.delete('/api/tasks/:id', requireLogin, (req, res) => {
  const id = req.params.id;
  db.run('DELETE FROM tasks WHERE id = ? AND user_id = ?', [id, req.session.userId],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Tâche non trouvée' });
      res.json({ success: true });
    });
});

// Démarrer le serveur
app.listen(PORT, () => {
  console.log(`Serveur démarré sur http://localhost:${PORT}`);
});