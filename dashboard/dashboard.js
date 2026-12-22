/* Dashboard: Firebase Auth, Firestore CRUD, drag and drop ordering, Cloudinary uploads */

/* State */
const State = {
  reviews: [],
  clients: [],
  projects: [],
  gallery: [],
  pending: [],
};

/* Drag and drop */
let dragSrc  = null;
let dragList = null;


/* Toast */
function toast(msg, type = 'success') {
  const wrap = document.getElementById('toast');
  const el   = document.createElement('div');
  el.className = `toast-msg ${type}`;
  el.innerHTML = `<i class="icon--fa6-solid icon--fa6-solid--${type === 'success' ? 'circle-check' : 'circle-exclamation'}"></i><span>${msg}</span>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.animation = 'toastOut 0.25s ease forwards';
    el.addEventListener('animationend', () => el.remove());
  }, 3200);
}

/* Confirm dialog */
function confirm(message, onConfirm, options = {}) {
  const overlay   = document.getElementById('confirmOverlay');
  const msgEl     = document.getElementById('confirmMsg');
  const titleEl   = document.getElementById('confirmTitle');
  const iconEl    = document.getElementById('confirmIcon');
  const okBtn     = document.getElementById('confirmOk');
  const cancelBtn = document.getElementById('confirmCancel');

  const {
    variant      = 'danger',           // 'danger' | 'success'
    icon         = 'trash',
    title        = 'Potwierdź usunięcie',
    confirmLabel = 'Usuń',
  } = options;

  msgEl.textContent   = message;
  titleEl.textContent = title;
  iconEl.innerHTML    = `<i class="icon--fa6-solid icon--fa6-solid--${icon}"></i>`;
  okBtn.textContent   = confirmLabel;

  iconEl.classList.toggle('confirm-icon--success', variant === 'success');
  iconEl.classList.toggle('confirm-icon--danger', variant !== 'success');
  okBtn.classList.toggle('btn-confirm-approve', variant === 'success');
  okBtn.classList.toggle('btn-confirm-delete', variant !== 'success');

  overlay.classList.add('open');

  const close = () => overlay.classList.remove('open');

  const handleOk = () => { close(); onConfirm(); cleanup(); };
  const handleCancel = () => { close(); cleanup(); };

  const cleanup = () => {
    okBtn.removeEventListener('click', handleOk);
    cancelBtn.removeEventListener('click', handleCancel);
  };

  okBtn.addEventListener('click', handleOk);
  cancelBtn.addEventListener('click', handleCancel);
}

/* Modal */
const Modal = {
  el: null,
  init(id) {
    this.el = document.getElementById(id);
  },
  open() {
    this.el.classList.add('open');
    const first = this.el.querySelector('input, textarea, select');
    if (first) setTimeout(() => first.focus(), 100);
  },
  close() {
    this.el.classList.remove('open');
  }
};

/* Auth */
auth.onAuthStateChanged(user => {
  if (user) {
    showApp(user);
  } else {
    showLogin();
  }
});

function showLogin() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('app').classList.remove('visible');
}

function showApp(user) {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('app').classList.add('visible');
  document.getElementById('userEmail').textContent = user.email;
  document.getElementById('userAvatar').textContent = user.email[0].toUpperCase();
  loadAll();
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn   = document.getElementById('loginBtn');
  const errEl = document.getElementById('loginError');
  const email = document.getElementById('loginEmail').value.trim();
  const pass  = document.getElementById('loginPass').value;

  errEl.style.display = 'none';
  btn.disabled = true;
  btn.textContent = 'Logowanie...';

  try {
    await auth.signInWithEmailAndPassword(email, pass);
  } catch (err) {
    errEl.style.display = 'block';
    errEl.textContent = mapAuthError(err.code);
    btn.disabled = false;
    btn.textContent = 'Zaloguj się';
  }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await auth.signOut();
});

function mapAuthError(code) {
  const map = {
    'auth/invalid-email':      'Nieprawidłowy adres e-mail.',
    'auth/user-not-found':     'Konto nie istnieje.',
    'auth/wrong-password':     'Nieprawidłowe hasło.',
    'auth/invalid-credential': 'Nieprawidłowy e-mail lub hasło.',
    'auth/too-many-requests':  'Za dużo prób. Spróbuj za chwilę.',
  };
  return map[code] || 'Błąd logowania. Spróbuj ponownie.';
}

/* Navigation */
function openSection(btn) {
  const target = btn.dataset.section;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById(target).classList.add('active');
  document.getElementById('pageTitle').textContent   = btn.dataset.title || '';
  document.getElementById('pageSubtitle').textContent = btn.dataset.sub || '';
  window.scrollTo(0, 0);
  btn.scrollIntoView({ block: 'nearest', inline: 'center' });
}

document.querySelectorAll('.nav-item[data-section]').forEach(btn => {
  btn.addEventListener('click', () => openSection(btn));
});

/* Overview cards link to their section */
document.querySelectorAll('[data-go]').forEach(el => {
  el.addEventListener('click', () => {
    const btn = document.querySelector(`.nav-item[data-section="${el.dataset.go}"]`);
    if (btn) openSection(btn);
  });
});

/* Load all */
async function loadAll() {
  await Promise.all([loadReviews(), loadClients(), loadGallery(), loadProjects(), loadPending()]);
  updateOverview();
}

/* Reviews */

async function loadReviews() {
  const listEl = document.getElementById('reviewsList');
  listEl.innerHTML = `<div class="loader"><i class="icon--fa6-solid icon--fa6-solid--spinner"></i> Wczytywanie...</div>`;

  try {
    const snap = await db.collection('reviews').orderBy('order').get();
    State.reviews = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    State.reviews = [];
    toast('Błąd wczytywania opinii', 'error');
  }

  renderReviews();
}

function renderReviews() {
  const listEl = document.getElementById('reviewsList');
  document.getElementById('reviewCount').textContent = State.reviews.length;

  if (!State.reviews.length) {
    listEl.className = '';
    listEl.innerHTML = `
      <div class="empty-state">
        <i class="icon--fa6-regular icon--fa6-regular--comment-dots"></i>
        <p>Brak opinii. Dodaj pierwszą!</p>
      </div>`;
    return;
  }

  listEl.innerHTML = '';
  listEl.className = 'drag-list';

  State.reviews.forEach((r, i) => {
    const el = document.createElement('div');
    el.className = 'drag-item';
    el.dataset.id = r.id;
    el.dataset.idx = i;
    el.draggable = true;

    const starsHtml = Array.from({length: 5}, (_, si) =>
      `<i class="${si < r.stars ? 'icon--fa6-solid icon--fa6-solid--star' : 'icon--fa6-regular icon--fa6-regular--star'}${si < r.stars ? '' : ' empty'}"></i>`
    ).join('');

    el.innerHTML = `
      <div class="drag-handle"><i class="icon--fa6-solid icon--fa6-solid--grip-vertical"></i></div>
      <div class="drag-thumb-placeholder"><i class="icon--fa6-regular icon--fa6-regular--user"></i></div>
      <div class="drag-info">
        <div class="drag-name">${escHtml(r.name)}</div>
        <div class="drag-meta">${escHtml(r.role || '')} · <span class="stars-preview">${starsHtml}</span></div>
      </div>
      <div class="drag-actions">
        <button class="btn-icon edit" type="button" title="Edytuj"><i class="icon--fa6-solid icon--fa6-solid--pen"></i></button>
        <button class="btn-icon del"  type="button" title="Usuń"><i class="icon--fa6-solid icon--fa6-solid--trash"></i></button>
      </div>`;
    onRowButtons(el, { '.edit': () => openReviewModal(r.id), '.del': () => deleteReview(r.id) });

    setupDrag(el, 'reviews');
    listEl.appendChild(el);
  });
}

/* Review modal */
const reviewModal = { el: null };
let   reviewStars = 5;
let   editReviewId = null;

function openReviewModal(id = null) {
  editReviewId = id;
  const m = document.getElementById('reviewModal');
  m.classList.add('open');

  if (id) {
    const r = State.reviews.find(x => x.id === id);
    document.getElementById('rName').value = r.name  || '';
    document.getElementById('rRole').value = r.role  || '';
    document.getElementById('rText').value = r.text  || '';
    reviewStars = r.stars || 5;
    document.getElementById('reviewModalTitle').textContent = 'Edytuj opinię';
  } else {
    document.getElementById('reviewForm').reset();
    reviewStars = 5;
    document.getElementById('reviewModalTitle').textContent = 'Dodaj opinię';
  }
  setStars(reviewStars);

  setTimeout(() => document.getElementById('rName').focus(), 100);
}

function closeReviewModal() {
  document.getElementById('reviewModal').classList.remove('open');
  editReviewId = null;
}

function setStars(n) {
  reviewStars = n;
  document.querySelectorAll('.star-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i < n);
    btn.innerHTML = `<i class="${i < n ? 'icon--fa6-solid icon--fa6-solid--star' : 'icon--fa6-regular icon--fa6-regular--star'}"></i>`;
  });
}

document.querySelectorAll('.star-btn').forEach((btn, i) => {
  btn.addEventListener('click', () => setStars(i + 1));
  btn.addEventListener('mouseover', () => {
    document.querySelectorAll('.star-btn').forEach((b, j) => {
      b.innerHTML = `<i class="${j <= i ? 'icon--fa6-solid icon--fa6-solid--star' : 'icon--fa6-regular icon--fa6-regular--star'}"></i>`;
    });
  });
  btn.addEventListener('mouseleave', () => setStars(reviewStars));
});

document.getElementById('reviewForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('reviewSaveBtn');
  btn.disabled = true;
  btn.textContent = 'Zapisuję...';

  const data = {
    name:  document.getElementById('rName').value.trim(),
    role:  document.getElementById('rRole').value.trim(),
    text:  document.getElementById('rText').value.trim(),
    stars: reviewStars,
  };

  try {
    if (editReviewId) {
      await db.collection('reviews').doc(editReviewId).update(data);
      toast('Opinia zaktualizowana');
    } else {
      data.order = State.reviews.length;
      await db.collection('reviews').add(data);
      toast('Opinia dodana');
    }
    closeReviewModal();
    await loadReviews();
    updateOverview();
  } catch (err) {
    toast('Błąd zapisu: ' + err.message, 'error');
  }

  btn.disabled = false;
  btn.textContent = 'Zapisz';
});

function deleteReview(id) {
  const r = State.reviews.find(x => x.id === id);
  confirm(`Usunąć opinię od „${r?.name}"?`, async () => {
    try {
      await db.collection('reviews').doc(id).delete();
      toast('Opinia usunięta');
      await loadReviews();
      updateOverview();
    } catch (e) {
      toast('Błąd usuwania', 'error');
    }
  });
}


