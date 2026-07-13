const express = require('express');
const path    = require('path');
const fs      = require('fs');

const app  = express();
const PORT = process.env.PORT || 3000;

// Mounted subpath, e.g. "/annotation/kobani/dictionary" — leave BASE_PATH unset/empty for local
// testing at the domain root. Trailing slashes are stripped so both forms work the same.
const BASE_PATH = (process.env.BASE_PATH || '').replace(/\/+$/, '');

// Shared PIN gating write access. Only two trusted collaborators use this — reading stays public.
const ANNOTATOR_PIN = process.env.ANNOTATOR_PIN || '1234placeholder';

app.use(express.json({ limit: '1mb' }));

const WORDS_PATH   = path.join(__dirname, 'data', 'words.json');
const LANGS_PATH   = path.join(__dirname, 'data', 'languages.json');
const HISTORY_PATH = path.join(__dirname, 'data', 'history.jsonl');

let wordsData = [];
let langsData = [];

function loadData() {
  try { wordsData = JSON.parse(fs.readFileSync(WORDS_PATH, 'utf8')); } catch { wordsData = []; }
  try { langsData = JSON.parse(fs.readFileSync(LANGS_PATH, 'utf8')); } catch { langsData = []; }
  console.log(`✅ Loaded ${wordsData.length} words, ${langsData.length} languages`);
}
loadData();

function saveWords() { fs.writeFileSync(WORDS_PATH, JSON.stringify(wordsData, null, 2)); }
function saveLangs()  { fs.writeFileSync(LANGS_PATH, JSON.stringify(langsData, null, 2)); }

// ── Change history ─────────────────────────────────────────────────────────────
// Every create/update/delete/restore is appended here (before + after snapshot) so nothing
// a collaborator writes is ever silently lost, even though writes apply immediately.
function appendHistory(record) {
  fs.appendFileSync(HISTORY_PATH, JSON.stringify({ at: new Date().toISOString(), ...record }) + '\n');
}
function readHistory(type, id) {
  if (!fs.existsSync(HISTORY_PATH)) return [];
  return fs.readFileSync(HISTORY_PATH, 'utf8')
    .split('\n').filter(Boolean).map(l => JSON.parse(l))
    .filter(r => r.type === type && String(r.id) === String(id))
    .reverse(); // newest first
}

// ── Access control ───────────────────────────────────────────────────────────
function requirePin(req, res, next) {
  if (req.get('X-Annotator-Pin') !== ANNOTATOR_PIN) return res.status(401).json({ error: 'Invalid PIN' });
  next();
}
function annotatorName(req) {
  return (req.get('X-Annotator-Name') || 'unknown').toString().trim().slice(0, 60) || 'unknown';
}

function nextId() { return wordsData.length ? Math.max(...wordsData.map(w => w.id||0)) + 1 : 1; }

function emptyWord(overrides) {
  return {
    id: nextId(), word: '', lang: 'ku-kb', phonetic: '',
    pos: '', gender: '', number: '', case: '', tense: '', aspect: '',
    mood: '', transitivity: '', voice: '', person: '',
    root: '', etymology: '', semantic_field: '', register: '',
    dialect_note: '', dialect: 'Kobanî', examples: [], translations: [],
    notes: '', source: '', ...(overrides||{})
  };
}

const MAX_TEXT = 500;
function validateWord(d) {
  if (!d.word || !String(d.word).trim()) return 'word is required';
  if (String(d.word).length > MAX_TEXT) return 'word is too long';
  if (!d.lang) return 'lang is required';
  if (d.translations && d.translations.length > 100) return 'too many translations';
  if (d.examples && d.examples.length > 100) return 'too many examples';
  return null;
}

const router = express.Router();
router.use(express.static(path.join(__dirname, 'public')));

