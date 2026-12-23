'use strict';

const KEY = 'lms_data';
const FINE_PER_DAY = 5;   // BDT
const LOAN_DAYS = 14;
const LOGIN = { user: 'admin', pass: 'admin123' };   // screen lock only

const $ = (s) => document.querySelector(s);
// Escape text before putting it into HTML
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ---------- Dates (YYYY-MM-DD, local time) ---------- */
const isoDate = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  .map((n) => String(n).padStart(2, '0')).join('-');
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };
const today = () => addDays(0);
const daysLate = (loan) =>
  Math.max(0, Math.round((Date.parse(loan.returned || today()) - Date.parse(loan.due)) / 86400000));
const fine = (loan) => daysLate(loan) * FINE_PER_DAY;

/* ---------- Extra sample records ---------- */
const MORE_BOOKS = `Devdas|Sarat Chandra Chattopadhyay|Novel|4
Shesher Kobita|Rabindranath Tagore|Novel|3
Lalsalu|Syed Waliullah|Novel|2
Hajar Bochor Dhore|Zahir Raihan|Novel|5
Padma Nadir Majhi|Manik Bandopadhyay|Novel|3
Deyal|Humayun Ahmed|Novel|4
Himu|Humayun Ahmed|Novel|5
Agnibina|Kazi Nazrul Islam|Poetry|3
Banalata Sen|Jibanananda Das|Poetry|2
Ekattorer Dinguli|Jahanara Imam|History|4
Sapiens|Yuval Noah Harari|History|2
Cosmos|Carl Sagan|Science|2
The Origin of Species|Charles Darwin|Science|1
Clean Code|Robert C. Martin|Computer|3
Eloquent JavaScript|Marijn Haverbeke|Computer|2
The Alchemist|Paulo Coelho|Fiction|3
Animal Farm|George Orwell|Fiction|4`;
const MORE_MEMBERS = ['Nusrat Jahan', 'Rakib Islam', 'Sadia Akter', 'Mahmud Karim', 'Farhana Haque',
  'Imran Hossain', 'Sumaiya Sultana', 'Arif Chowdhury', 'Tahmina Begum', 'Sabbir Ahmed', 'Mitu Das', 'Fahim Kabir'];

function addSamples(data) {
  const id = (p) => p + String(++data.seq[p]).padStart(3, '0');
  MORE_BOOKS.split('\n').forEach((line, i) => {
    const [title, author, category, total] = line.split('|');
    if (data.books.some((b) => b.title === title)) return;
    data.books.push({ id: id('B'), title, author, category, total: Number(total), isbn: 'SAMPLE-' + (101 + i) });
  });
  MORE_MEMBERS.forEach((name, i) => {
    const email = name.split(' ')[0].toLowerCase() + '@example.com';
    if (data.members.some((m) => m.email === email)) return;
    data.members.push({ id: id('M'), name, email, phone: '019000000' + (10 + i), joined: addDays(-i * 7) });
  });
  return data;
}

/* ---------- Storage ---------- */
// Sample records, used only when nothing is saved yet
function sampleData() {
  return addSamples({
    seq: { B: 3, M: 2, L: 1 },
    books: [
      { id: 'B001', title: 'Pather Panchali', author: 'Bibhutibhushan Bandyopadhyay', isbn: 'SAMPLE-001', category: 'Novel', total: 3 },
      { id: 'B002', title: 'Gitanjali', author: 'Rabindranath Tagore', isbn: 'SAMPLE-002', category: 'Poetry', total: 2 },
      { id: 'B003', title: 'A Brief History of Time', author: 'Stephen Hawking', isbn: 'SAMPLE-003', category: 'Science', total: 1 }
    ],
    members: [
      { id: 'M001', name: 'Ayesha Rahman', phone: '01700000001', email: 'ayesha@example.com', joined: addDays(-90) },
      { id: 'M002', name: 'Tanvir Hasan', phone: '01800000002', email: 'tanvir@example.com', joined: addDays(-40) }
    ],
    // One overdue loan so you can see fines working
    loans: [
      { id: 'L001', bookId: 'B001', memberId: 'M001', book: 'Pather Panchali', member: 'Ayesha Rahman', issued: addDays(-20), due: addDays(-6), returned: '' }
    ]
  });
}

