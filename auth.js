const bcrypt = require('bcrypt');
const db = require('./database');

const saltRounds = 10;

async function registerUser(username, password) {
  // Vérifier si l'utilisateur existe déjà
  const existing = await new Promise((resolve) => {
    db.get('SELECT id FROM users WHERE username = ?', [username], (err, row) => {
      resolve(row);
    });
  });
  if (existing) throw new Error('Nom d\'utilisateur déjà pris');

  const hash = await bcrypt.hash(password, saltRounds);
  return new Promise((resolve, reject) => {
    db.run('INSERT INTO users (username, password_hash) VALUES (?, ?)',
      [username, hash],
      function(err) {
        if (err) reject(err);
        else resolve(this.lastID);
      });
  });
}

async function loginUser(username, password) {
  const user = await new Promise((resolve) => {
    db.get('SELECT id, password_hash FROM users WHERE username = ?', [username], (err, row) => {
      resolve(row);
    });
  });
  if (!user) throw new Error('Utilisateur ou mot de passe incorrect');

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) throw new Error('Utilisateur ou mot de passe incorrect');

  return user.id;
}

module.exports = { registerUser, loginUser };