import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthProvider';
import { env } from '../../lib/env';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { LegalPage } from './LegalPage';

const TOPICS = [
  'Domanda o aiuto sull\'app',
  'Errore in un canto',
  'Segnalazione sui diritti di un canto',
  'Richiesta sulla privacy o sui miei dati',
  'Altro',
] as const;

/**
 * Contact page. There is no server to send mail from (free static hosting),
 * so the form prepares a message in the user's own e-mail app (mailto:).
 */
export default function ContactPage() {
  const { user, profile } = useAuth();
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [name, setName] = useState(profile?.display_name ?? '');
  const [message, setMessage] = useState('');
  const [opened, setOpened] = useState(false);
  const email = env.contactEmail;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    const body = [
      message.trim(),
      '',
      '—',
      name.trim() ? `Nome: ${name.trim()}` : null,
      user?.email ? `Account: ${user.email}` : null,
      `Pagina: ${window.location.origin}`,
    ].filter((l) => l !== null).join('\n');
    const href = `mailto:${email}?subject=${encodeURIComponent(`[Jubilate Deo] ${topic}`)}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    setOpened(true);
  };

  return (
    <LegalPage title="Contatti e supporto">
      <p>
        Hai una domanda, hai trovato un errore in un canto o vuoi fare una richiesta sui tuoi dati? Scrivici: rispondiamo appena
        possibile, di solito entro pochi giorni.
      </p>

      <section className="panel panel__body stack-sm" aria-labelledby="ct-mail">
        <h2 id="ct-mail">E-mail</h2>
        <p><a href={`mailto:${email}`}><strong>{email}</strong></a></p>
      </section>

      <section className="stack-sm" aria-labelledby="ct-form">
        <h2 id="ct-form">Scrivi un messaggio</h2>
        <p className="small muted">
          Premendo «Prepara l'e-mail» si apre la tua app di posta con il messaggio già pronto: controllalo e invialo da lì.
          Il messaggio non viene salvato nell'app.
        </p>
        <form className="form" onSubmit={submit}>
          <Field label="Argomento">
            <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
              {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Il tuo nome (facoltativo)">
            <input className="input" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Messaggio" hint="Se segnali un errore in un canto, indica il numero o il titolo.">
            <textarea className="input" rows={6} required maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} />
          </Field>
          <div><Button type="submit" variant="primary" icon="send" disabled={!message.trim()}>Prepara l'e-mail</Button></div>
          {opened && (
            <p className="small muted" role="status">
              Se non si è aperta nessuna app di posta, copia il messaggio e invialo a <strong>{email}</strong>.
            </p>
          )}
        </form>
      </section>

      <section className="stack-sm" aria-labelledby="ct-more">
        <h2 id="ct-more">Altre informazioni</h2>
        <ul>
          <li>Per eliminare il tuo account vai nel <Link to="/profilo">profilo</Link> e premi «Elimina il mio account».</li>
          <li>Leggi l'<Link to="/privacy">informativa privacy</Link>, la <Link to="/cookie">cookie policy</Link> e i <Link to="/termini">termini d'uso</Link>.</li>
        </ul>
      </section>
    </LegalPage>
  );
}