// ── Search ────────────────────────────────────────────────────────────────────
router.get('/api/search', (req, res) => {
  const { q = '', lang } = req.query;
  if (!q.trim()) return res.json([]);
  const query = q.toLowerCase().trim();
  const results = wordsData.filter(entry => {
    if (!lang || entry.lang === lang) {
      if (entry.word.toLowerCase().includes(query)) return true;
    }
    return entry.translations.some(t => t.text.toLowerCase().includes(query));
  });
  res.json(results.slice(0, 30));
});

router.get('/api/word/:id', (req, res) => {
  const entry = wordsData.find(w => w.id === parseInt(req.params.id));
  if (!entry) return res.status(404).json({ error: 'Not found' });
  res.json(entry);
});

router.get('/api/words', (req, res) => {
  const { lang = 'ku-kb', pos, page = 1, limit = 20, q } = req.query;
  let filtered = wordsData.filter(w => w.lang === lang);
  if (pos) filtered = filtered.filter(w => w.pos === pos);
  if (q)   filtered = filtered.filter(w => w.word.toLowerCase().includes(q.toLowerCase()));
  filtered.sort((a, b) => a.word.localeCompare(b.word, 'ku'));
  const total = filtered.length;
  const start = (parseInt(page)-1)*parseInt(limit);
  res.json({ total, page: parseInt(page), limit: parseInt(limit), words: filtered.slice(start, start+parseInt(limit)) });
});

router.post('/api/words', requirePin, (req, res) => {
  const err = validateWord(req.body);
  if (err) return res.status(400).json({ error: err });
  const entry = emptyWord(req.body);
  wordsData.push(entry);
  saveWords();
  appendHistory({ type: 'word', id: entry.id, action: 'create', user: annotatorName(req), before: null, after: entry });
  res.status(201).json(entry);
});