/* Pending reviews */

async function loadPending() {
  const listEl = document.getElementById('pendingList');
  listEl.innerHTML = `<div class="loader"><i class="icon--fa6-solid icon--fa6-solid--spinner"></i> Wczytywanie...</div>`;

  try {
    const snap = await db.collection('pendingReviews').orderBy('createdAt', 'desc').get();
    State.pending = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    State.pending = [];
    toast('Błąd wczytywania oczekujących opinii', 'error');
  }

  renderPending();
}

function renderPending() {
  const listEl = document.getElementById('pendingList');
  document.getElementById('pendingCount').textContent = State.pending.length;

  const navBadge = document.getElementById('pendingNavBadge');
  if (navBadge) {
    navBadge.textContent = State.pending.length || '';
    navBadge.style.display = State.pending.length ? '' : 'none';
  }

  if (!State.pending.length) {
    listEl.className = '';
    listEl.innerHTML = `
      <div class="empty-state">
        <i class="icon--fa6-regular icon--fa6-regular--circle-check"></i>
        <p>Brak oczekujących opinii.</p>
      </div>`;
    return;
  }

  listEl.innerHTML = '';
  listEl.className = 'drag-list';

  State.pending.forEach(r => {
    const el = document.createElement('div');
    el.className = 'drag-item';
    el.dataset.id = r.id;

    const starsHtml = Array.from({ length: 5 }, (_, si) =>
      `<i class="${si < r.stars ? 'icon--fa6-solid icon--fa6-solid--star' : 'icon--fa6-regular icon--fa6-regular--star'}${si < r.stars ? '' : ' empty'}"></i>`
    ).join('');

    el.innerHTML = `
      <div class="drag-thumb-placeholder"><i class="icon--fa6-regular icon--fa6-regular--user"></i></div>
      <div class="drag-info">
        <div class="drag-name">${escHtml(r.name)}</div>
        <div class="drag-meta">${escHtml(r.role || '')} · <span class="stars-preview">${starsHtml}</span></div>
        <div class="drag-meta" style="margin-top:4px;">${escHtml(r.text || '')}</div>
      </div>
      <div class="drag-actions">
        <button class="btn-icon ok" type="button" title="Zatwierdź"><i class="icon--fa6-solid icon--fa6-solid--check"></i></button>
        <button class="btn-icon del" type="button" title="Odrzuć"><i class="icon--fa6-solid icon--fa6-solid--xmark"></i></button>
      </div>`;
    onRowButtons(el, { '.ok': () => approvePending(r.id), '.del': () => rejectPending(r.id) });

    listEl.appendChild(el);
  });
}

