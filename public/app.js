// État de l'application
let currentUserId = null;

// Éléments DOM
const authSection = document.getElementById('auth-section');
const tasksSection = document.getElementById('tasks-section');
const authUsername = document.getElementById('auth-username');
const authPassword = document.getElementById('auth-password');
const loginBtn = document.getElementById('login-btn');
const registerBtn = document.getElementById('register-btn');
const logoutBtn = document.getElementById('logout-btn');
const authError = document.getElementById('auth-error');
const taskForm = document.getElementById('task-form');
const tasksList = document.getElementById('tasks-list');
const usernameDisplay = document.getElementById('username-display');

// Vérifier si l'utilisateur est déjà connecté (session)
async function checkSession() {
  try {
    const res = await fetch('/api/me');
    if (res.ok) {
      const data = await res.json();
      currentUserId = data.userId;
      showTasksSection();
      loadTasks();
    } else {
      showAuthSection();
    }
  } catch (err) {
    showAuthSection();
  }
}

function showAuthSection() {
  authSection.style.display = 'block';
  tasksSection.style.display = 'none';
  currentUserId = null;
}

function showTasksSection() {
  authSection.style.display = 'none';
  tasksSection.style.display = 'block';
}

// Charger les tâches
async function loadTasks() {
  try {
    const res = await fetch('/api/tasks');
    if (!res.ok) throw new Error('Non autorisé');
    const tasks = await res.json();
    renderTasks(tasks);
  } catch (err) {
    console.error(err);
    tasksList.innerHTML = '<p>Erreur de chargement</p>';
  }
}

function renderTasks(tasks) {
  if (tasks.length === 0) {
    tasksList.innerHTML = '<p>Aucune tâche. Créez-en une !</p>';
    return;
  }
  tasksList.innerHTML = tasks.map(task => `
    <div class="task-card ${task.completed ? 'completed' : ''}" data-id="${task.id}">
      <div class="task-title">
        <span>${escapeHtml(task.title)}</span>
        <small>${new Date(task.created_at).toLocaleDateString()}</small>
      </div>
      <div class="task-desc">${escapeHtml(task.description || '')}</div>
      <div class="task-actions">
        <button class="toggle-btn" data-id="${task.id}" data-completed="${task.completed}">
          ${task.completed ? '✔️ Terminée' : '⭕ Marquer terminée'}
        </button>
        <button class="edit-btn" data-id="${task.id}">✏️ Modifier</button>
        <button class="delete-btn" data-id="${task.id}">🗑️ Supprimer</button>
      </div>
    </div>
  `).join('');

  // Attacher les événements
  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = btn.dataset.id;
      const completed = btn.dataset.completed === '1' ? 0 : 1;
      await updateTask(id, { completed });
      loadTasks();
    });
  });
  document.querySelectorAll('.edit-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const id = btn.dataset.id;
      const newTitle = prompt('Nouveau titre :');
      if (newTitle) {
        await updateTask(id, { title: newTitle });
        loadTasks();
      }
    });
  });
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      if (confirm('Supprimer cette tâche ?')) {
        await fetch(`/api/tasks/${btn.dataset.id}`, { method: 'DELETE' });
        loadTasks();
      }
    });
  });
}

async function updateTask(id, updates) {
  const task = { ...updates };
  // Récupérer l'ancienne tâche pour garder les champs non modifiés ?
  // Simplification: on envoie seulement les champs modifiés, mais l'API attend title, description, completed.
  // Pour éviter d'écraser, on fait un GET d'abord (non implémenté ici, on peut simplifier)
  // Solution rapide: on lit la tâche actuelle du DOM ou on fait un GET. On va faire simple : GET avant update.
  const res = await fetch(`/api/tasks/${id}`);
  if (!res.ok) return;
  const old = await res.json();
  const newTask = {
    title: updates.title !== undefined ? updates.title : old.title,
    description: updates.description !== undefined ? updates.description : old.description,
    completed: updates.completed !== undefined ? updates.completed : old.completed
  };
  await fetch(`/api/tasks/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(newTask)
  });
}

// Ajouter une tâche
taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('task-title').value;
  const description = document.getElementById('task-desc').value;
  const res = await fetch('/api/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description })
  });
  if (res.ok) {
    taskForm.reset();
    loadTasks();
  } else {
    alert('Erreur lors de l\'ajout');
  }
});

// Authentification
loginBtn.addEventListener('click', async () => {
  const username = authUsername.value.trim();
  const password = authPassword.value;
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (res.ok) {
      const data = await res.json();
      currentUserId = data.userId;
      showTasksSection();
      loadTasks();
    } else {
      const err = await res.json();
      authError.innerText = err.error;
    }
  } catch (err) {
    authError.innerText = 'Erreur réseau';
  }
});

registerBtn.addEventListener('click', async () => {
  const username = authUsername.value.trim();
  const password = authPassword.value;
  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (res.ok) {
      const data = await res.json();
      currentUserId = data.userId;
      showTasksSection();
      loadTasks();
    } else {
      const err = await res.json();
      authError.innerText = err.error;
    }
  } catch (err) {
    authError.innerText = 'Erreur réseau';
  }
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  showAuthSection();
});

function escapeHtml(str) {
  return str.replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  });
}

// Initialisation
checkSession();