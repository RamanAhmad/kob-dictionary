# 📖 Ferheng — Kurdî Kobanî

Ferhengê diyalektî Kobanî — rasterast li ser servera xwe.

## Running locally

```
npm install
cat > .env <<'EOF'
PORT=3000
ANNOTATOR_PIN=changeme
EOF
npm start
```

Opens at `http://localhost:3000/` (or under `BASE_PATH` if you set one in `.env`).

## Deploying to your own server

Runs in Docker behind your own reverse proxy. Data lives directly on the server's disk — no external free-tier dependency.

## Access control

Reading/searching the dictionary is open to anyone who can reach the URL. Adding, editing, or deleting a word requires a shared PIN (`ANNOTATOR_PIN` env var) plus a name for attribution — both are entered once in the browser and remembered locally.

## Change history

Every add/edit/delete is appended to `data/history.jsonl` with a before/after snapshot, the annotator's name, and a timestamp — nothing is silently overwritten. The edit screen for a word shows its history with a one-click restore for any previous version.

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
