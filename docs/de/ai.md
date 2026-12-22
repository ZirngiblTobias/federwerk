# KI-Hilfe einrichten

[English version](../en/ai.md)

Die KI-Hilfe ist ein Gesprächspartner für deinen Plan. Sie spricht in der Rolle einer Figur, sammelt Ideen für eine Szene, schlägt leere Felder vor, wertet einen Szenentext aus, liest die Handlung gegen und beantwortet Fragen zum Projekt. Sie schreibt keinen Romantext und übernimmt nichts ohne deinen Klick. Sie antwortet in der Sprache, in der du Federwerk benutzt.

Sie ist aus, bis du einen Anbieter einträgst. Ohne sie funktioniert alles andere genauso.

## Anbieter eintragen

**Im Programm:** Einstellungen, „KI-Hilfe“. Anbieter wählen, Schlüssel und Modell eintragen, speichern. Es gelten dieselben Werte wie unten. Läuft [Ollama](https://ollama.com) auf demselben Rechner, wähle „OpenAI, Azure oder ein Modell auf eigener Hardware“ und trage als Adresse `http://localhost:11434/v1` ein, einen Schlüssel brauchst du dann nicht.

**Auf dem Server:** Trage in der `.env` einen dieser Blöcke ein und führe danach `docker compose up -d` aus.

**Anthropic (Claude)**

```env
AI_PROVIDER=anthropic
AI_API_KEY=…
AI_MODEL=claude-sonnet-5-6
```

Den Schlüssel legst du in der [Claude Console](https://platform.claude.com) an. Lässt du `AI_MODEL` leer, nimmt Federwerk `claude-sonnet-5-6`.

**OpenAI**

```env
AI_PROVIDER=openai
AI_API_KEY=…
AI_MODEL=Name des Modells
```

**Azure**

```env
AI_PROVIDER=openai
AI_API_KEY=…
AI_BASE_URL=https://NAME.openai.azure.com/openai/v1
AI_MODEL=Name deiner Bereitstellung
```

**Eigene Hardware mit Ollama**

```env
AI_PROVIDER=openai
AI_BASE_URL=http://host.docker.internal:11434/v1
AI_MODEL=Name aus "ollama list"
```

`host.docker.internal` ist der Rechner, auf dem Docker läuft. Steht Ollama auf einem anderen, trage dessen Adresse ein. Zwei Dinge musst du bei Ollama einstellen, sonst antwortet es nicht oder vergisst den Anfang der Frage. Das zweite gilt auch für das Programm:

- `OLLAMA_HOST=0.0.0.0`, damit es Anfragen aus dem Container annimmt. Achte darauf, dass der Port 11434 nicht aus dem Internet erreichbar ist.
- `OLLAMA_CONTEXT_LENGTH=32768`, denn die Übersicht eines großen Projekts ist lang.

Genauso funktionieren LM Studio, llama.cpp, vLLM und andere Programme, die das Format von OpenAI verstehen. Kleine Modelle halten sich nicht immer an die verlangte Form, dann meldet Federwerk, dass die Antwort nicht zu gebrauchen war.

## Im Projekt einschalten

Auch mit eingetragenem Anbieter schickt Federwerk nichts, bis die Person, der ein Projekt gehört, beim ersten Klick auf einen KI-Knopf zustimmt. Dabei steht, an welchen Dienst die Fragen gehen. Alle, die mitschreiben, können sie danach nutzen. Wer nur liest, nicht.

In den Einstellungen blendet jede Person die KI-Knöpfe für sich ganz aus.

## Was verschickt wird

Nur wenn jemand etwas fragt, und nur an den eingetragenen Dienst:

| Funktion | Inhalt |
|---|---|
| Mit einer Figur sprechen | ihr Blatt, ihre Beziehungen, die Szenen bis zur gewählten Stelle, euer Gespräch |
| Ideen für eine Szene, leere Felder, Handlung gegenlesen, Fragen | Übersicht des Projekts: Figuren, Orte, Beziehungen, Zusammenfassungen der Szenen |
| Text auswerten | der Text dieser einen Szene, dazu die Namen der Figuren und Orte |

Der Schlüssel bleibt auf dem Server und erreicht nie einen Browser. Im Programm liegt er verschlüsselt in deinem Datenordner. Was der Anbieter mit den Daten macht, steht in dessen Bedingungen. Wer das nicht möchte, nimmt ein Modell auf eigener Hardware.

## Kosten im Griff behalten

Auch bei einem sehr großen Projekt bleibt eine Frage meist unter 90.000 Zeichen, grob 30.000 Token. Mehr als 200.000 Zeichen lehnt Federwerk ab. Eine Antwort hat höchstens 8.000 Token. Pro Person und Stunde sind 60 Fragen möglich, auf dem Server änderst du das mit `AI_PER_HOUR`. Setze beim Anbieter zusätzlich ein Ausgabenlimit.

## Wenn etwas klemmt

| Meldung | Lösung |
|---|---|
| Keine KI-Knöpfe zu sehen | Es ist kein Anbieter eingetragen, bei Anthropic fehlt der Schlüssel oder bei den anderen das Modell. Oder die Knöpfe sind in den Einstellungen ausgeblendet |
| „Der KI-Dienst lehnt den hinterlegten Schlüssel ab“ | Schlüssel falsch, abgelaufen oder ohne Berechtigung für dieses Modell |
| „Der KI-Dienst kennt das Modell … nicht“ | Namen des Modells prüfen. Bei Azure zählt der Name der Bereitstellung |
| „Der KI-Dienst ist nicht erreichbar“ | Adresse prüfen. Bei Ollama hinter Docker fehlt meist `OLLAMA_HOST=0.0.0.0` |
| „Der KI-Dienst ist gerade ausgelastet oder das Guthaben ist aufgebraucht“ | Beim Anbieter nachsehen |
| „Die KI hat zu lange gebraucht“ | Nach vier Minuten bricht Federwerk ab. Ein kleineres Modell oder schnellere Hardware hilft |
