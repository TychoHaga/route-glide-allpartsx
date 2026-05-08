# Sentry Error Monitoring Setup Guide

Dit document legt uit hoe je Sentry error monitoring configureert voor AllParts Route.

## Wat is Sentry?

Sentry is een real-time error monitoring en crash reporting platform dat helpt bij:
- **Real-time error tracking**: Ontvang meldingen zodra er fouten optreden
- **Stack traces**: Zie exact waar in de code fouten gebeuren
- **User context**: Weet welke gebruiker een fout tegenkwam
- **Performance monitoring**: Track app prestaties en bottlenecks
- **Session replay**: Zie wat gebruikers deden voordat een error optrad

## Stap 1: Maak een Sentry Account

1. Ga naar [https://sentry.io](https://sentry.io)
2. Klik op "Sign Up" en maak een gratis account
3. Kies "React" als platform tijdens de setup

**Gratis tier omvat:**
- 5,000 errors per maand
- 10,000 performance traces per maand
- 50 session replays per maand
- Voldoende voor de meeste kleine tot middelgrote toepassingen

## Stap 2: Maak een Nieuw Project

1. Klik in Sentry dashboard op "Projects" → "Create Project"
2. Selecteer **"React"** als platform
3. Geef je project een naam (bijv. "allparts-route-production")
4. Kies een team (of gebruik "Personal")
5. Klik "Create Project"

## Stap 3: Kopieer je DSN

Na het aanmaken van het project zie je een **DSN (Data Source Name)**.

Dit ziet eruit als:
```
https://abc123def456@o123456.ingest.sentry.io/7890123
```

**Belangrijk**: Bewaar deze DSN veilig, je hebt deze nodig in de volgende stap.

## Stap 4: Configureer Environment Variabele

### Voor Development/Preview:

1. Open je `.env` bestand in de project root
2. Voeg de volgende regel toe:
   ```
   VITE_SENTRY_DSN="https://abc123def456@o123456.ingest.sentry.io/7890123"
   ```
3. Vervang de URL met jouw eigen DSN uit Stap 3

### Voor Productie Deployment:

Als je de app publiceert naar je eigen hosting (Netlify, Vercel, etc.):

**Netlify:**
1. Ga naar Site settings → Build & deploy → Environment
2. Voeg toe: `VITE_SENTRY_DSN` = je DSN waarde

**Vercel:**
1. Ga naar Project Settings → Environment Variables
2. Voeg toe: `VITE_SENTRY_DSN` = je DSN waarde

## Stap 5: Test de Integratie

### Development Test:

De Sentry integratie is **standaard uitgeschakeld in development mode** om onnodige errors te voorkomen.

### Production Test:

1. Deploy je app naar productie
2. Forceer een test error door deze code tijdelijk toe te voegen:
   ```typescript
   // Tijdelijk voor test - VERWIJDER NA TEST
   throw new Error("Sentry test error");
   ```
3. Open de productie app en trigger de error
4. Check je Sentry dashboard - binnen 30 seconden zou je de error moeten zien

## Wat wordt er Automatisch Gerapporteerd?

✅ **Errors & Crashes**: Alle JavaScript errors en unhandled promise rejections  
✅ **User Context**: Email, user ID, role, en company ID van ingelogde gebruikers  
✅ **Breadcrumbs**: Chronologische log van acties voor de error:
   - Authenticatie events (login, logout)
   - Navigatie (page changes)
   - Data operaties (create, update, delete)
   - User toasts en meldingen
   
✅ **Environment Data**: Browser, OS, app versie, environment (production/staging)  
✅ **Stack Traces**: Met source maps voor leesbare code locaties  
✅ **Session Replay**: (Bij errors) Video replay van gebruiker sessie  
✅ **Performance Metrics**: Page load times, API call durations

## Source Maps voor Betere Stack Traces

Source maps zijn al geconfigureerd in `vite.config.ts`:

```typescript
build: {
  sourcemap: true, // Genereert source maps
}
```

Dit betekent dat je **leesbare stack traces** krijgt met originele TypeScript code, in plaats van geminificeerde code.

⚠️ **Let op**: Source maps worden publiek geserveerd. Voor extra beveiliging kun je Sentry's [source map upload](https://docs.sentry.io/platforms/javascript/sourcemaps/) gebruiken.

## Geavanceerde Configuratie (Optioneel)

### 1. Release Tracking

Om elke deployment te tracken, voeg een versie toe aan `.env`:
```
VITE_APP_VERSION="1.2.3"
```

Dit helpt om te zien welke versie van de app fouten veroorzaakt.

### 2. Sample Rates Aanpassen

In `src/config/sentry.ts` kun je aanpassen hoeveel data wordt verzameld:

```typescript
tracesSampleRate: 0.1,           // 10% van alle traces
replaysSessionSampleRate: 0.1,   // 10% van normale sessies
replaysOnErrorSampleRate: 1.0,   // 100% van sessies met errors
```

**Verhoog deze waarden** als je meer data wilt, maar dit kan je Sentry quota sneller opgebruiken.

### 3. Alerts Instellen

In Sentry dashboard:
1. Ga naar "Alerts" → "Create Alert"
2. Stel alerts in voor:
   - Nieuwe types errors
   - Error spike (plotselinge toename)
   - Performance degradation

Je kunt alerts ontvangen via:
- Email
- Slack
- Discord
- PagerDuty
- Webhook

## Privacy & GDPR Compliance

✅ **Wachtwoorden worden NOOIT gelogd** - automatisch gefilterd  
✅ **Tokens worden gefilterd** - niet zichtbaar in breadcrumbs  
✅ **Session replay maskeert tekst** - alleen interacties zichtbaar, geen content  
✅ **User IDs zijn gehashed** - geen direct identificeerbare informatie  

Voor extra privacy kun je in `src/config/sentry.ts` toevoegen:
```typescript
beforeSend(event) {
  // Verwijder sensitieve data
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
  }
  return event;
}
```

## Kosten Monitoring

### Gratis Tier Limieten:
- 5,000 errors/maand
- 10,000 performance events/maand
- 50 session replays/maand

### Als je limieten overschrijdt:
- Sentry stopt met data verzamelen (geen extra kosten!)
- Je ontvangt een email notificatie
- Oude data blijft beschikbaar

### Cost Optimization Tips:
1. Filter niet-kritieke errors (bijv. ResizeObserver) in `beforeSend`
2. Reduce sample rates voor performance monitoring
3. Beperk session replay tot alleen errors
4. Filter development/test traffic

## Troubleshooting

### "Sentry is not initialized"
➜ Check of `VITE_SENTRY_DSN` correct is ingesteld in je `.env`

### "No errors showing in dashboard"
➜ Sentry is uitgeschakeld in development - test in productie
➜ Check of errors door `beforeSend` filter worden tegengehouden

### "Source maps not working"
➜ Verify `sourcemap: true` in `vite.config.ts`
➜ Check of build succesvol was zonder errors

### "Too many events, quota exceeded"
➜ Reduce sample rates in `src/config/sentry.ts`
➜ Add filters in `beforeSend` voor niet-kritieke errors
➜ Overweeg upgrade naar betaalde tier

## Nuttige Links

- **Sentry Dashboard**: [https://sentry.io](https://sentry.io)
- **React Documentation**: [https://docs.sentry.io/platforms/javascript/guides/react/](https://docs.sentry.io/platforms/javascript/guides/react/)
- **Source Maps Guide**: [https://docs.sentry.io/platforms/javascript/sourcemaps/](https://docs.sentry.io/platforms/javascript/sourcemaps/)
- **Performance Monitoring**: [https://docs.sentry.io/product/performance/](https://docs.sentry.io/product/performance/)
- **Pricing**: [https://sentry.io/pricing/](https://sentry.io/pricing/)

## Support

Voor vragen over de Sentry integratie:
1. Check Sentry's uitgebreide documentatie
2. Sentry Community Discord: [https://discord.gg/sentry](https://discord.gg/sentry)
3. GitHub Issues voor @sentry/react

---

**Klaar om te starten?** Volg de stappen hierboven en je error monitoring is binnen 10 minuten operationeel! 🚀