function load() {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try {
      const data = JSON.parse(raw);
      if (isValid(data)) return data;
    } catch (e) { /* handled below */ }
    localStorage.setItem(KEY + '_damaged', raw);   // keep a copy, do not lose it
    alert('Saved data was damaged. A copy was kept and sample data loaded.');
  }
  const data = sampleData();
  localStorage.setItem(KEY, JSON.stringify(data));
  return data;
}

// Check the shape of stored or imported data
function isValid(d) {
  const has = (list, keys) => Array.isArray(list) &&
    list.every((r) => r && keys.every((k) => typeof r[k] === 'string'));
  return !!d && !!d.seq && ['B', 'M', 'L'].every((k) => Number.isInteger(d.seq[k])) &&
    has(d.books, ['id', 'title', 'author', 'isbn', 'category']) &&
    d.books.every((b) => Number.isInteger(b.total) && b.total >= 0) &&
    has(d.members, ['id', 'name', 'phone', 'email', 'joined']) &&
    has(d.loans, ['id', 'bookId', 'memberId', 'book', 'member', 'issued', 'due', 'returned']) &&
    d.loans.filter((l) => !l.returned).every((l) =>
      d.books.some((b) => b.id === l.bookId) && d.members.some((m) => m.id === l.memberId));
}

let db = load();
let view = 'dashboard';
let sort = { col: -1, dir: 1 };

function save(message) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    toast(message);
  } catch (e) {
    db = load();   // undo the unsaved change
    toast('Could not save. Browser storage may be full.', true);
  }
  render();
}

const nextId = (p) => p + String(++db.seq[p]).padStart(3, '0');
const activeLoans = (key, id) => db.loans.filter((l) => !l.returned && l[key] === id);
const available = (book) => book.total - activeLoans('bookId', book.id).length;

/* ---------- Messages and modal ---------- */
let toastTimer;
function toast(text, bad) {
  const t = $('#toast');
  t.textContent = text;
  t.className = bad ? 'show bad' : 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 3000);
}

let submitHandler;
// fields: {name, label, type, value, options}. onSave returns an error text or nothing.
function openModal(title, fields, onSave) {
  $('#modalTitle').textContent = title;
  $('#formError').textContent = '';
  $('#fields').innerHTML = fields.map((f) => {
    const input = f.options
      ? `<select name="${f.name}">${f.options.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>`
      : `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}">`;
    return `<label>${f.label}${input}</label>`;
  }).join('');
  submitHandler = onSave;
  $('#modal').showModal();
}

$('#modalForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const values = Object.fromEntries(new FormData(e.target));
  Object.keys(values).forEach((k) => {
    if (typeof values[k] === 'string') values[k] = values[k].trim();
    else delete values[k];   // the picture file is read in bookForm
  });
  const error = Object.values(values).includes('') ? 'Please fill in every field.' : submitHandler(values);
  if (error) $('#formError').textContent = error;
  else $('#modal').close();
});
$('#cancelBtn').onclick = () => $('#modal').close();

/* ---------- Book pictures ---------- */
// Shrink the chosen picture so it fits in localStorage
async function shrinkImage(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 200 / image.width, 300 / image.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}

