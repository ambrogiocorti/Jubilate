import { Link } from 'react-router-dom';
import { env } from '../../lib/env';
import { LegalPage } from './LegalPage';

/** Terms of use of the parish's free app. */
export default function TermsPage() {
  const owner = env.privacyOwner || 'la parrocchia';
  return (
    <LegalPage title="Termini d'uso" updated="10 dicembre 2026">
      <p>
        Jubilate Deo è l'app gratuita dei canti della parrocchia, gestita da {owner} per la comunità. Usando l'app accetti queste
        semplici regole. Se non le accetti, non usare l'app.
      </p>

      <section className="stack-sm" aria-labelledby="tm-service">
        <h2 id="tm-service">Il servizio</h2>
        <ul>
          <li>L'app è gratuita, senza pubblicità e senza abbonamenti. Serve per la preghiera, la liturgia e le prove del coro.</li>
          <li>Si possono consultare i canti senza account. Con un account gratuito puoi salvare preferiti, raccolte e versioni personali, e partecipare alle stanze.</li>
          <li>
            È offerta da volontari «così com'è»: facciamo il possibile perché funzioni e i testi siano corretti, ma non possiamo garantire
            che sia sempre disponibile o priva di errori. Il servizio può essere sospeso, modificato o chiuso, anche senza preavviso.
          </li>
        </ul>
      </section>

      <section className="stack-sm" aria-labelledby="tm-account">
        <h2 id="tm-account">Il tuo account</h2>
        <ul>
          <li>Registrati con un tuo indirizzo e-mail e un nome riconoscibile. Chi ha meno di 14 anni ha bisogno del consenso di un genitore.</li>
          <li>Tieni segreta la password: sei responsabile di ciò che viene fatto con il tuo account.</li>
          <li>Puoi eliminare l'account quando vuoi dal <Link to="/profilo">profilo</Link>, con il tasto «Elimina il mio account».</li>
          <li>Gli amministratori possono sospendere o eliminare gli account usati in modo scorretto.</li>
        </ul>
      </section>

      <section className="stack-sm" aria-labelledby="tm-behaviour">
        <h2 id="tm-behaviour">Comportamento</h2>
        <p>
          Usa l'app con rispetto, come si fa in parrocchia. Non sono ammessi contenuti offensivi, illegali o estranei allo scopo
          dell'app, né tentativi di danneggiarla, di accedere ai dati degli altri o di usarla per pubblicità.
        </p>
      </section>

      <section className="stack-sm" aria-labelledby="tm-content">
        <h2 id="tm-content">Canti, spartiti e contenuti che inserisci</h2>
        <ul>
          <li>
            I canti del libretto sono pubblicati con l'autorizzazione ottenuta dalla parrocchia, oppure perché di pubblico dominio.
            Puoi usarli per la preghiera, la liturgia e le prove; per copiarli, ristamparli, pubblicarli altrove o registrarli valgono
            le regole del diritto d'autore (vedi <Link to="/diritti">Diritti dei canti e degli spartiti</Link>).
          </li>
          <li>
            Se proponi canti, accordi, spartiti o correzioni, dichiari di averne il diritto e permetti alla parrocchia di pubblicarli e
            modificarli gratuitamente nell'app. Gli amministratori controllano le proposte e possono rifiutarle o rimuoverle.
          </li>
          <li>Le tue raccolte e versioni personali restano tue e private, salvo che tu scelga di condividerle con un link.</li>
        </ul>
      </section>

      <section className="stack-sm" aria-labelledby="tm-liability">
        <h2 id="tm-liability">Responsabilità</h2>
        <p>
          Nei limiti consentiti dalla legge, chi gestisce l'app non risponde di danni dovuti a interruzioni del servizio, errori nei
          testi o perdita di dati salvati solo sul dispositivo. Restano salvi i diritti che la legge riconosce ai consumatori.
        </p>
      </section>

      <section className="stack-sm" aria-labelledby="tm-changes">
        <h2 id="tm-changes">Modifiche e legge applicabile</h2>
        <p>
          Possiamo aggiornare questi termini: la data in alto indica l'ultima versione e le modifiche importanti verranno segnalate
          nell'app. Si applica la legge italiana.
        </p>
      </section>

      <section className="stack-sm" aria-labelledby="tm-contact">
        <h2 id="tm-contact">Contatti</h2>
        <p>
          Per domande, segnalazioni o problemi scrivi a <a href={`mailto:${env.contactEmail}`}>{env.contactEmail}</a> o usa la
          pagina <Link to="/contatti">Contatti</Link>. Il trattamento dei dati personali è descritto nell'<Link to="/privacy">informativa privacy</Link> e
          nella <Link to="/cookie">cookie policy</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
