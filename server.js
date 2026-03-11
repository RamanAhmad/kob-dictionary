const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Load words data
let wordsData = [];
const dataPath = path.join(__dirname, 'data', 'words.json');

function loadWords() {
  try {
    const raw = fs.readFileSync(dataPath, 'utf8');
    wordsData = JSON.parse(raw);
    console.log(`✅ Loaded ${wordsData.length} words`);
  } catch (err) {
    console.error('Error loading words:', err.message);
    wordsData = [];
  }
}
loadWords();

// ─── API Routes ───────────────────────────────────────────────────────────────

// GET /api/search?q=...&lang=de&targetLang=en
app.get('/api/search', (req, res) => {
  const { q = '', lang = 'de', targetLang } = req.query;
  if (!q.trim()) return res.json([]);

  const query = q.toLowerCase().trim();

  const results = wordsData.filter(entry => {
    // Search in source language
    if (entry.lang === lang && entry.word.toLowerCase().includes(query)) return true;
    // Search in translations
    return entry.translations.some(t => t.text.toLowerCase().includes(query));
  });

  const mapped = results.slice(0, 20).map(entry => ({
    id: entry.id,
    word: entry.word,
    lang: entry.lang,
    category: entry.category,
    phonetic: entry.phonetic,
    translations: targetLang
      ? entry.translations.filter(t => t.lang === targetLang)
      : entry.translations,
    examples: entry.examples
  }));

  res.json(mapped);
});

// GET /api/word/:id
app.get('/api/word/:id', (req, res) => {
  const entry = wordsData.find(w => w.id === parseInt(req.params.id));
  if (!entry) return res.status(404).json({ error: 'Word not found' });
  res.json(entry);
});

// GET /api/words?lang=ku-kb&category=Navdêr&page=1&limit=20
app.get('/api/words', (req, res) => {
  const { lang = 'ku-kb', category, page = 1, limit = 20 } = req.query;
  let filtered = wordsData.filter(w => w.lang === lang);
  if (category) filtered = filtered.filter(w => w.category === category);

  const total = filtered.length;
  const start = (parseInt(page) - 1) * parseInt(limit);
  const paginated = filtered.slice(start, start + parseInt(limit));

  res.json({ total, page: parseInt(page), limit: parseInt(limit), words: paginated });
});

// GET /api/languages
app.get('/api/languages', (req, res) => {
  const langs = [
    { code: 'ku-kb', name: 'Kurmancî (Kobanî)', flag: '🟡' },
    { code: 'ku',    name: 'Kurmancî (Standard)', flag: '🔴' },
    { code: 'de',    name: 'Deutsch', flag: '🇩🇪' },
    { code: 'en',    name: 'English', flag: '🇬🇧' },
    { code: 'fr',    name: 'Français', flag: '🇫🇷' },
    { code: 'es',    name: 'Español', flag: '🇪🇸' },
    { code: 'tr',    name: 'Türkçe', flag: '🇹🇷' }
  ];
  res.json(langs);
});

// GET /api/categories
app.get('/api/categories', (req, res) => {
  const cats = [...new Set(wordsData.map(w => w.category))].filter(Boolean);
  res.json(cats);
});

// POST /api/words — Add new word
app.post('/api/words', (req, res) => {
  const { word, lang, translations, category, phonetic, examples } = req.body;
  if (!word || !lang || !translations) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  const newEntry = {
    id: wordsData.length ? Math.max(...wordsData.map(w => w.id)) + 1 : 1,
    word, lang, translations, category, phonetic, examples: examples || []
  };
  wordsData.push(newEntry);
  fs.writeFileSync(dataPath, JSON.stringify(wordsData, null, 2));
  res.status(201).json(newEntry);
});

// PUT /api/words/:id — Update word
app.put('/api/words/:id', (req, res) => {
  const idx = wordsData.findIndex(w => w.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Word not found' });
  wordsData[idx] = { ...wordsData[idx], ...req.body, id: wordsData[idx].id };
  fs.writeFileSync(dataPath, JSON.stringify(wordsData, null, 2));
  res.json(wordsData[idx]);
});

// DELETE /api/words/:id
app.delete('/api/words/:id', (req, res) => {
  const idx = wordsData.findIndex(w => w.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Word not found' });
  wordsData.splice(idx, 1);
  fs.writeFileSync(dataPath, JSON.stringify(wordsData, null, 2));
  res.json({ success: true });
});

// GET /api/stats
app.get('/api/stats', (req, res) => {
  const byLang = wordsData.reduce((acc, w) => {
    acc[w.lang] = (acc[w.lang] || 0) + 1; return acc;
  }, {});
  const byCategory = wordsData.reduce((acc, w) => {
    if (w.category) acc[w.category] = (acc[w.category] || 0) + 1; return acc;
  }, {});
  res.json({ total: wordsData.length, byLang, byCategory });
});

// Catch-all → serve frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 Dictionary Platform running on port ${PORT}`);
});