// Put a picture (or a colored cover with the first letter) beside each title
function showCovers() {
  [...$('#table').rows].slice(1).forEach((tr) => {
    const book = db.books.find((b) => b.id === tr.cells[0].textContent);
    if (!book) return;
    const cover = document.createElement(book.cover ? 'img' : 'span');
    cover.className = 'cover';
    if (book.cover) {
      cover.src = book.cover;
      cover.alt = '';
    } else {
      cover.dataset.letter = book.title[0];
      cover.style.setProperty('--hue', (Number(book.id.slice(1)) * 47) % 360);
    }
    const change = document.createElement('button');
    change.className = 'cover-btn';
    change.title = 'Click to change picture';
    change.dataset.action = 'changeCover';
    change.dataset.id = book.id;
    change.append(cover);
    tr.cells[1].prepend(change);
    if (book.cover) {
      const clear = document.createElement('button');
      clear.className = 'cover-remove';
      clear.title = 'Remove picture';
      clear.setAttribute('aria-label', 'Remove picture');
      clear.dataset.action = 'removeCover';
      clear.dataset.id = book.id;
      change.after(clear);
    }
  });
}

// Open the file chooser and save the picture straight away
function changeCover(id) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = async () => {
    if (!input.files[0]) return;
    try {
      const picture = await shrinkImage(input.files[0]);
      const book = db.books.find((b) => b.id === id);
      if (!book) return;
      book.cover = picture;
      save('Picture changed.');
    } catch (e) {
      toast('That file could not be opened as a picture.', true);
    }
  };
  input.click();
}

function removeCover(id) {
  if (!confirm('Remove this picture?')) return;
  delete db.books.find((b) => b.id === id).cover;
  save('Picture removed.');
}

/* ---------- Books and members ---------- */
function bookForm(book) {
  const out = book ? activeLoans('bookId', book.id).length : 0;
  const fields = [['title', 'Title'], ['author', 'Author'], ['isbn', 'ISBN'], ['category', 'Category'], ['total', 'Total copies', 'number']]
    .map(([name, label, type]) => ({ name, label, type, value: book?.[name] }));
  fields.push({ name: 'cover', label: 'Book picture (optional)', type: 'file' });
  let picture = book?.cover;
  let reading = false;
  openModal(book ? `Edit ${book.id}` : 'Add book', fields, (v) => {
    if (reading) return 'The picture is still loading. Press Save again.';
    v.total = Number(v.total);
    if (picture) v.cover = picture;
    if (!Number.isInteger(v.total) || v.total < 1) return 'Total copies must be a whole number, 1 or more.';
    if (v.total < out) return `${out} copies are issued, so the total cannot be lower.`;
    if (!/^[\w-]+$/.test(v.isbn)) return 'ISBN can use letters, numbers and hyphens only.';
    if (db.books.some((b) => b !== book && b.isbn.toLowerCase() === v.isbn.toLowerCase())) return 'Another book has this ISBN.';
    if (book) Object.assign(book, v);
    else db.books.push({ id: nextId('B'), ...v });
    save('Book saved.');
  });
  const input = $('#fields input[type="file"]');
  input.accept = 'image/*';
  input.onchange = async () => {
    if (!input.files[0]) return;
    reading = true;
    try {
      picture = await shrinkImage(input.files[0]);
      $('#formError').textContent = '';
    } catch (e) {
      input.value = '';
      $('#formError').textContent = 'That file could not be opened as a picture.';
    }
    reading = false;
  };
}

