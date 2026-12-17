# App Android (Google Play)

L'app Android è una Trusted Web Activity: apre https://jubilate-deo.it a schermo
intero, senza barra degli indirizzi, e si aggiorna da sola quando si aggiorna il sito.

- Progetto: cartella `android/` (generato con Bubblewrap, pacchetto `it.jubilatedeo.libretto`).
- Build: Actions > "App Android (Play Store)" > Run workflow. Scarica l'artifact
  con il file `.aab` (da caricare sul Play Store) e il file `.apk` (per provarla).
- Firma: chiave di caricamento nei secret `ANDROID_KEYSTORE_BASE64` e
  `ANDROID_KEYSTORE_PASSWORD`. La chiave non va mai messa nel repository.
- Verifica del dominio: `public/.well-known/assetlinks.json` deve contenere
  l'impronta SHA-256 della chiave di caricamento **e** quella della chiave di firma
  di Google Play (Play Console > Test e rilascio > Integrità dell'app > Firma dell'app).
  Se manca, l'app mostra una barra con l'indirizzo in alto.
- Ogni build ha un numero di versione nuovo (numero della run di Actions).