async function approvePending(id) {
  const r = State.pending.find(x => x.id === id);
  if (!r) return;

  confirm(`Zatwierdzić opinię od „${r.name}"?`, async () => {
    try {
      // next order value puts the new item at the end of the list
      const maxOrder = State.reviews.reduce((max, rv) => Math.max(max, rv.order ?? -1), -1);

      await db.collection('reviews').add({
        name:  r.name,
        role:  r.role || '',
        text:  r.text,
        stars: r.stars || 5,
        order: maxOrder + 1,
      });
      await db.collection('pendingReviews').doc(id).delete();

      toast('Opinia zatwierdzona i opublikowana');
      await Promise.all([loadReviews(), loadPending()]);
      updateOverview();
    } catch (err) {
      toast('Błąd zatwierdzania: ' + err.message, 'error');
    }
  }, { variant: 'success', icon: 'check', title: 'Zatwierdź opinię', confirmLabel: 'Zatwierdź' });
}

function rejectPending(id) {
  const r = State.pending.find(x => x.id === id);
  confirm(`Odrzucić opinię od „${r?.name}"? Zostanie trwale usunięta.`, async () => {
    try {
      await db.collection('pendingReviews').doc(id).delete();
      toast('Opinia odrzucona');
      await loadPending();
    } catch (e) {
      toast('Błąd odrzucania', 'error');
    }
  });
}


/* Clients */

async function loadClients() {
  const listEl = document.getElementById('clientsList');
  listEl.innerHTML = `<div class="loader"><i class="icon--fa6-solid icon--fa6-solid--spinner"></i> Wczytywanie...</div>`;

  try {
    const snap = await db.collection('clients').orderBy('order').get();
    State.clients = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    State.clients = [];
    toast('Błąd wczytywania klientów', 'error');
  }

  renderClients();
}

function renderClients() {
  const listEl = document.getElementById('clientsList');
  document.getElementById('clientCount').textContent = State.clients.length;

  if (!State.clients.length) {
    listEl.className = '';
    listEl.innerHTML = `
      <div class="empty-state">
        <i class="icon--fa6-regular icon--fa6-regular--building"></i>
        <p>Brak logotypów. Dodaj pierwszy!</p>
      </div>`;
    return;
  }

  listEl.innerHTML = '';
  listEl.className = 'drag-list';

  State.clients.forEach((c, i) => {
    const el = document.createElement('div');
    el.className = 'drag-item';
    el.dataset.id = c.id;
    el.dataset.idx = i;
    el.draggable = true;

    const thumbHtml = c.imageUrl
      ? `<img class="drag-thumb" src="${escHtml(c.imageUrl)}" alt="${escHtml(c.alt || '')}" loading="lazy">`
      : `<div class="drag-thumb-placeholder"><i class="icon--fa6-regular icon--fa6-regular--image"></i></div>`;

    el.innerHTML = `
      <div class="drag-handle"><i class="icon--fa6-solid icon--fa6-solid--grip-vertical"></i></div>
      ${thumbHtml}
      <div class="drag-info">
        <div class="drag-name">${escHtml(c.alt || 'Klient')}</div>
        <div class="drag-meta is-host">${c.imageUrl ? escHtml(hostOf(c.imageUrl)) : 'Brak adresu'}</div>
      </div>
      <div class="drag-actions">
        <button class="btn-icon edit" type="button" title="Edytuj"><i class="icon--fa6-solid icon--fa6-solid--pen"></i></button>
        <button class="btn-icon del"  type="button" title="Usuń"><i class="icon--fa6-solid icon--fa6-solid--trash"></i></button>
      </div>`;
    onRowButtons(el, { '.edit': () => openClientModal(c.id), '.del': () => deleteClient(c.id) });

    setupDrag(el, 'clients');
    listEl.appendChild(el);
  });
}

let editClientId = null;

function openClientModal(id = null) {
  editClientId = id;
  const m = document.getElementById('clientModal');
  m.classList.add('open');

  if (id) {
    const c = State.clients.find(x => x.id === id);
    document.getElementById('cUrl').value = c.imageUrl || '';
    document.getElementById('cAlt').value = c.alt      || '';
    document.getElementById('clientModalTitle').textContent = 'Edytuj logotyp';
    updateClientPreview(c.imageUrl);
  } else {
    document.getElementById('clientForm').reset();
    updateClientPreview('');
    document.getElementById('clientModalTitle').textContent = 'Dodaj logotyp';
  }

  setTimeout(() => document.getElementById('cUrl').focus(), 100);
}

function closeClientModal() {
  document.getElementById('clientModal').classList.remove('open');
  editClientId = null;
}

document.getElementById('cUrl').addEventListener('input', e => {
  updateClientPreview(e.target.value.trim());
});

function updateClientPreview(url) {
  const wrap = document.getElementById('clientImgPreview');
  if (url) {
    wrap.innerHTML = `<img src="${escHtml(url)}" alt="podgląd" onerror="this.style.display='none'">`;
  } else {
    wrap.innerHTML = `<div class="img-preview-placeholder"><i class="icon--fa6-regular icon--fa6-regular--image"></i>Wklej adres, aby zobaczyć podgląd</div>`;
  }
}