router.put('/api/words/:id', requirePin, (req, res) => {
  const idx = wordsData.findIndex(w => w.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const before = { ...wordsData[idx] };
  const merged = { ...wordsData[idx], ...req.body, id: wordsData[idx].id };
  const err = validateWord(merged);
  if (err) return res.status(400).json({ error: err });
  wordsData[idx] = merged;
  saveWords();
  appendHistory({ type: 'word', id: wordsData[idx].id, action: 'update', user: annotatorName(req), before, after: wordsData[idx] });
  res.json(wordsData[idx]);
});

router.delete('/api/words/:id', requirePin, (req, res) => {
  const idx = wordsData.findIndex(w => w.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const before = wordsData[idx];
  wordsData.splice(idx, 1);
  saveWords();
  appendHistory({ type: 'word', id: before.id, action: 'delete', user: annotatorName(req), before, after: null });
  res.json({ success: true });
});

router.get('/api/words/:id/history', (req, res) => {
  res.json(readHistory('word', parseInt(req.params.id)));
});

router.post('/api/words/:id/restore', requirePin, (req, res) => {
  const id = parseInt(req.params.id);
  const record = readHistory('word', id).find(r => r.at === req.body.at);
  if (!record) return res.status(404).json({ error: 'History entry not found' });
  const idx = wordsData.findIndex(w => w.id === id);
  const currentBefore = idx === -1 ? null : { ...wordsData[idx] };
  if (record.before === null) {
    if (idx !== -1) wordsData.splice(idx, 1);
  } else if (idx === -1) {
    wordsData.push(record.before);
  } else {
    wordsData[idx] = { ...record.before, id };
  }
  saveWords();
  appendHistory({ type: 'word', id, action: 'restore', user: annotatorName(req), before: currentBefore, after: record.before });
  res.json({ success: true, word: record.before });
});

// ── Languages ─────────────────────────────────────────────────────────────────
router.get('/api/languages', (req, res) => res.json(langsData));

router.post('/api/languages', requirePin, (req, res) => {
  const { code, name, flag, dir } = req.body;
  if (!code || !name) return res.status(400).json({ error: 'code and name required' });
  if (!/^[a-zA-Z0-9_-]{1,20}$/.test(code)) return res.status(400).json({ error: 'code must be 1-20 letters/digits/-/_' });
  if (name.length > 60) return res.status(400).json({ error: 'name is too long' });
  if (langsData.find(l => l.code === code)) return res.status(409).json({ error: 'Code already exists' });
  const lang = { code, name, flag: flag||'🌐', dir: dir||'ltr', builtin: false };
  langsData.push(lang);
  saveLangs();
  appendHistory({ type: 'language', id: code, action: 'create', user: annotatorName(req), before: null, after: lang });
  res.status(201).json(lang);
});

router.put('/api/languages/:code', requirePin, (req, res) => {
  const idx = langsData.findIndex(l => l.code === req.params.code);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const before = { ...langsData[idx] };
  langsData[idx] = { ...langsData[idx], ...req.body, code: langsData[idx].code };
  saveLangs();
  appendHistory({ type: 'language', id: req.params.code, action: 'update', user: annotatorName(req), before, after: langsData[idx] });
  res.json(langsData[idx]);
});

router.delete('/api/languages/:code', requirePin, (req, res) => {
  const lang = langsData.find(l => l.code === req.params.code);
  if (!lang) return res.status(404).json({ error: 'Not found' });
  if (lang.builtin) return res.status(403).json({ error: 'Cannot delete builtin language' });
  langsData = langsData.filter(l => l.code !== req.params.code);
  saveLangs();
  appendHistory({ type: 'language', id: req.params.code, action: 'delete', user: annotatorName(req), before: lang, after: null });
  res.json({ success: true });
});

router.get('/api/languages/:code/history', (req, res) => {
  res.json(readHistory('language', req.params.code));
});

router.post('/api/languages/:code/restore', requirePin, (req, res) => {
  const code = req.params.code;
  const record = readHistory('language', code).find(r => r.at === req.body.at);
  if (!record) return res.status(404).json({ error: 'History entry not found' });
  const idx = langsData.findIndex(l => l.code === code);
  const currentBefore = idx === -1 ? null : { ...langsData[idx] };
  if (record.before === null) {
    if (idx !== -1) langsData.splice(idx, 1);
  } else if (idx === -1) {
    langsData.push(record.before);
  } else {
    langsData[idx] = { ...record.before, code };
  }
  saveLangs();
  appendHistory({ type: 'language', id: code, action: 'restore', user: annotatorName(req), before: currentBefore, after: record.before });
  res.json({ success: true, language: record.before });
});

// ── Meta ──────────────────────────────────────────────────────────────────────
router.get('/api/categories', (req, res) => {
  res.json([...new Set(wordsData.map(w => w.pos))].filter(Boolean).sort());
});

router.get('/api/stats', (req, res) => {
  const byLang = wordsData.reduce((a,w) => { a[w.lang]=(a[w.lang]||0)+1; return a; }, {});
  const byPos  = wordsData.reduce((a,w) => { if(w.pos) a[w.pos]=(a[w.pos]||0)+1; return a; }, {});
  res.json({ total: wordsData.length, byLang, byPos });
});

router.get('/api/export', (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="ferheng-words.json"');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(wordsData, null, 2));
});

router.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

if (BASE_PATH) {
  // Force a trailing slash on the mount point so the page's relative fetch() calls
  // (e.g. "api/search") resolve underneath BASE_PATH instead of one level above it.
  // Express's route matching ignores trailing slashes by default, so app.get(BASE_PATH, ...)
  // would also match BASE_PATH + '/' and redirect it to itself forever — check req.path
  // explicitly instead of relying on that loose matching.
  app.use((req, res, next) => {
    if (req.path === BASE_PATH) return res.redirect(308, BASE_PATH + '/');
    next();
  });
  app.use(BASE_PATH, router);
} else {
  app.use('/', router);
}

app.listen(PORT, () => console.log(`🚀 Ferheng on port ${PORT}, base path "${BASE_PATH || '/'}"`));
