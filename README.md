# Quizzers di famiglia

App di domande e risposte da usare con il gioco da tavolo Quizzers, per uso esclusivamente familiare (non distribuita su store).

- **Web app / iPhone:** https://osf999.github.io/quizzers/ → in Safari: Condividi → "Aggiungi alla schermata Home".
- **Android:** scarica `Quizzers.apk` dall'ultima [Release](https://github.com/osf999/quizzers/releases/latest).

## Struttura
```
www/                 l'app (HTML/CSS/JS senza librerie) e le domande
  questions/         pacchetti JSON + index.json (elenco dei pacchetti)
  sw.js              service worker (offline). Cambiare VERSION a ogni rilascio
assets/              icona sorgente per l'APK
capacitor.config.json  impacchettamento Android (Capacitor 7)
.github/workflows/   pages.yml (pubblica www su GitHub Pages) · android.yml (compila, firma e pubblica l'APK)
```
Ogni push su `main` che tocca `www/` aggiorna il sito e genera un nuovo APK firmato.

Formato delle domande, architettura del codice e diario degli sviluppi: vedi il documento di lavoro `DEVLOG.md` nel progetto Claude "Quizzers" (copia in `docs/DEVLOG.md`).

## Firma dell'APK
Secret del repository: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`. Usare sempre la stessa chiave, altrimenti gli aggiornamenti richiedono di disinstallare l'app (e si perdono giocatori e statistiche).