document.getElementById('clientForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('clientSaveBtn');
  btn.disabled = true;
  btn.textContent = 'Zapisuję...';

  const data = {
    imageUrl: document.getElementById('cUrl').value.trim(),
    alt:      document.getElementById('cAlt').value.trim(),
  };

  try {
    if (editClientId) {
      await db.collection('clients').doc(editClientId).update(data);
      toast('Logotyp zaktualizowany');
    } else {
      data.order = State.clients.length;
      await db.collection('clients').add(data);
      toast('Logotyp dodany');
    }
    closeClientModal();
    await loadClients();
    updateOverview();
  } catch (err) {
    toast('Błąd zapisu: ' + err.message, 'error');
  }

  btn.disabled = false;
  btn.textContent = 'Zapisz';
});

function deleteClient(id) {
  const c = State.clients.find(x => x.id === id);
  confirm(`Usunąć logotyp „${c?.alt || 'klienta'}"?`, async () => {
    try {
      await db.collection('clients').doc(id).delete();
      toast('Logotyp usunięty');
      await loadClients();
      updateOverview();
    } catch (e) {
      toast('Błąd usuwania', 'error');
    }
  });
}

/* Featured projects */

async function loadProjects() {
  const listEl = document.getElementById('projectsList');
  listEl.innerHTML = `<div class="loader"><i class="icon--fa6-solid icon--fa6-solid--spinner"></i> Wczytywanie...</div>`;

  try {
    const snap = await db.collection('projects').orderBy('order').get();
    State.projects = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    State.projects = [];
    toast('Błąd wczytywania prac', 'error');
  }

  renderProjects();
}

function renderProjects() {
  const listEl = document.getElementById('projectsList');
  document.getElementById('projectCount').textContent = State.projects.length;

  if (!State.projects.length) {
    listEl.className = '';
    listEl.innerHTML = `
      <div class="empty-state">
        <i class="icon--fa6-regular icon--fa6-regular--folder-open"></i>
        <p>Brak prac. Strona pokazuje teraz domyślny zestaw.</p>
      </div>`;
    return;
  }

  listEl.innerHTML = '';
  listEl.className = 'drag-list';

  State.projects.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'drag-item';
    el.dataset.id = p.id;
    el.dataset.idx = i;
    el.draggable = true;

    const thumbHtml = p.imageUrl
      ? `<img class="drag-thumb" src="${escHtml(p.imageUrl)}" alt="${escHtml(p.alt || '')}" loading="lazy">`
      : `<div class="drag-thumb-placeholder"><i class="icon--fa6-regular icon--fa6-regular--image"></i></div>`;

    el.innerHTML = `
      <div class="drag-handle"><i class="icon--fa6-solid icon--fa6-solid--grip-vertical"></i></div>
      ${thumbHtml}
      <div class="drag-info">
        <div class="drag-name">${escHtml(p.alt || 'Praca')}</div>
        <div class="drag-meta is-host">${p.imageUrl ? escHtml(hostOf(p.imageUrl)) : 'Brak adresu'}</div>
      </div>
      <div class="drag-actions">
        <button class="btn-icon edit" type="button" title="Edytuj"><i class="icon--fa6-solid icon--fa6-solid--pen"></i></button>
        <button class="btn-icon del"  type="button" title="Usuń"><i class="icon--fa6-solid icon--fa6-solid--trash"></i></button>
      </div>`;
    onRowButtons(el, { '.edit': () => openProjectModal(p.id), '.del': () => deleteProject(p.id) });

    setupDrag(el, 'projects');
    listEl.appendChild(el);
  });
}

let editProjectId = null;

function openProjectModal(id = null) {
  editProjectId = id;
  const m = document.getElementById('projectModal');
  m.classList.add('open');

  if (id) {
    const p = State.projects.find(x => x.id === id);
    document.getElementById('pUrl').value = p.imageUrl || '';
    document.getElementById('pAlt').value = p.alt      || '';
    document.getElementById('projectModalTitle').textContent = 'Edytuj pracę';
    updateProjectPreview(p.imageUrl);
  } else {
    document.getElementById('projectForm').reset();
    updateProjectPreview('');
    document.getElementById('projectModalTitle').textContent = 'Dodaj pracę';
  }

  setTimeout(() => document.getElementById('pUrl').focus(), 100);
}

function closeProjectModal() {
  document.getElementById('projectModal').classList.remove('open');
  editProjectId = null;
}

document.getElementById('pUrl').addEventListener('input', e => {
  updateProjectPreview(e.target.value.trim());
});

function updateProjectPreview(url) {
  const wrap = document.getElementById('projectImgPreview');
  if (url) {
    wrap.innerHTML = `<img src="${escHtml(url)}" alt="podgląd" onerror="this.style.display='none'">`;
  } else {
    wrap.innerHTML = `<div class="img-preview-placeholder"><i class="icon--fa6-regular icon--fa6-regular--image"></i>Wklej adres, aby zobaczyć podgląd</div>`;
  }
}

document.getElementById('projectForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('projectSaveBtn');
  btn.disabled = true;
  btn.textContent = 'Zapisuję...';

  const data = {
    imageUrl: document.getElementById('pUrl').value.trim(),
    alt:      document.getElementById('pAlt').value.trim(),
  };

  try {
    if (editProjectId) {
      await db.collection('projects').doc(editProjectId).update(data);
      toast('Praca zaktualizowana');
    } else {
      data.order = State.projects.length;
      await db.collection('projects').add(data);
      toast('Praca dodana');
    }
    closeProjectModal();
    await loadProjects();
    updateOverview();
  } catch (err) {
    toast('Błąd zapisu: ' + err.message, 'error');
  }

  btn.disabled = false;
  btn.textContent = 'Zapisz';
});

function deleteProject(id) {
  const p = State.projects.find(x => x.id === id);
  confirm(`Usunąć pracę „${p?.alt || 'bez tytułu'}"?`, async () => {
    try {
      await db.collection('projects').doc(id).delete();
      toast('Praca usunięta');
      await loadProjects();
      updateOverview();
    } catch (e) {
      toast('Błąd usuwania', 'error');
    }
  });
}

