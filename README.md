# 📖 Lexikon — Mehrsprachiges Wörterbuch

Eine vollständige Wörterbuch-Plattform mit Deutsch, Englisch, Französisch, Spanisch und Türkisch.

## Features
- 🔍 Echtzeit-Suche in allen Sprachen
- 📂 Wörter durchsuchen (nach Kategorie, Alphabet)
- ➕ Neue Wörter hinzufügen
- 📊 Statistik-Übersicht
- 📱 Mobilfreundlich
- 🚀 REST-API für alle Operationen

## Lokale Entwicklung

```bash
npm install
npm start
# → http://localhost:3000
```

## Deployment auf Render

### Option 1: Via render.yaml (empfohlen)
1. Repo auf GitHub pushen
2. render.com → "New +" → "Web Service"
3. GitHub-Repo verbinden
4. Render erkennt `render.yaml` automatisch
5. Klick auf "Deploy" — fertig!

### Option 2: Manuell
1. render.com → "New +" → "Web Service"
2. GitHub-Repo verbinden
3. Settings:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Environment:** Node
4. "Create Web Service"

## API Endpoints

| Method | Endpoint | Beschreibung |
|--------|----------|-------------|
| GET | `/api/search?q=Haus` | Suche |
| GET | `/api/words?lang=de` | Alle Wörter |
| GET | `/api/word/:id` | Einzelnes Wort |
| POST | `/api/words` | Wort hinzufügen |
| PUT | `/api/words/:id` | Wort bearbeiten |
| DELETE | `/api/words/:id` | Wort löschen |
| GET | `/api/languages` | Sprachen |
| GET | `/api/categories` | Kategorien |
| GET | `/api/stats` | Statistiken |

## Wörter hinzufügen (API)

```bash
curl -X POST https://deine-app.onrender.com/api/words \
  -H "Content-Type: application/json" \
  -d '{
    "word": "Welt",
    "lang": "de",
    "category": "Substantiv",
    "phonetic": "/vɛlt/",
    "examples": ["Die Welt ist rund."],
    "translations": [
      { "lang": "en", "text": "world", "example": "The world is round." },
      { "lang": "fr", "text": "monde", "example": "Le monde est rond." }
    ]
  }'
```

## Hinweis zur Datenpersistenz

Die Wörter werden in `data/words.json` gespeichert. Auf Render Free Plan werden Dateien beim Neustart zurückgesetzt. Für dauerhafte Datenspeicherung empfehlen wir:
- **Upgrade auf Render Paid Plan** (persistenter Speicher)
- **Oder** eine externe Datenbank wie MongoDB Atlas (kostenlos) verwenden

## Erweiterungsideen
- Benutzer-Authentifizierung
- Mehr Sprachen (Kurdisch, Arabisch, etc.)
- Audio-Aussprache
- Import/Export CSV
- Sprachlern-Modus mit Karteikarten
