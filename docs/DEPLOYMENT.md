# Pubblicazione

Jubilate Deo non è ancora pubblicata. Questa è la procedura prevista; i passi contrassegnati con 🔑 richiedono credenziali o decisioni del responsabile del progetto.

## 1. Progetto Supabase dedicato 🔑

1. Creare un progetto **nuovo e dedicato a Jubilate Deo** (regione UE, ad esempio Francoforte; piano gratuito). Non riutilizzare database di altri progetti.
2. Applicare le migrazioni: `npx supabase link --project-ref <ref>` e `npx supabase db push` (oppure, se la porta 5432 non è raggiungibile, con l'endpoint HTTPS `POST /v1/projects/<ref>/database/query` della Management API). **Non** applicare `supabase/seed.sql` in produzione.
3. Controllare gli avvisi di sicurezza e prestazioni (Advisors) del progetto.
4. Auth → URL Configuration: Site URL `https://jubilate-deo.it`; Redirect URLs `https://jubilate-deo.it/auth/callback`, `https://www.jubilate-deo.it/auth/callback` e, per le installazioni precedenti, `https://ambrogiocorti.github.io/Jubilate/auth/callback`.
5. Auth → password: minimo 8 caratteri, lettere e numeri. Abilitare la conferma dell'email.
6. Primo amministratore: dopo la registrazione, dall'editor SQL del progetto
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = '<email>';
   ```
7. Primi canti: `supabase/content/primi_canti.sql` (generato da `build_primi_canti.py`) inserisce cinque canti di pubblico dominio con autori, fonti, diritti, categorie, tonalità, metro e accordi, a nome del primo amministratore. Si può eseguire più volte: i titoli già presenti vengono saltati.
8. Impostazioni della parrocchia (nome, notazione, durata delle stanze) dalla sezione Amministrazione → Impostazioni.

## 2. Accesso

Solo e-mail e password: l'accesso con Google è stato rimosso su richiesta. In Supabase → Auth → Providers il provider Google deve restare disattivato.

## 3. GitHub Pages

Indirizzo: **https://jubilate-deo.it** (dominio personalizzato su GitHub Pages; il vecchio https://ambrogiocorti.github.io/Jubilate/ rimanda lì).

- Il workflow `.github/workflows/deploy-pages.yml` esegue typecheck, test unitari e build a ogni push su `main` (o a mano da Actions → «Deploy to GitHub Pages») e pubblica `dist`. Prima della build scarica PDMX da Zenodo e genera il catalogo degli spartiti liberi (`catalogo/`, conservato nella cache di Actions finché `scripts/pdmx/build_catalog.py` non cambia); se Zenodo non risponde, il sito viene pubblicato senza catalogo e l'app propone solo CPDL.
- Una tantum: repository → Settings → Pages → Source: **GitHub Actions**. Il repository deve essere pubblico (Pages su repository privati richiede un piano a pagamento).
- Variabili (Settings → Secrets and variables → Actions → Variables; solo valori pubblicabili, già impostati come predefiniti nel workflow):
  - `VITE_SUPABASE_URL` = `https://<ref>.supabase.co`
  - `VITE_SUPABASE_PUBLISHABLE_KEY` = chiave **pubblicabile** (`sb_publishable_…`). L'app rifiuta di avviarsi con una chiave segreta.
  - `VITE_PRIVACY_OWNER` e `VITE_PRIVACY_CONTACT` (facoltativi) = titolare del trattamento e contatto mostrati nell'informativa privacy e nella pagina sui diritti dei canti. Sono pubblici. Se non sono impostati, il workflow usa i valori predefiniti scritti in `deploy-pages.yml` (Ambrogio Corti, con il suo indirizzo e-mail).
  - `CUSTOM_DOMAIN` (facoltativo) = dominio personalizzato, predefinito `jubilate-deo.it`; il workflow compila per la radice del sito e aggiunge il file `CNAME`.
- Con il dominio personalizzato l'app è compilata per la radice (`BASE_PATH=/`); senza, con `BASE_PATH=/Jubilate/` (percorso base di Vite, del router e del manifest PWA). Il build copia `index.html` in `404.html` per le rotte della SPA e aggiunge `.nojekyll`.
- GitHub Pages non permette intestazioni HTTP personalizzate: la Content-Security-Policy è inserita come `<meta>` in `index.html` (vedi SECURITY.md). `public/_headers` e `public/_redirects` restano per un eventuale hosting su Cloudflare Pages.
- Se il progetto Supabase usa un dominio personalizzato, aggiungerlo alla CSP in `vite.config.ts`.

## 4. Controlli prima della pubblicazione

- [ ] `npm run typecheck && npm test && npm run test:db && npm run build`
- [ ] `npm run test:e2e` contro lo stack locale
- [ ] Prova manuale su telefono (Android e iOS) e computer: installazione, accesso, stanza con due dispositivi, uso offline
- [ ] Advisors di Supabase senza avvisi di sicurezza
- [ ] Canti caricati con fonte e diritti indicati

## 5. Backup e ripristino

- Il piano gratuito di Supabase non include backup ripristinabili. Il workflow `.github/workflows/supabase-backup.yml` fa ogni domenica una copia di ruoli, schema e dati (account compresi), la cifra con GPG e la conserva 90 giorni tra gli artifact delle Actions. Servono due segreti del repository: `SUPABASE_DB_URL` (stringa di connessione «Session pooler» dal pulsante Connect della dashboard Supabase, con la password) e `BACKUP_PASSPHRASE` (una frase segreta da conservare a parte). Senza segreti il workflow si limita a un avviso. Per aprire un backup: `gpg --decrypt jubilate-backup-AAAA-MM-GG.tar.gz.gpg | tar xz`.
- Il piano gratuito mette in pausa i progetti inattivi da circa una settimana: `.github/workflows/supabase-keepalive.yml` legge un canto dall'API pubblica il lunedì e il giovedì (nessun segreto richiesto) e si riattiva da solo, perché GitHub spegne i workflow programmati dopo 60 giorni senza commit. Se il progetto risulta comunque in pausa, ripristinarlo dalla dashboard Supabase.
- Il bucket `media` va copiato separatamente (CLI Storage o S3).
- Ripristino: nuovo progetto, `db push` delle migrazioni, poi `psql` del dump dei dati.
- Le revisioni dei canti e le versioni degli spartiti non vengono mai cancellate dall'app: un errore di modifica si annulla ripristinando una revisione dall'Amministrazione.