/* Shared drag and drop logic */

function setupDrag(el, collection) {
  el.addEventListener('dragstart', e => {
    dragSrc  = el;
    dragList = collection;
    setTimeout(() => el.classList.add('dragging'), 0);
    e.dataTransfer.effectAllowed = 'move';
  });

  el.addEventListener('dragend', () => {
    el.classList.remove('dragging');
    document.querySelectorAll('.drag-item').forEach(i => i.classList.remove('drag-over'));
    dragSrc  = null;
    dragList = null;
  });

  el.addEventListener('dragover', e => {
    e.preventDefault();
    if (dragSrc && dragSrc !== el) {
      el.classList.add('drag-over');
    }
  });

  el.addEventListener('dragleave', () => {
    el.classList.remove('drag-over');
  });

  el.addEventListener('drop', async e => {
    e.preventDefault();
    el.classList.remove('drag-over');

    if (!dragSrc || dragSrc === el || dragList !== collection) return;

    const listEl  = el.parentElement;
    const items   = [...listEl.querySelectorAll('.drag-item')];
    const fromIdx = items.indexOf(dragSrc);
    const toIdx   = items.indexOf(el);

    if (fromIdx === -1 || toIdx === -1) return;

    // Move in the DOM
    if (fromIdx < toIdx) {
      listEl.insertBefore(dragSrc, el.nextSibling);
    } else {
      listEl.insertBefore(dragSrc, el);
    }

    // Update state and Firestore
    await reorderCollection(collection);
  });
}

async function reorderCollection(collection) {
  const listEl  = document.getElementById(`${collection}List`);
  const items   = [...listEl.querySelectorAll('.drag-item')];
  const ids     = items.map(el => el.dataset.id);

  // Update state
  const stateArr = State[collection];
  const reordered = ids.map(id => stateArr.find(x => x.id === id)).filter(Boolean);
  State[collection] = reordered;

  // Batch write to Firestore
  try {
    const batch = db.batch();
    ids.forEach((id, i) => {
      batch.update(db.collection(collection).doc(id), { order: i });
    });
    await batch.commit();
    toast('Kolejność zapisana');
  } catch (err) {
    toast('Błąd zapisu kolejności: ' + err.message, 'error');
  }
}

/* Overview */
function updateOverview() {
  document.getElementById('overviewReviews').textContent  = State.reviews.length;
  document.getElementById('overviewClients').textContent  = State.clients.length;
  document.getElementById('overviewProjects').textContent = State.projects.length;
  document.getElementById('overviewGallery').textContent  = State.gallery.length;

  const pending = State.pending.length;
  const callout = document.getElementById('pendingCallout');
  if (callout) {
    callout.hidden = !pending;
    document.getElementById('pendingCalloutText').textContent =
      pending === 1 ? '1 opinia czeka na zatwierdzenie' : `${pending} ${pending >= 2 && pending <= 4 ? 'opinie czekają' : 'opinii czeka'} na zatwierdzenie`;
  }
}

/* Escape HTML */
function hostOf(u) {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

/* Wires a list row's buttons. The document id reaches the handler through the
   closure, never through HTML, so no id (some are chosen by visitors) can turn
   into code in the owner's session. */
function onRowButtons(el, handlers) {
  for (const [selector, handler] of Object.entries(handlers)) {
    el.querySelector(selector).addEventListener('click', handler);
  }
}

/* Close modals on Escape */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
});

/* Constants */
const GALLERY_CATS = {
  logo:      'Logotyp',
  banner:    'Banner',
  miniatura: 'miniatury',
  wizytowka: 'Wizytówka',
  produkt:   'Produkt',
  film:      'Film',
};
const parseVideo = u => window.creatiooVideo?.parse(u) || null;

let activeGalleryCat = 'all';
let editGalleryId    = null;
let galleryDragSrc   = null;

/* Category tabs */
document.querySelectorAll('.gallery-dash-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.gallery-dash-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeGalleryCat = btn.dataset.cat;
    renderGallery();
    // Show the drag hint only for a single category
    const info = document.getElementById('galleryDragInfo');
    if (info) info.style.display = activeGalleryCat !== 'all' ? 'flex' : 'none';
  });
});

/* Load */
async function loadGallery() {
  const listEl = document.getElementById('galleryList');
  listEl.innerHTML = `<div class="loader"><i class="icon--fa6-solid icon--fa6-solid--spinner"></i> Wczytywanie...</div>`;

  try {
    const snap = await db.collection('gallery').get(); // no orderBy, sorted on the client
    State.gallery = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    State.gallery = [];
    console.error('Galeria błąd:', e);
    toast('Błąd wczytywania galerii', 'error');
  }

  renderGallery();
}

