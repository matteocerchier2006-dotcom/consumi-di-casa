# Consumi di casa

App per Mac per segnare i consumi di luce, gas e acqua, con grafici, salvataggio automatico, copie di sicurezza e file Excel.

## Come funzionano gli aggiornamenti

L'app installata controlla all'avvio (e ogni 6 ore) il file `web/version.json` di questo repository.
Se la versione è più nuova, scarica `index.html`, `app.js` ed `excel.js`, ne controlla l'impronta (sha256)
e li usa dalla prossima apertura. Prima fa sempre una copia di sicurezza dei dati.
Se la versione nuova non parte, l'app torna da sola a quella sicura.

**Il repository deve restare pubblico**, altrimenti l'app non riesce a scaricare gli aggiornamenti.
Qui c'è solo il codice: i dati restano sul Mac, in `Documenti/Consumi di casa`.

## Pubblicare un aggiornamento

1. Modifica i file in `web/`.
2. Rigenera `version.json` con una versione più alta:
   ```
   node tools/make-version.js web 1.2.0 "Cosa è cambiato"
   ```
3. Fai commit e push su `main`.

Le modifiche a `main.js` o `preload.js` (la parte fissa) richiedono invece di ricostruire e reinstallare l'app.
In quel caso aggiungi `minShell` con la nuova versione di `package.json` come quarto argomento.

## Costruire l'app

```
npm install
npx electron-packager . "Consumi di casa" --platform=darwin --arch=arm64,x64 --out=dist --asar \
  --app-bundle-id=it.consumidicasa.app --ignore='^/dist' --ignore='^/tools'
```

L'app non è firmata da Apple: dopo averla copiata in Applicazioni, la prima volta serve dal Terminale
```
xattr -cr "/Applications/Consumi di casa.app"
codesign --force --deep --sign - "/Applications/Consumi di casa.app"
```