function memberForm(member) {
  const fields = [['name', 'Name'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['joined', 'Join date', 'date']]
    .map(([name, label, type]) => ({ name, label, type, value: member ? member[name] : (name === 'joined' ? today() : '') }));
  openModal(member ? `Edit ${member.id}` : 'Add member', fields, (v) => {
    if (!/^\+?[\d\s-]{6,20}$/.test(v.phone)) return 'Enter a valid phone number.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return 'Enter a valid email address.';
    if (v.joined > today()) return 'Join date cannot be in the future.';
    if (member) Object.assign(member, v);
    else db.members.push({ id: nextId('M'), ...v });
    save('Member saved.');
  });
}

function remove(listName, key, id) {
  if (activeLoans(key, id).length) return toast('Cannot delete: there is an active issue.', true);
  if (!confirm(`Delete ${id}? This cannot be undone.`)) return;
  db[listName] = db[listName].filter((r) => r.id !== id);
  save('Deleted.');
}

/* ---------- Issue and return ---------- */
function issueForm() {
  const books = db.books.filter((b) => available(b) > 0);
  if (!books.length) return toast('No copies are available to issue.', true);
  if (!db.members.length) return toast('Add a member first.', true);
  openModal('Issue book', [
    { name: 'bookId', label: 'Book', options: books.map((b) => [b.id, `${b.title} (${available(b)} left)`]) },
    { name: 'memberId', label: 'Member', options: db.members.map((m) => [m.id, `${m.name} (${m.id})`]) },
    { name: 'due', label: 'Due date', type: 'date', value: addDays(LOAN_DAYS) }
  ], (v) => {
    const book = db.books.find((b) => b.id === v.bookId);
    const member = db.members.find((m) => m.id === v.memberId);
    if (!book || available(book) < 1) return 'No copy of this book is available.';
    if (v.due < today()) return 'Due date cannot be in the past.';
    if (activeLoans('memberId', member.id).some((l) => l.bookId === book.id)) return 'This member already has this book.';
    db.loans.push({ id: nextId('L'), ...v, book: book.title, member: member.name, issued: today(), returned: '' });
    save('Book issued.');
  });
}

function returnBook(id) {
  const loan = db.loans.find((l) => l.id === id);
  const due = fine(loan);
  if (!confirm(`Return "${loan.book}"?` + (due ? `\nCollect a fine of ${due} BDT.` : ''))) return;
  loan.returned = today();
  save('Book returned.');
}

/* ---------- Rendering ---------- */
const button = (action, id, text, cls = '') =>
  `<button class="${cls}" data-action="${action}" data-id="${esc(id)}">${text}</button>`;

function drawTable(heads, rows) {
  const mark = (i) => (i === sort.col ? (sort.dir > 0 ? ' ▲' : ' ▼') : '');
  $('#table').innerHTML = `<thead><tr>${heads.map((h, i) => `<th data-col="${i}">${h}${mark(i)}</th>`).join('')}</tr></thead><tbody>` +
    (rows.join('') || `<tr><td colspan="${heads.length}">No records found.</td></tr>`) + '</tbody>';
  if (sort.col >= 0 && rows.length) {
    const body = $('#table tbody');
    const text = (tr) => tr.cells[sort.col].textContent;
    body.append(...[...body.rows].sort((a, b) => sort.dir * text(a).localeCompare(text(b), undefined, { numeric: true })));
  }
}
// cells are escaped; actions is trusted button HTML
const row = (cells, actions, late) =>
  `<tr class="${late ? 'late' : ''}">${cells.map((c) => `<td>${esc(c)}</td>`).join('')}<td>${actions}</td></tr>`;

const matches = (record) =>
  Object.values(record).join(' ').toLowerCase().includes($('#search').value.trim().toLowerCase());

function loanRows(loans) {
  return loans.map((l) => {
    const late = daysLate(l);
    const status = l.returned ? `Returned ${l.returned}` : late ? `Overdue ${late} days` : 'Issued';
    return row([l.id, l.book, l.member, l.issued, l.due, status, `${fine(l)} BDT`],
      l.returned ? '' : button('return', l.id, 'Return') + button('renew', l.id, 'Renew', 'plain'), !l.returned && late);
  });
}
const LOAN_HEADS = ['ID', 'Book', 'Member', 'Issued', 'Due', 'Status', 'Fine', 'Action'];

// Fill the dropdown, keeping the current choice
function setFilter(options) {
  const old = $('#filter').value;
  $('#filter').innerHTML = options.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  if (options.some(([v]) => v === old)) $('#filter').value = old;
  return $('#filter').value;
}

function render() {
  const titles = { dashboard: 'Dashboard', books: 'Books', members: 'Members', loans: 'Issue and return' };
  const addText = { books: 'Add book', members: 'Add member', loans: 'Issue book' };
  $('#title').textContent = titles[view];
  $('#addBtn').textContent = addText[view] || '';
  $('#addBtn').hidden = view === 'dashboard';
  $('#filters').hidden = view === 'dashboard';
  $('#filter').hidden = view === 'members';
  $('#stats').hidden = view !== 'dashboard';
  $('#chart').hidden = view !== 'dashboard';
  document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('active', b.dataset.view === view));

  if (view === 'dashboard') {
    const out = db.loans.filter((l) => !l.returned);
    const late = out.filter((l) => daysLate(l));
    const total = db.books.reduce((sum, b) => sum + b.total, 0);
    const stats = [['Total books (copies)', total], ['Available books', total - out.length],
      ['Issued books', out.length], ['Total members', db.members.length], ['Overdue books', late.length]];
    $('#stats').innerHTML = stats.map(([label, n], i) =>
      `<div class="stat ${i === 4 && n ? 'alert' : ''}"><b>${n}</b>${label}</div>`).join('');
    drawTable(LOAN_HEADS, loanRows(late));   // overdue list
    countUp();
    const counts = {};
    db.books.forEach((b) => { counts[b.category] = (counts[b.category] || 0) + b.total; });
    const max = Math.max(1, ...Object.values(counts));
    $('#chart').innerHTML = '<h2>Copies by category</h2>' + Object.entries(counts).map(([name, n]) =>
      `<div class="bar"><span>${esc(name)}</span><i style="width:${n / max * 60}%"></i>${n}</div>`).join('');
  } else if (view === 'books') {
    const categories = [...new Set(db.books.map((b) => b.category))].sort();
    const chosen = setFilter([['', 'All categories'], ...categories.map((c) => [c, c])]);
    drawTable(['ID', 'Title', 'Author', 'ISBN', 'Category', 'Total', 'Available', 'Actions'],
      db.books.filter((b) => matches(b) && (!chosen || b.category === chosen)).map((b) =>
        row([b.id, b.title, b.author, b.isbn, b.category, b.total, available(b)],
          button('editBook', b.id, 'Edit', 'plain') + button('delBook', b.id, 'Delete', 'danger'))));
    showCovers();
  } else if (view === 'members') {
    drawTable(['ID', 'Name', 'Phone', 'Email', 'Joined', 'Actions'],
      db.members.filter(matches).map((m) =>
        row([m.id, m.name, m.phone, m.email, m.joined],
          button('history', m.id, 'History') + button('editMember', m.id, 'Edit', 'plain') + button('delMember', m.id, 'Delete', 'danger'))));
  } else {
    const chosen = setFilter([['', 'Full history'], ['active', 'Issued now'], ['late', 'Overdue'], ['done', 'Returned']]);
    const tests = { active: (l) => !l.returned, late: (l) => !l.returned && daysLate(l), done: (l) => l.returned };
    drawTable(LOAN_HEADS, loanRows(db.loans.filter((l) => matches(l) && (!chosen || tests[chosen](l))).reverse()));
  }
}