/* Render */
function renderGallery() {
  updateGalleryCounts();

  const listEl = document.getElementById('galleryList');
  const cat    = activeGalleryCat;

  /* Sort items */
  let items;
  if (cat === 'all') {
    // Group by category, then by order
    items = [...State.gallery].sort((a, b) => {
      if (a.cat < b.cat) return -1;
      if (a.cat > b.cat) return 1;
      return (a.order ?? 0) - (b.order ?? 0);
    });
  } else {
    items = State.gallery
      .filter(g => g.cat === cat)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  if (!items.length) {
    listEl.className = '';
    listEl.innerHTML = `
      <div class="empty-state">
        <i class="icon--fa6-regular icon--fa6-regular--images"></i>
        <p>${cat === 'all' ? 'Galeria jest pusta. Dodaj pierwsze zdjęcie!' : 'Brak zdjęć w tej kategorii.'}</p>
      </div>`;
    return;
  }

  listEl.innerHTML = '';
  listEl.className = 'drag-list';

  /* Category headings in the "all" view */
  let lastCat = null;

  items.forEach(g => {
    /* Category separator */
    if (cat === 'all' && g.cat !== lastCat) {
      lastCat = g.cat;
      const sep = document.createElement('div');
      sep.className = 'gallery-cat-sep';
      sep.innerHTML = `<span class="gallery-cat-sep-label">${GALLERY_CATS[g.cat] || g.cat}</span>`;
      listEl.appendChild(sep);
    }

    const el = document.createElement('div');
    el.className = 'drag-item';
    el.dataset.id  = g.id;
    el.dataset.cat = g.cat;

    /* Dragging only inside a single category */
    if (cat !== 'all') {
      el.draggable = true;
    }

    const coverIsVideo = !!(g.imageUrl && parseVideo(g.imageUrl));
    const thumbSrc = (coverIsVideo ? '' : g.imageUrl) || parseVideo(g.videoUrl || (coverIsVideo ? g.imageUrl : ''))?.poster || '';
    const thumbHtml = thumbSrc
      ? `<img class="drag-thumb" src="${escHtml(thumbSrc)}" alt="${escHtml(g.title || '')}" loading="lazy">`
      : `<div class="drag-thumb-placeholder"><i class="icon--fa6-regular icon--fa6-regular--image"></i></div>`;

    const catLabel  = GALLERY_CATS[g.cat] || g.cat || '';
    const catClass  = `gallery-cat-badge gallery-cat-${g.cat}`;
    const handleHtml = cat !== 'all'
      ? `<div class="drag-handle"><i class="icon--fa6-solid icon--fa6-solid--grip-vertical"></i></div>`
      : `<div class="drag-handle" style="opacity:0.2;cursor:default"><i class="icon--fa6-solid icon--fa6-solid--grip-vertical"></i></div>`;

    el.innerHTML = `
      ${handleHtml}
      ${thumbHtml}
      <div class="drag-info">
        <div class="drag-name">${escHtml(g.title || 'Bez tytułu')}</div>
        <div class="drag-meta">
          <span class="${catClass}">${catLabel}</span>
          ${g.videoUrl ? ` · ${g.vertical ? 'Pionowy short' : 'Poziomy film'}` : ''}
          ${!g.videoUrl && g.imageUrl && parseVideo(g.imageUrl) ? ' · <b style="color:#b45309">link do filmu w polu okładki, otwórz i zapisz, żeby poprawić</b>' : ''}
          ${g.tools ? ` · ${escHtml(g.tools)}` : ''}
          ${g.year  ? ` · ${escHtml(g.year)}`  : ''}
        </div>
      </div>
      <div class="drag-actions">
        <button class="btn-icon edit" type="button" title="Edytuj">
          <i class="icon--fa6-solid icon--fa6-solid--pen"></i>
        </button>
        <button class="btn-icon del" type="button" title="Usuń">
          <i class="icon--fa6-solid icon--fa6-solid--trash"></i>
        </button>
      </div>`;
    onRowButtons(el, { '.edit': () => openGalleryModal(g.id), '.del': () => deleteGalleryItem(g.id) });

    if (cat !== 'all') setupGalleryDrag(el);
    listEl.appendChild(el);
  });
}

/* Counts */
function updateGalleryCounts() {
  const total = State.gallery.length;
  const cnt = document.getElementById('galleryCount');
  if (cnt) cnt.textContent = total;

  const all = document.getElementById('gCount-all');
  if (all) all.textContent = total;

  Object.keys(GALLERY_CATS).forEach(cat => {
    const el = document.getElementById(`gCount-${cat}`);
    if (el) el.textContent = State.gallery.filter(g => g.cat === cat).length;
  });

  const ov = document.getElementById('overviewGallery');
  if (ov) ov.textContent = total;
}

/* Drag and drop (per category) */
function setupGalleryDrag(el) {
  el.addEventListener('dragstart', e => {
    galleryDragSrc = el;
    setTimeout(() => el.classList.add('dragging'), 0);
    e.dataTransfer.effectAllowed = 'move';
  });

  el.addEventListener('dragend', () => {
    el.classList.remove('dragging');
    document.querySelectorAll('#galleryList .drag-item')
      .forEach(i => i.classList.remove('drag-over'));
    galleryDragSrc = null;
  });

  el.addEventListener('dragover', e => {
    e.preventDefault();
    if (galleryDragSrc && galleryDragSrc !== el) {
      el.classList.add('drag-over');
    }
  });

  el.addEventListener('dragleave', () => el.classList.remove('drag-over'));

  el.addEventListener('drop', async e => {
    e.preventDefault();
    el.classList.remove('drag-over');
    if (!galleryDragSrc || galleryDragSrc === el) return;

    const listEl  = el.parentElement;
    const items   = [...listEl.querySelectorAll('.drag-item')];
    const fromIdx = items.indexOf(galleryDragSrc);
    const toIdx   = items.indexOf(el);
    if (fromIdx === -1 || toIdx === -1) return;

    if (fromIdx < toIdx) {
      listEl.insertBefore(galleryDragSrc, el.nextSibling);
    } else {
      listEl.insertBefore(galleryDragSrc, el);
    }

    await reorderGalleryCategory(activeGalleryCat);
  });
}

async function reorderGalleryCategory(cat) {
  const listEl = document.getElementById('galleryList');
  const items  = [...listEl.querySelectorAll('.drag-item')];
  const ids    = items.map(el => el.dataset.id);

  /* Update state for this category only */
  const others     = State.gallery.filter(g => g.cat !== cat);
  const reordered  = ids
    .map(id => State.gallery.find(g => g.id === id))
    .filter(Boolean)
    .map((g, i) => ({ ...g, order: i }));

  State.gallery = [...others, ...reordered];

  /* Batch write */
  try {
    const batch = db.batch();
    reordered.forEach((g, i) => {
      batch.update(db.collection('gallery').doc(g.id), { order: i });
    });
    await batch.commit();
    toast('Kolejność zapisana');
  } catch (err) {
    toast('Błąd zapisu kolejności: ' + err.message, 'error');
  }
}

/* Modal */
function openGalleryModal(id = null) {
  editGalleryId = id;
  const m = document.getElementById('galleryModal');
  m.classList.add('open');

  if (id) {
    const g = State.gallery.find(x => x.id === id);
    document.getElementById('gUrl').value   = g.imageUrl || '';
    document.getElementById('gTitle').value = g.title    || '';
    document.getElementById('gCat').value   = g.cat      || '';
    document.getElementById('gDesc').value  = g.desc     || '';
    document.getElementById('gTools').value = g.tools    || '';
    document.getElementById('gTime').value  = g.time     || '';
    document.getElementById('gYear').value  = g.year     || '';
    document.getElementById('gVideo').value = g.videoUrl || '';
    // Older entries kept the video link in the cover field: move it where it belongs
    if (g.imageUrl && parseVideo(g.imageUrl)) {
      if (!g.videoUrl) document.getElementById('gVideo').value = g.imageUrl;
      document.getElementById('gUrl').value = '';
    }
    const guess = parseVideo(g.videoUrl || g.imageUrl);
    document.getElementById('gVertical').value = (typeof g.vertical === 'boolean' ? g.vertical : !!guess?.short) ? '1' : '0';
  } else {
    document.getElementById('galleryForm').reset();
    if (activeGalleryCat !== 'all') document.getElementById('gCat').value = activeGalleryCat;
  }
  syncGalleryKind();

  setTimeout(() => document.getElementById(id || activeGalleryCat !== 'all' ? 'gUrl' : 'gCat').focus(), 100);
}

/* Videos: a YouTube link or an uploaded file, the cover is optional */
const isFilmCat = () => document.getElementById('gCat').value === 'film';

function syncGalleryKind() {
  const film = isFilmCat();
  document.getElementById('gVideoBox').hidden = !film;
  document.getElementById('gVideo').required  = film;
  document.getElementById('gUrl').required    = !film;
  document.getElementById('gUrlLabel').textContent = film
    ? 'Okładka (opcjonalnie, bez niej użyję klatki z filmu)'
    : 'Adres zdjęcia *';
  document.getElementById('galleryModalTitle').textContent =
    `${editGalleryId ? 'Edytuj' : 'Dodaj'} ${film ? 'film' : 'zdjęcie'}`;
  updateGalleryPreview(document.getElementById('gUrl').value.trim());
}

document.getElementById('gCat').addEventListener('change', syncGalleryKind);

document.getElementById('gVideo').addEventListener('input', e => {
  const v = parseVideo(e.target.value);
  if (v?.short) document.getElementById('gVertical').value = '1';
  updateGalleryPreview(document.getElementById('gUrl').value.trim());
});

function closeGalleryModal() {
  document.getElementById('galleryModal').classList.remove('open');
  editGalleryId = null;
}

document.getElementById('gUrl').addEventListener('input', e => {
  updateGalleryPreview(e.target.value.trim());
});

function updateGalleryPreview(url) {
  const wrap = document.getElementById('galleryImgPreview');
  if (!wrap) return;
  if (url && parseVideo(url)) url = '';
  if (!url && isFilmCat()) {
    const v = parseVideo(document.getElementById('gVideo').value);
    url = v?.poster || '';
    if (v && !url) {
      wrap.innerHTML = `<div class="img-preview-placeholder"><i class="icon--fa6-regular icon--fa6-regular--image"></i>${v.kind === 'tiktok' ? 'TikTok nie udostępnia miniatur.' : 'Ten film nie ma automatycznej miniatury.'} Wgraj okładkę (np. zrzut klatki) albo zostaw pustą, wtedy w galerii pojawi się ciemna karta z przyciskiem odtwarzania.</div>`;
      return;
    }
  }
  if (url) {
    wrap.innerHTML = `<img src="${escHtml(url)}" alt="podgląd"
      onerror="this.parentElement.innerHTML='<div class=\\'img-preview-placeholder\\'><i class=\\'icon--fa6-solid icon--fa6-solid--triangle-exclamation\\'></i>Nie można załadować obrazu</div>'">`;
  } else {
    wrap.innerHTML = `<div class="img-preview-placeholder">
      <i class="icon--fa6-regular icon--fa6-regular--image"></i>Wklej adres, aby zobaczyć podgląd</div>`;
  }
}

/* Save */
document.getElementById('galleryForm').addEventListener('submit', async e => {
  e.preventDefault();
  const film  = isFilmCat();
  // A video link pasted into the cover field: move it to the video field, a cover must be an image
  const coverInput = document.getElementById('gUrl');
  if (parseVideo(coverInput.value)) {
    const videoInput = document.getElementById('gVideo');
    if (film && !videoInput.value.trim()) {
      videoInput.value = coverInput.value.trim();
      if (parseVideo(videoInput.value)?.short) document.getElementById('gVertical').value = '1';
    }
    coverInput.value = '';
    if (!film) {
      toast('W polu zdjęcia jest link do filmu. Wybierz kategorię „Filmy i shorty” albo wklej adres obrazka.', 'error');
      syncGalleryKind();
      return;
    }
    toast('Link do filmu przeniesiony z pola okładki do pola filmu');
  }
  const video = film ? parseVideo(document.getElementById('gVideo').value) : null;
  if (film && !video) {
    const raw = document.getElementById('gVideo').value.trim();
    toast(window.creatiooVideo?.isTiktokShort(raw)
      ? 'To skrócony link z TikToka. Otwórz go w przeglądarce i wklej pełny adres (z /video/ i numerem).'
      : 'Nieobsługiwany link. Wklej link z YouTube, TikToka albo plik .mp4', 'error');
    return;
  }

  const btn = document.getElementById('gallerySaveBtn');
  btn.disabled    = true;
  btn.textContent = 'Zapisuję...';

  const cat = document.getElementById('gCat').value;

  const data = {
    imageUrl: document.getElementById('gUrl').value.trim(),
    title:    document.getElementById('gTitle').value.trim(),
    cat,
    catLabel: GALLERY_CATS[cat] || cat,
    desc:     document.getElementById('gDesc').value.trim(),
    tools:    document.getElementById('gTools').value.trim(),
    time:     document.getElementById('gTime').value.trim(),
    year:     document.getElementById('gYear').value.trim(),
  };

  if (film) {
    data.videoUrl = document.getElementById('gVideo').value.trim();
    data.vertical = document.getElementById('gVertical').value === '1';
  } else if (editGalleryId && State.gallery.find(g => g.id === editGalleryId)?.videoUrl) {
    data.videoUrl = firebase.firestore.FieldValue.delete();
    data.vertical = firebase.firestore.FieldValue.delete();
  }

  try {
    if (editGalleryId) {
      await db.collection('gallery').doc(editGalleryId).update(data);
      toast(film ? 'Film zaktualizowany' : 'Zdjęcie zaktualizowane');
    } else {
      /* New item gets the next order number in its category */
      const catItems = State.gallery.filter(g => g.cat === cat);
      data.order = catItems.length;
      await db.collection('gallery').add(data);
      toast(film ? 'Film dodany' : 'Zdjęcie dodane');
    }
    closeGalleryModal();
    await loadGallery();
    updateOverview();
  } catch (err) {
    toast('Błąd zapisu: ' + err.message, 'error');
  }

  btn.disabled    = false;
  btn.textContent = 'Zapisz';
});

/* Delete */
function deleteGalleryItem(id) {
  const g = State.gallery.find(x => x.id === id);
  confirm(`Usunąć „${g?.title || 'to zdjęcie'}"?`, async () => {
    try {
      await db.collection('gallery').doc(id).delete();
      toast('Zdjęcie usunięte');
      await loadGallery();
      updateOverview();
    } catch (e) {
      toast('Błąd usuwania', 'error');
    }
  });
}




/* Cloudinary upload, signed. Cloudinary takes a file only with a signature made from the
   account's secret, which never reaches the browser: lab.creatioo.pl checks that the owner
   is signed in here and signs each upload (server/studio.ts in the creatioo-lab repository). */

const CLOUDINARY_SIGNER = 'https://lab.creatioo.pl/api/studio/upload-signature';
const MAX_UPLOAD_MB = 5;

/** The form for one upload: the file plus a fresh signature for the signed-in owner. */
async function signedUploadForm(file) {
  const user = auth && auth.currentUser;
  if (!user) throw new Error('Zaloguj się ponownie.');
  let res;
  try {
    res = await fetch(CLOUDINARY_SIGNER, { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
  } catch (e) {
    throw new Error('Brak połączenia z serwerem uploadu.');
  }
  if (res.status === 401) throw new Error('Sesja wygasła. Zaloguj się ponownie.');
  if (!res.ok) throw new Error('Serwer uploadu jest chwilowo niedostępny.');
  const s = await res.json();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', s.apiKey);
  formData.append('timestamp', s.timestamp);
  formData.append('upload_preset', s.uploadPreset);
  formData.append('signature', s.signature);
  return { formData, endpoint: `https://api.cloudinary.com/v1_1/${s.cloudName}` };
}

async function uploadToCloudinary(file) {
  const { formData, endpoint } = await signedUploadForm(file);
  const res = await fetch(`${endpoint}/image/upload`, { method: 'POST', body: formData });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'Upload nie powiódł się.');
  }
  const data = await res.json();
  return data.secure_url;
}

function setupCloudinaryUpload({ fileInputId, urlInputId, btnId, previewFn }) {
  const fileInput = document.getElementById(fileInputId);
  const urlInput = document.getElementById(urlInputId);
  const btn = document.getElementById(btnId);
  if (!fileInput || !urlInput || !btn) return;

  const originalLabel = btn.innerHTML;
  btn.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast('Dozwolone formaty: JPG, PNG, WebP', 'error');
      fileInput.value = '';
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      toast(`Plik jest większy niż ${MAX_UPLOAD_MB}MB`, 'error');
      fileInput.value = '';
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="icon--fa6-solid icon--fa6-solid--spinner fa-spin"></i> Wysyłanie...';

    try {
      const url = await uploadToCloudinary(file);
      urlInput.value = url;
      if (typeof previewFn === 'function') previewFn(url);
      toast('Plik przesłany na Cloudinary');
    } catch (err) {
      toast('Błąd uploadu: ' + err.message, 'error');
    } finally {
      fileInput.value = '';
      btn.disabled = false;
      btn.innerHTML = originalLabel;
    }
  });
}

