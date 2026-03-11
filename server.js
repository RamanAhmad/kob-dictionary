const express = require('express');
const cors    = require('cors');
const path    = require('path');
const fs      = require('fs');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const WORDS_PATH = path.join(__dirname, 'data', 'words.json');
const LANGS_PATH = path.join(__dirname, 'data', 'languages.json');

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

// ── GitHub Sync ────────────────────────────────────────────────────────────────
async function pushToGitHub(filePath, content, commitMsg) {
  const token  = process.env.GITHUB_TOKEN;
  const owner  = process.env.GITHUB_OWNER;
  const repo   = process.env.GITHUB_REPO;
  const branch = process.env.GITHUB_BRANCH || 'main';

  if (!token || !owner || !repo) {
    console.log('⚠️  GitHub sync skipped (env vars not set)');
    return { ok: false, reason: 'env_missing' };
  }

  const repoPath = path.relative(__dirname, filePath).replace(/\\/g, '/');
  const apiUrl   = `https://api.github.com/repos/${owner}/${repo}/contents/${repoPath}`;

  try {
    const getRes = await fetch(`${apiUrl}?ref=${branch}`, {
      headers: { Authorization: `token ${token}`, Accept: 'application/vnd.github.v3+json' }
    });
    let sha;
    if (getRes.ok) { const info = await getRes.json(); sha = info.sha; }

    const body = { message: commitMsg, content: Buffer.from(content).toString('base64'), branch };
    if (sha) body.sha = sha;

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: { Authorization: `token ${token}`, Accept: 'application/vnd.github.v3+json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (putRes.ok) { console.log(`✅ GitHub sync: ${repoPath}`); return { ok: true }; }
    const err = await putRes.json();
    console.error('❌ GitHub sync:', err.message);
    return { ok: false, reason: err.message };
  } catch (e) {
    console.error('❌ GitHub exception:', e.message);
    return { ok: false, reason: e.message };
  }
}

async function syncWords(msg) { return pushToGitHub(WORDS_PATH, JSON.stringify(wordsData, null, 2), msg); }
async function syncLangs(msg) { return pushToGitHub(LANGS_PATH, JSON.stringify(langsData, null, 2), msg); }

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

// ── Search ────────────────────────────────────────────────────────────────────
app.get('/api/search', (req, res) => {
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

app.get('/api/word/:id', (req, res) => {
  const entry = wordsData.find(w => w.id === parseInt(req.params.id));
  if (!entry) return res.status(404).json({ error: 'Not found' });
  res.json(entry);
});

app.get('/api/words', (req, res) => {
  const { lang = 'ku-kb', pos, page = 1, limit = 20, q } = req.query;
  let filtered = wordsData.filter(w => w.lang === lang);
  if (pos) filtered = filtered.filter(w => w.pos === pos);
  if (q)   filtered = filtered.filter(w => w.word.toLowerCase().includes(q.toLowerCase()));
  filtered.sort((a, b) => a.word.localeCompare(b.word, 'ku'));
  const total = filtered.length;
  const start = (parseInt(page)-1)*parseInt(limit);
  res.json({ total, page: parseInt(page), limit: parseInt(limit), words: filtered.slice(start, start+parseInt(limit)) });
});

app.post('/api/words', async (req, res) => {
  if (!req.body.word || !req.body.lang) return res.status(400).json({ error: 'word and lang required' });
  const entry = emptyWord(req.body);
  wordsData.push(entry);
  saveWords();
  const sync = await syncWords(`Add: ${entry.word}`);
  res.status(201).json({ ...entry, _sync: sync });
});

app.put('/api/words/:id', async (req, res) => {
  const idx = wordsData.findIndex(w => w.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  wordsData[idx] = { ...wordsData[idx], ...req.body, id: wordsData[idx].id };
  saveWords();
  const sync = await syncWords(`Update: ${wordsData[idx].word}`);
  res.json({ ...wordsData[idx], _sync: sync });
});

app.delete('/api/words/:id', async (req, res) => {
  const idx = wordsData.findIndex(w => w.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const word = wordsData[idx].word;
  wordsData.splice(idx, 1);
  saveWords();
  const sync = await syncWords(`Delete: ${word}`);
  res.json({ success: true, _sync: sync });
});

// ── Languages ─────────────────────────────────────────────────────────────────
app.get('/api/languages', (req, res) => res.json(langsData));

app.post('/api/languages', async (req, res) => {
  const { code, name, flag, dir } = req.body;
  if (!code || !name) return res.status(400).json({ error: 'code and name required' });
  if (langsData.find(l => l.code === code)) return res.status(409).json({ error: 'Code already exists' });
  const lang = { code, name, flag: flag||'🌐', dir: dir||'ltr', builtin: false };
  langsData.push(lang);
  saveLangs();
  const sync = await syncLangs(`Add language: ${code}`);
  res.status(201).json({ ...lang, _sync: sync });
});

app.put('/api/languages/:code', async (req, res) => {
  const idx = langsData.findIndex(l => l.code === req.params.code);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  langsData[idx] = { ...langsData[idx], ...req.body, code: langsData[idx].code };
  saveLangs();
  const sync = await syncLangs(`Update language: ${req.params.code}`);
  res.json({ ...langsData[idx], _sync: sync });
});

app.delete('/api/languages/:code', async (req, res) => {
  const lang = langsData.find(l => l.code === req.params.code);
  if (!lang) return res.status(404).json({ error: 'Not found' });
  if (lang.builtin) return res.status(403).json({ error: 'Cannot delete builtin language' });
  langsData = langsData.filter(l => l.code !== req.params.code);
  saveLangs();
  const sync = await syncLangs(`Delete language: ${req.params.code}`);
  res.json({ success: true, _sync: sync });
});

// ── Meta ──────────────────────────────────────────────────────────────────────
app.get('/api/categories', (req, res) => {
  res.json([...new Set(wordsData.map(w => w.pos))].filter(Boolean).sort());
});

app.get('/api/stats', (req, res) => {
  const byLang = wordsData.reduce((a,w) => { a[w.lang]=(a[w.lang]||0)+1; return a; }, {});
  const byPos  = wordsData.reduce((a,w) => { if(w.pos) a[w.pos]=(a[w.pos]||0)+1; return a; }, {});
  res.json({ total: wordsData.length, byLang, byPos });
});

app.get('/api/github-status', (req, res) => {
  res.json({
    configured: !!(process.env.GITHUB_TOKEN && process.env.GITHUB_OWNER && process.env.GITHUB_REPO),
    owner: process.env.GITHUB_OWNER || null,
    repo:  process.env.GITHUB_REPO  || null,
    branch: process.env.GITHUB_BRANCH || 'main'
  });
});

app.get('/api/export', (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="ferheng-words.json"');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(wordsData, null, 2));
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, () => console.log(`🚀 Ferheng on port ${PORT}`));