// Dashboard numbers count up from zero
function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.stat b').forEach((el) => {
    const end = Number(el.textContent);
    let start;
    const step = (time) => {
      start ??= time;
      const progress = Math.min((time - start) / 800, 1);
      el.textContent = Math.round(end * progress);
      if (progress < 1) requestAnimationFrame(step);
    };
    el.textContent = 0;
    requestAnimationFrame(step);
  });
}

/* ---------- Backup ---------- */
$('#exportBtn').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  link.download = `library-backup-${today()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast('Backup downloaded.');
};
$('#importBtn').onclick = () => $('#importFile').click();
$('#importFile').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';   // allow choosing the same file again
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!isValid(data)) throw new Error('bad shape');
    if (!confirm('Replace ALL current data with this backup?')) return;
    db = data;
    save('Backup restored.');
  } catch (err) {
    toast('That file is not a valid library backup.', true);
  }
};

/* ---------- Theme, samples, CSV ---------- */
document.documentElement.dataset.theme = localStorage.getItem('lms_theme') || 'light';
$('#themeBtn').onclick = () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('lms_theme', theme);
};
$('#sampleBtn').onclick = () => {
  if (!confirm('Add sample books and members to your data?')) return;
  addSamples(db);
  save('Sample records added.');
};
$('#csvBtn').onclick = () => {
  const cell = (c) => {
    let t = c.textContent;
    if (/^[=+\-@]/.test(t)) t = "'" + t;   // stop spreadsheet formulas
    return `"${t.replace(/"/g, '""')}"`;
  };
  const csv = [...$('#table').rows].map((r) => [...r.cells].slice(0, -1).map(cell).join(',')).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  link.download = `${view}-${today()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

/* ---------- Events and login ---------- */
const actions = {
  editBook: (id) => bookForm(db.books.find((b) => b.id === id)),
  delBook: (id) => remove('books', 'bookId', id),
  editMember: (id) => memberForm(db.members.find((m) => m.id === id)),
  delMember: (id) => remove('members', 'memberId', id),
  return: returnBook,
  changeCover,
  removeCover,
  renew: (id) => {
    const loan = db.loans.find((l) => l.id === id);
    if (daysLate(loan)) return toast('Overdue books cannot be renewed. Return it first.', true);
    if (loan.renewed >= 2) return toast('This loan has already been renewed twice.', true);
    if (!confirm(`Add ${LOAN_DAYS} days to the due date?`)) return;
    const due = new Date(loan.due + 'T00:00');
    due.setDate(due.getDate() + LOAN_DAYS);
    loan.due = isoDate(due);
    loan.renewed = (loan.renewed || 0) + 1;
    save('Due date extended.');
  },
  history: (id) => {
    view = 'loans';
    sort.col = -1;
    $('#filter').innerHTML = '';
    $('#search').value = id;
    render();
  }
};
$('#table').onclick = (e) => {
  const { col } = e.target.dataset;
  if (col !== undefined && e.target.textContent.indexOf('Action') !== 0) {
    sort = { col: Number(col), dir: sort.col === Number(col) ? -sort.dir : 1 };
    return render();
  }
  const { action, id } = e.target.dataset;
  if (action) actions[action](id);
};
$('nav').onclick = (e) => {
  if (!e.target.dataset.view) return;
  view = e.target.dataset.view;
  $('#search').value = '';
  sort.col = -1;
  $('#filter').innerHTML = '';
  render();
};
$('#addBtn').onclick = () => ({ books: () => bookForm(), members: () => memberForm(), loans: issueForm })[view]();
$('#search').oninput = render;
$('#filter').onchange = render;

function showApp(unlocked) {
  $('#login').hidden = unlocked;
  $('#app').hidden = !unlocked;
  if (unlocked) render();
}
$('#loginForm').onsubmit = (e) => {
  e.preventDefault();
  const { user, pass } = e.target;
  if (user.value.trim() !== LOGIN.user || pass.value !== LOGIN.pass) {
    $('#loginError').textContent = 'Wrong username or password.';
    return;
  }
  sessionStorage.setItem('lms_open', '1');
  e.target.reset();
  $('#loginError').textContent = '';
  showApp(true);
};
$('#logoutBtn').onclick = () => { sessionStorage.removeItem('lms_open'); showApp(false); };

// Reload if another tab changes the data, so it is not overwritten
window.addEventListener('storage', (e) => { if (e.key === KEY) location.reload(); });

showApp(sessionStorage.getItem('lms_open') === '1');