setupCloudinaryUpload({ fileInputId: 'cFile', urlInputId: 'cUrl', btnId: 'cUploadBtn', previewFn: updateClientPreview });
setupCloudinaryUpload({ fileInputId: 'pFile', urlInputId: 'pUrl', btnId: 'pUploadBtn', previewFn: updateProjectPreview });

/* Video upload to Cloudinary, with progress shown on the button */
const MAX_VIDEO_MB = 100;

async function uploadVideoToCloudinary(file, onProgress) {
  const { formData, endpoint } = await signedUploadForm(file);
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${endpoint}/video/upload`);
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch (e) {}
      if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) resolve(data.secure_url);
      else reject(new Error(data.error?.message || 'Upload nie powiódł się.'));
    };
    xhr.onerror = () => reject(new Error('Brak połączenia z Cloudinary.'));
    xhr.send(formData);
  });
}

(() => {
  const fileInput = document.getElementById('gVideoFile');
  const urlInput  = document.getElementById('gVideo');
  const btn       = document.getElementById('gVideoUploadBtn');
  if (!fileInput || !urlInput || !btn) return;
  const originalLabel = btn.innerHTML;
  btn.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      toast('Dozwolone formaty: MP4, WebM, MOV', 'error');
      fileInput.value = '';
      return;
    }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      toast(`Film jest większy niż ${MAX_VIDEO_MB}MB. Wrzuć go na YouTube i wklej link.`, 'error');
      fileInput.value = '';
      return;
    }

    btn.disabled = true;
    const label = p => { btn.innerHTML = `<i class="icon--fa6-solid icon--fa6-solid--spinner fa-spin"></i> Wysyłanie... ${p}%`; };
    label(0);
    try {
      urlInput.value = await uploadVideoToCloudinary(file, label);
      urlInput.dispatchEvent(new Event('input'));
      toast('Film przesłany na Cloudinary');
    } catch (err) {
      toast('Błąd uploadu: ' + err.message, 'error');
    } finally {
      fileInput.value = '';
      btn.disabled = false;
      btn.innerHTML = originalLabel;
    }
  });
})();
setupCloudinaryUpload({ fileInputId: 'gFile', urlInputId: 'gUrl', btnId: 'gUploadBtn', previewFn: updateGalleryPreview });