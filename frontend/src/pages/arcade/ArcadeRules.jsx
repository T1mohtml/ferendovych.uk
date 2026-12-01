import { useState } from 'react';

export default function ArcadeRules({ defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="arcade-rules-section" aria-labelledby="arcade-rules-heading">
      <div className="arcade-rules-header">
        <div>
          <h2 id="arcade-rules-heading">Rules &amp; Regler (EN / DA)</h2>
          <p className="arcade-note">
            Read before playing or chatting · Læs venligst før du spiller eller chatter.
          </p>
        </div>
        <button
          type="button"
          className="arcade-quiet-button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? 'Hide rules / Skjul regler' : 'Show rules / Vis regler'}
        </button>
      </div>

      {open && (
        <div className="arcade-rules-body">
          <div className="arcade-rules-disclaimer" role="note">
            <div>
              <strong>Play Responsibly</strong>
              <p>
                Play only where games are permitted. Follow your school, workplace, and device rules, and take responsibility for your choice to play. This page does not encourage rule-breaking.
              </p>
            </div>
            <div>
              <strong>Spil ansvarligt</strong>
              <p>
                Spil kun steder, hvor spil er tilladt. Følg reglerne på din skole, arbejdsplads og enhed, og tag ansvar for dit valg om at spille. Denne side opfordrer ikke til at bryde reglerne.
              </p>
            </div>
          </div>

          <div className="arcade-rules-columns">
            <article className="arcade-rules-card" lang="en">
              <h3>English Rules</h3>
              <ul>
                <li><strong>No trolling or griefing:</strong> Do not ruin games, sabotage teams, or intentionally disrupt rooms.</li>
                <li><strong>No bullying or harassment:</strong> Hate speech, threats, insults, or targeting other players is strictly forbidden.</li>
                <li><strong>No spamming:</strong> Sending more than 3 messages in 2 seconds triggers automatic escalating cooldowns (5s → 30s → 2m → 5m → 10m). Room hosts can set room-only cooldowns; admins can set room-only or chat-wide cooldowns up to 1 hour. Spam strikes reset after 10 quiet minutes.</li>
                <li><strong>Respect moderation:</strong> Keep usernames, room names, and chat messages clean. Admins can moderate rooms and apply room-only or chat-wide bans.</li>
                <li><strong>Calling an admin:</strong> Type <code>/calladmin</code> (or <code>/kaldadmin</code>) in any chat if someone breaks the rules (usable once every 5 minutes). Alerts are sent only when an admin is online; calls are not queued. Do not abuse admin pings.</li>
              </ul>
            </article>

            <article className="arcade-rules-card" lang="da">
              <h3>Danske Regler</h3>
              <ul>
                <li><strong>Ingen trolling eller ødelæggelse:</strong> Ødelæg ikke spil for andre, sabotér ikke hold, og forstyr ikke rum med vilje.</li>
                <li><strong>Ingen mobning eller chikane:</strong> Hadefuld tale, trusler, fornærmelser eller personlige angreb er strengt forbudt.</li>
                <li><strong>Ingen spam:</strong> Sender du flere end 3 beskeder på 2 sekunder, får du automatisk eskalerende pause (5s → 30s → 2m → 5m → 10m). Værter kan give pause i deres eget rum; admins kan give pause i et rum eller alle chatrum i op til 1 time. Spampausen nulstilles efter 10 minutter uden spam.</li>
                <li><strong>Respektér moderation:</strong> Hold brugernavne, rumnavne og beskeder pæne. Admins kan moderere rum og give adgangsforbud til ét rum eller alle chatrum.</li>
                <li><strong>Tilkald en admin:</strong> Skriv <code>/kaldadmin</code> (eller <code>/calladmin</code>) i chatten, hvis nogen bryder reglerne (kan bruges én gang hvert 5. minut). Beskeden sendes kun, når en admin er online, og gemmes ikke til senere. Misbrug ikke funktionen.</li>
              </ul>
            </article>
          </div>
        </div>
      )}
    </section>
  );
}
