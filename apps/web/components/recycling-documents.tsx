import type { AccessRequest } from "../lib/recycling-access-state";
import styles from "./recycling-access.module.css";

function time(value?: string) {
  return value
    ? new Intl.DateTimeFormat("de-DE", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "Noch ausstehend";
}

export function RecyclingDocuments({ access }: { access: AccessRequest }) {
  const entry = access.events.find((event) => event.eventType === "entry-confirmed");
  const dropoff = access.events.find((event) => event.eventType === "exit-scan");
  const exit = access.events.find((event) => event.eventType === "exit-confirmed");
  const completed = access.status === "completed";
  return (
    <aside className={styles.documents} aria-label="Belege der Simulation">
      <header>
        <h3>Ihre Demo-Belege</h3>
      </header>
      <section className={styles.document} aria-labelledby="access-document-title">
        <small>01 · Ausgestellt</small>
        <h4 id="access-document-title">Zugangsschein</h4>
        <dl>
          <div>
            <dt>Vorgang</dt>
            <dd>{access.reference}</dd>
          </div>
          <div>
            <dt>Recyclinghof</dt>
            <dd>{access.siteName}</dd>
          </div>
          <div>
            <dt>Ankunft</dt>
            <dd>{time(access.plannedArrivalAt)}</dd>
          </div>
        </dl>
      </section>
      <section className={styles.document} aria-labelledby="handover-document-title">
        <small>02 · {exit ? "Abgeschlossen" : entry ? "Wird ergänzt" : "Noch ausstehend"}</small>
        <h4 id="handover-document-title">Abgabeprotokoll</h4>
        <dl>
          <div>
            <dt>Einfahrt</dt>
            <dd>{time(entry?.occurredAt)}</dd>
          </div>
          <div>
            <dt>Abgabe</dt>
            <dd>
              {dropoff
                ? `${access.itemDescription} · ${time(dropoff.occurredAt)}`
                : "Noch ausstehend"}
            </dd>
          </div>
          <div>
            <dt>Ausfahrt</dt>
            <dd>{time(exit?.occurredAt)}</dd>
          </div>
        </dl>
      </section>
      <section
        className={styles.document}
        aria-labelledby="invoice-title"
        data-complete={completed}
      >
        <small>03 · {completed ? "Abgeschlossen" : dropoff ? "Entwurf" : "Noch ausstehend"}</small>
        <h4 id="invoice-title">{completed ? "Beispielrechnung" : "Rechnungsentwurf"}</h4>
        {dropoff ? (
          <>
            <p>RE-{access.reference}</p>
            <p className={styles.invoiceTotal}>
              <span>Demo-Nachtzugang · {access.itemDescription}</span>
              <strong>5,00 € brutto</strong>
            </p>
            <details className={styles.priceDetails}>
              <summary>Preisdetails anzeigen</summary>
              <table>
                <caption>Demo-Nachtzugang · {access.itemDescription}</caption>
                <tbody>
                  <tr>
                    <th scope="row">Servicepauschale netto</th>
                    <td>4,20 €</td>
                  </tr>
                  <tr>
                    <th scope="row">Beispiel-Umsatzsteuer 19 %</th>
                    <td>0,80 €</td>
                  </tr>
                  <tr>
                    <th scope="row">Gesamt brutto</th>
                    <td>
                      <strong>5,00 €</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </details>
          </>
        ) : (
          <p>Die Beispielabrechnung erscheint nach der simulierten Abgabe.</p>
        )}
        <p className={styles.invoiceNote}>
          <strong>Demo-Beleg · keine Zahlungsforderung.</strong>
        </p>
        {completed && (
          <p className={styles.integration}>
            <strong>Vorgesehener Folgeprozess:</strong> Übergabe über RegioConnect an SAP FI. In
            dieser Demo wird kein SAP-Beleg gebucht.
          </p>
        )}
      </section>
    </aside>
  );
}
