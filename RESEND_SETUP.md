# E-mail Configuratie met Resend

## Overzicht
AllPartsRoute gebruikt [Resend](https://resend.com) voor het versturen van uitnodigingsemails naar nieuwe gebruikers. Deze handleiding legt uit hoe je Resend correct configureert zodat e-mails betrouwbaar aankomen.

## Waarom is dit nodig?
- **Veiligheid**: We sturen geen wachtwoorden meer per e-mail, maar veilige invitation links
- **Betrouwbaarheid**: E-mails vanuit een geverifieerd domein worden niet als spam gemarkeerd
- **Professionaliteit**: E-mails komen van jullie eigen domein (bijv. `noreply@allpartsroute.com`)

## Stap 1: Resend Account aanmaken
1. Ga naar [resend.com](https://resend.com) en maak een account aan
2. Klik op "Start building" en volg de onboarding

## Stap 2: Domein Verificatie (BELANGRIJK!)

### 2.1 Domein toevoegen
1. Ga naar [resend.com/domains](https://resend.com/domains)
2. Klik op "Add Domain"
3. Voer je domein in (bijv. `allpartsroute.com`)
4. Klik op "Add"

### 2.2 DNS Records instellen
Resend toont nu 3 DNS records die je moet toevoegen bij je domein registrar (bijv. TransIP, Hostnet, Vercel):

**SPF Record:**
- Type: `TXT`
- Name: `@` of `allpartsroute.com`
- Value: `v=spf1 include:_spf.resend.com ~all`

**DKIM Record:**
- Type: `TXT`
- Name: `resend._domainkey`
- Value: (de lange key die Resend toont)

**Return-Path Record:**
- Type: `CNAME`
- Name: `resend`
- Value: `feedback.resend.com`

### 2.3 Verificatie controleren
1. Wacht 5-10 minuten na het toevoegen van de DNS records
2. Ga terug naar Resend en klik op "Verify DNS Records"
3. Als alles goed is, zie je ✅ "Verified" bij je domein

**Let op**: DNS propagatie kan tot 24-48 uur duren, maar meestal werkt het binnen 10 minuten.

## Stap 3: API Key aanmaken
1. Ga naar [resend.com/api-keys](https://resend.com/api-keys)
2. Klik op "Create API Key"
3. Geef een naam (bijv. "AllPartsRoute Production")
4. Selecteer "Full access" of "Sending access"
5. Klik op "Create"
6. **BELANGRIJK**: Kopieer de API key direct - je kunt deze maar één keer zien!

## Stap 4: Supabase Secrets Configureren

### 4.1 RESEND_API_KEY instellen
De `RESEND_API_KEY` is al aanwezig in jullie Supabase secrets. Als je deze wilt updaten:
1. Ga naar [Supabase Dashboard](https://supabase.com/dashboard/project/hzygjhytkvfjgtkrldii/settings/functions)
2. Scroll naar "Secrets"
3. Vind `RESEND_API_KEY`
4. Klik op "Edit" en plak de nieuwe API key
5. Klik op "Save"

### 4.2 FROM_EMAIL instellen (NIEUW - VERPLICHT!)
Dit is de afzender die gebruikers zullen zien in hun inbox:

1. Ga naar [Supabase Dashboard Secrets](https://supabase.com/dashboard/project/hzygjhytkvfjgtkrldii/settings/functions)
2. Klik op "Add new secret"
3. Naam: `FROM_EMAIL`
4. Waarde: `AllPartsRoute <noreply@allpartsroute.com>` 
   - Of een ander e-mailadres van je **geverifieerde** domein
   - Formaat: `Display Name <email@jouwdomein.com>`
5. Klik op "Save"

**Voorbeelden van correcte FROM_EMAIL waarden:**
- `AllPartsRoute <noreply@allpartsroute.com>`
- `Beheer <info@allpartsroute.com>`
- `No Reply <no-reply@allpartsroute.com>`

**Let op**: Het e-mailadres MOET op het domein staan dat je bij Resend hebt geverifieerd!

## Stap 5: Supabase Auth URL Configuratie

Voor productie-gebruik moeten de redirect URLs correct zijn ingesteld:

1. Ga naar [Supabase Auth Settings](https://supabase.com/dashboard/project/hzygjhytkvfjgtkrldii/auth/url-configuration)
2. **Site URL**: Stel in op je productie URL
   - Voorbeeld: `https://allpartsroute.com`
3. **Redirect URLs**: Voeg toe:
   - `https://allpartsroute.com/reset-password`
   - `https://allpartsroute.netlify.app/reset-password` (voor staging)
   - Eventuele andere preview URLs
4. Klik op "Save"

## Stap 6: Testen

### Test 1: E-mail versturen via de applicatie
1. Log in als admin
2. Ga naar "Beheer" → "Gebruikers"
3. Maak een nieuwe gebruiker aan met je eigen e-mailadres
4. Controleer je inbox (en spam folder!)
5. Klik op de "Stel je wachtwoord in" knop in de e-mail

### Test 2: Handmatige test via Resend
1. Ga naar [Resend Dashboard](https://resend.com/emails)
2. Klik op "Send test email"
3. Voer je e-mailadres in
4. Klik op "Send"
5. Controleer of de e-mail aankomt

## Veelvoorkomende Problemen

### ❌ "Email configuration error: FROM_EMAIL not set or invalid"
**Oplossing**: 
- Controleer of `FROM_EMAIL` secret bestaat in Supabase
- Controleer of de waarde een geldig e-mailadres bevat met @
- Controleer of het domein overeenkomt met je geverifieerde Resend domein

### ❌ "You can only send testing emails..."
**Oplossing**: 
- Je domein is nog niet geverifieerd bij Resend
- Ga naar [resend.com/domains](https://resend.com/domains)
- Controleer of je domein "Verified" status heeft
- Zo niet, controleer de DNS records bij je domein registrar

### ❌ E-mails komen aan in spam
**Oplossing**:
- Controleer of alle 3 de DNS records correct zijn ingesteld (SPF, DKIM, Return-Path)
- Gebruik [mail-tester.com](https://www.mail-tester.com/) om je e-mail score te checken
- Wacht 24-48 uur voor volledige DNS propagatie

### ❌ Invitation link werkt niet / redirect fout
**Oplossing**:
- Controleer de Site URL en Redirect URLs in Supabase Auth configuratie
- Zorg dat je productie domein is toegevoegd als redirect URL
- Check of de URL eindigt op `/reset-password`

### ❌ 403 Validation Error van Resend
**Oplossing**:
- Je probeert te verzenden vanaf een niet-geverifieerd domein
- Ga terug naar Stap 2 en verifieer je domein
- Check of het FROM_EMAIL domein overeenkomt met je geverifieerde domein

## DNS Verificatie Checken

Je kunt de DNS records controleren met deze tools:
- [DNSChecker.org](https://dnschecker.org/)
- [MXToolbox](https://mxtoolbox.com/SuperTool.aspx)
- `dig TXT allpartsroute.com` (command line)
- `dig TXT resend._domainkey.allpartsroute.com` (command line)

## Support

Als je vast loopt:
1. Check de Edge Function logs in Supabase:
   - [send-welcome-email logs](https://supabase.com/dashboard/project/hzygjhytkvfjgtkrldii/functions/send-welcome-email/logs)
   - [create-user logs](https://supabase.com/dashboard/project/hzygjhytkvfjgtkrldii/functions/create-user/logs)

2. Check de Resend logs:
   - [Resend Email Logs](https://resend.com/emails)

3. Gebruik de "Opnieuw e-mailen" knop in de admin UI als de eerste poging faalt

## Checklist

- [ ] Resend account aangemaakt
- [ ] Domein toegevoegd aan Resend
- [ ] SPF record toegevoegd aan DNS
- [ ] DKIM record toegevoegd aan DNS
- [ ] Return-Path record toegevoegd aan DNS
- [ ] Domein status is "Verified" in Resend
- [ ] API key aangemaakt in Resend
- [ ] `RESEND_API_KEY` secret ingesteld in Supabase
- [ ] `FROM_EMAIL` secret ingesteld in Supabase (met geverifieerd domein!)
- [ ] Site URL ingesteld in Supabase Auth
- [ ] Redirect URLs toegevoegd in Supabase Auth
- [ ] Test e-mail succesvol verstuurd en ontvangen
- [ ] Invitation link werkt en redirect naar reset-password pagina

---

**Datum configuratie**: {{DATE}}
**Project ID**: hzygjhytkvfjgtkrldii
**Domein**: allpartsroute.com (of jouw domein)
