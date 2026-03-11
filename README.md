# 📖 Ferheng — Kurdî Kobanî

Ferhengê diyalektî Kobanî, bi hevdengkirina GitHub re.

## 🚀 Deployment auf Render

1. Repo auf GitHub pushen
2. render.com → "New +" → "Web Service" → Repo verbinden
3. Build: `npm install` | Start: `npm start`
4. **Environment Variables setzen** (wichtig für GitHub-Sync!):

| Variable | Beschreibung | Beispiel |
|----------|-------------|---------|
| `GITHUB_TOKEN` | Personal Access Token (Scope: `repo`) | `ghp_xxxx...` |
| `GITHUB_OWNER` | Dein GitHub-Benutzername | `meinname` |
| `GITHUB_REPO`  | Repository-Name | `ferheng` |
| `GITHUB_BRANCH`| Branch (default: `main`) | `main` |

### GitHub Token erstellen:
1. GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
2. "Generate new token" → Scope: `repo` aktivieren
3. Token kopieren → bei Render als `GITHUB_TOKEN` eintragen

## Warum GitHub Sync?

Render Free Plan setzt Dateien bei jedem Neustart zurück.
Mit GitHub Sync werden alle Änderungen (neue Wörter, Bearbeitungen, Löschen) 
direkt als Commit ins Repo gepusht — so gehen keine Daten verloren.

## Linguistische Felder

Jedes Wort hat folgende Felder:
- **Beşa Peyvan (POS)**: Navdêr, Lêker, Rengdêr, Hoker, Partikel, ...
- **Cins (Genus)**: Mê, Nêr, Hevpar
- **Hejmar**: Yekjimar, Pirjimar, Berhevok
- **Hal (Kasus)**: Nominatîv, Oblîk, Ergatîv, Absolutîv, ...
- **Dem (Tempus)**: Niha, Borî, Bê, ...
- **Aspekt**: Temam, Netemam, Domdar, ...
- **Mod**: Nîşanî, Şertî, Xwest/Emrî, ...
- **Têçûyin**: Transitîv, Nâtransitîv
- **Deng (Diathese)**: Çalak, Pasîv, Navend
- **Etîmolojî**, **Register**, **Qada Manayê**, **Diyalekt Not**
