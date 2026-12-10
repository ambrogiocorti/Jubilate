import { Link } from 'react-router-dom';
import { env } from '../../lib/env';
import { LegalPage } from './LegalPage';

/**
 * Cookie policy. Jubilate Deo sets no cookies of its own: it only keeps
 * technical data in the browser storage. Keep this list in sync with the
 * localStorage keys, the IndexedDB database and the CSP in vite.config.ts.
 */
export default function CookiePage() {
  return (
    <LegalPage title="Cookie policy" updated="10 dicembre 2026">
      <p>
        Jubilate Deo <strong>non usa cookie di profilazione, pubblicità o statistiche</strong> e non installa cookie propri.
        Per questo non ti chiediamo il consenso con un banner. Questa pagina spiega cosa l'app salva sul tuo dispositivo e perché,
        come previsto dalle Linee guida del Garante privacy sui cookie (10 giugno 2021).
      </p>

      <section className="stack-sm" aria-labelledby="ck-tech">
        <h2 id="ck-tech">Cosa salviamo sul tuo dispositivo</h2>
        <p>
          L'app usa l'archivio locale del browser (localStorage e IndexedDB), che funziona come un cookie tecnico: serve solo a far
          funzionare l'app e non viene usato per seguirti su altri siti.
        </p>
        <ul>
          <li><strong>Sessione di accesso</strong> (jubilate.auth): ti tiene collegato al tuo account. Si cancella quando esci.</li>
          <li><strong>Preferenze di lettura</strong>: tema, dimensione del testo, notazione degli accordi, trasposizione e capotasto dei singoli canti, zoom degli spartiti.</li>
          <li><strong>Canti disponibili offline</strong> e modifiche in attesa di invio (database «jubilate»): ti permettono di usare l'app senza connessione.</li>
          <li><strong>Bozze</strong> di versioni, spartiti e proposte non ancora salvate, per non perdere il lavoro.</li>
          <li><strong>Stanza in corso</strong>: la stanza in diretta in cui sei entrato, per riprenderla se ricarichi la pagina.</li>
          <li><strong>Copia dell'app</strong> (service worker): i file dell'app salvati per aprirla velocemente e offline.</li>
        </ul>
        <p>Sono strumenti tecnici necessari: per la legge non richiedono il consenso.</p>
      </section>

      <section className="stack-sm" aria-labelledby="ck-third">
        <h2 id="ck-third">Servizi esterni</h2>
        <ul>
          <li>
            <strong>YouTube</strong>: alcuni canti hanno un video. Il video viene caricato solo quando premi il tasto di riproduzione,
            e sempre dal dominio youtube-nocookie.com (modalità «privacy avanzata» di Google). Durante la riproduzione YouTube può
            salvare dati tecnici sul dispositivo secondo la <a href="https://policies.google.com/privacy?hl=it" target="_blank" rel="noreferrer">privacy policy di Google</a>.
            Se non premi «riproduci», YouTube non viene contattato.
          </li>
          <li>
            <strong>Supabase</strong> (database e account) e <strong>GitHub Pages</strong> (pubblicazione del sito) non installano cookie
            nel tuo browser per conto dell'app; registrano solo dati tecnici di accesso per sicurezza, come descritto nell'<Link to="/privacy">informativa privacy</Link>.
          </li>
        </ul>
      </section>

      <section className="stack-sm" aria-labelledby="ck-delete">
        <h2 id="ck-delete">Come cancellarli</h2>
        <p>
          Puoi cancellare tutti i dati dell'app dalle impostazioni del browser (voce «Cookie e dati dei siti» per jubilate-deo.it).
          Uscendo dall'account si cancella la sessione; dalla pagina <Link to="/offline">Disponibili offline</Link> puoi togliere i canti
          scaricati. Se cancelli i dati, l'app continua a funzionare ma perdi preferenze, bozze e canti offline su quel dispositivo.
        </p>
      </section>

      <section className="stack-sm" aria-labelledby="ck-contact">
        <h2 id="ck-contact">Domande</h2>
        <p>Per qualsiasi domanda scrivi a <a href={`mailto:${env.contactEmail}`}>{env.contactEmail}</a> o usa la pagina <Link to="/contatti">Contatti</Link>.</p>
      </section>
    </LegalPage>
  );
}
