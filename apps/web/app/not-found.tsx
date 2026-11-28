import { Action, Card } from "@waste/ui";

export default function NotFound() {
  return (
    <main className="centered-state">
      <Card className="state-card">
        <p className="eyebrow">Angebot nicht verfügbar</p>
        <h1>Dieses Angebot ist hier nicht verfügbar.</h1>
        <p>
          Die Kommune oder Funktion ist nicht freigeschaltet. Bitte wählen Sie eine verfügbare
          Kommune.
        </p>
        <Action href="/">Kommune auswählen</Action>
      </Card>
    </main>
  );
}
