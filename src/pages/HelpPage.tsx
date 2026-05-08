import React, { useState } from 'react';
import { MobileHeader } from '@/components/mobile/MobileHeader';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { 
  Search, Route, Clock, Camera, Shield, HelpCircle, MessageCircle,
  UserPlus, Link, Mail, Building, Calendar, AlertCircle, Map,
  CalendarDays, Zap, BarChart, ListChecks, GitCompare, Eye,
  Workflow, Repeat, LayoutDashboard, CheckCircle, LogIn, Rocket,
  Users, PenTool, ScanBarcode, Share2, Megaphone, MessageSquare,
  Bell, Car, Settings, Timer, Smartphone, RefreshCw
} from 'lucide-react';

interface HelpItem {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  content: string;
  category: 'basic' | 'driver' | 'admin' | 'super_admin';
  tags: string[];
}

const helpItems: HelpItem[] = [
  // ===== BASIC =====
  {
    id: 'login',
    title: 'Inloggen',
    description: 'Hoe log je in en wat te doen bij problemen',
    icon: LogIn,
    category: 'basic',
    tags: ['inloggen', 'wachtwoord', 'toegang'],
    content: `**Inloggen:**
- Ga naar de inlogpagina
- Kies "Bedrijf" (chauffeur/admin) of "Klant" (klantportaal)
- Voer je e-mailadres en wachtwoord in
- Klik op "Inloggen"

**Wachtwoord vergeten?**
- Klik "Wachtwoord vergeten"
- Vul je e-mailadres in
- Je ontvangt een e-mail met een reset-link
- Let op: link is 1 uur geldig

**Problemen met inloggen?**
- Controleer of je e-mailadres correct is
- Zorg dat Caps Lock uit staat
- Je account moet goedgekeurd zijn door een admin
- Neem contact op via de Feedback functie`
  },
  {
    id: 'pwa-install',
    title: 'App Installeren op Telefoon',
    description: 'PWA installatie instructies',
    icon: Smartphone,
    category: 'basic',
    tags: ['installeren', 'app', 'pwa', 'telefoon'],
    content: `### App Installeren

De app werkt als een echte app op je telefoon!

**iPhone (Safari):**
1. Open de app in Safari
2. Tik op het "Delen" icoon (vierkantje met pijl)
3. Scroll naar "Zet op beginscherm"
4. Tik "Voeg toe"

**Android (Chrome):**
1. Open de app in Chrome
2. Tik op de 3 puntjes (rechtsboven)
3. Kies "App installeren"
4. Bevestig

**Voordelen:**
✅ Sneller opstarten
✅ Betere offline werking
✅ Push notificaties
✅ Volledig scherm
✅ Altijd de laatste versie`
  },
  {
    id: 'offline-mode',
    title: 'Offline Werking',
    description: 'Wat werkt er zonder internet',
    icon: AlertCircle,
    category: 'basic',
    tags: ['offline', 'internet', 'verbinding'],
    content: `### Offline Werking

**Wat werkt zonder internet?**
✅ App openen (als geïnstalleerd)
✅ Eerder geladen routes bekijken
✅ Taken voltooien (worden lokaal opgeslagen)
✅ Foto's maken (worden later gesynchroniseerd)

**Wat werkt NIET zonder internet?**
❌ Nieuwe data laden
❌ Live tracking
❌ Inloggen

**Synchronisatie:**
- Zodra internet terugkomt worden alle wijzigingen automatisch verstuurd
- Een gele balk verschijnt na 5 minuten offline
- Foto's worden automatisch geüpload bij verbinding

**Tip:** Installeer de app voor betere offline werking!`
  },
  {
    id: 'feedback-help',
    title: 'Feedback & Vragen Stellen',
    description: 'Contact opnemen met AllParts Route',
    icon: MessageSquare,
    category: 'basic',
    tags: ['feedback', 'vragen', 'contact', 'support'],
    content: `### Feedback & Vragen

**Hoe stuur je feedback?**
1. Ga naar Admin → Feedback
2. Vul je vraag of opmerking in
3. Klik "Feedback Versturen"

**Wat kun je versturen?**
- Vragen over de app
- Suggesties voor verbeteringen
- Problemen melden
- Opmerkingen

**Antwoord:**
- AllParts Route bekijkt je bericht
- Je ziet het antwoord terug bij "Mijn ingediende feedback"
- Status gaat van "In behandeling" naar "Beantwoord"`
  },

  // ===== DRIVER =====
  {
    id: 'driver-home',
    title: 'Home Dashboard',
    description: 'Je startscherm als chauffeur',
    icon: LayoutDashboard,
    category: 'driver',
    tags: ['home', 'dashboard', 'overzicht'],
    content: `### Home Dashboard

**Wat zie je?**
- Begroeting met je naam
- Voortgangsring (% taken voltooid)
- Geschatte aankomsttijd volgende stop
- Samenvatting van je routes vandaag
- Aantal openstaande en voltooide taken

**Gedeelde accounts:**
- Bij gedeelde accounts selecteer je je naam bij het starten
- Eenmaal gekozen blijft dit de hele dag actief

**Navigatie:**
- Home: Overzicht
- Routes: Je routes en taken
- Tijd: Werkuren registreren
- Help: Deze pagina`
  },
  {
    id: 'routes-view',
    title: 'Routes & Taken',
    description: 'Je routes bekijken en taken voltooien',
    icon: Route,
    category: 'driver',
    tags: ['routes', 'navigatie', 'klanten', 'taken'],
    content: `### Routes & Taken

**Routes bekijken:**
- Ga naar "Routes" tab
- Je ziet je toegewezen routes
- Tik op een route voor de klantenlijst

**Taken voltooien:**
1. Tik op een klant/leverancier
2. Klik "Voltooien"
3. Maak eventueel foto's (max 5)
4. Voeg handtekening toe (indien vereist)
5. Scan barcode (indien ingeschakeld)
6. Bevestig

**Niet gelukt?**
- Kies "Niet gelukt"
- Selecteer een reden (bijv. "Niet thuis", "Geweigerd")
- Voeg eventueel een notitie toe

**Navigatie naar klant:**
- Tik op het adres voor Google Maps
- Of gebruik de navigatie-knop

**Volgorde aanpassen:**
- Houd een taak ingedrukt en sleep naar de gewenste positie`
  },
  {
    id: 'add-to-route',
    title: 'Klant/Leverancier Toevoegen aan Route',
    description: 'Onderweg iets toevoegen',
    icon: UserPlus,
    category: 'driver',
    tags: ['toevoegen', 'route', 'klant', 'leverancier'],
    content: `### Toevoegen aan Route

**Hoe?**
1. Tik op de "+" knop in je route
2. Je ziet een zoekscherm (klanten en leveranciers samen)
3. Typ de naam of het nummer
4. Tik op de gewenste klant/leverancier
5. Wordt direct aan je route toegevoegd

**Tips:**
- Zoek op naam, nummer of alias
- Wis het zoekveld met het kruisje
- Keyboard verdwijnt automatisch bij scrollen
- Leveranciers worden herkenbaar weergegeven`
  },
  {
    id: 'time-tracking-driver',
    title: 'Tijd Registratie',
    description: 'Werktijd registreren',
    icon: Clock,
    category: 'driver',
    tags: ['tijd', 'registratie', 'werktijd', 'uren'],
    content: `### Tijd Registratie

**Werkdag starten:**
- Ga naar "Tijd" tab
- Klik "Start werkdag"
- Tijd loopt automatisch

**Pauze nemen:**
- Klik "Pauze"
- Klik "Hervatten" om verder te gaan

**Werkdag stoppen:**
- Klik "Stop werkdag"
- Je totale werktijd wordt opgeslagen

**Automatisch:**
- Tijd start mogelijk automatisch bij inloggen (instelling admin)
- Tijd stopt automatisch om 18:00 (standaard)
- Betaalde tijd beperkt tot ingestelde uren

**Tip:** Controleer je uren aan het eind van de dag!`
  },
  {
    id: 'camera-signature',
    title: 'Foto\'s & Handtekening',
    description: 'Bewijs vastleggen bij levering',
    icon: Camera,
    category: 'driver',
    tags: ['camera', 'foto', 'handtekening', 'bewijs'],
    content: `### Foto's & Handtekening

**Foto's maken (max 5 per levering):**
1. Bij het voltooien van een taak
2. Tik op het camera-icoon
3. Maak foto (camera opent automatisch)
4. Foto wordt opgeslagen

**Handtekening vastleggen:**
1. Bij voltooien verschijnt een tekenveld
2. Laat de klant tekenen op het scherm
3. Bevestig de handtekening

**Barcode scannen:**
- Indien ingeschakeld door admin
- Scan de barcode van het pakket
- Wordt automatisch gekoppeld aan de taak

**Tips:**
- Zorg voor goede belichting bij foto's
- Foto van pakket op locatie is het beste bewijs
- Handtekening is vereist als de admin dit heeft ingesteld`
  },
  {
    id: 'driver-notes',
    title: 'Notities & Retouren',
    description: 'Notities toevoegen en retouren melden',
    icon: ListChecks,
    category: 'driver',
    tags: ['notities', 'retouren', 'opmerkingen'],
    content: `### Notities & Retouren

**Notities bij klant:**
- Bij het voltooien kun je een notitie toevoegen
- Snelkeuze uit vooraf ingestelde templates
- Notities zijn tijdelijk en worden gewist na voltooiing

**Retouren melden:**
1. Ga naar de Retouren sectie
2. Selecteer klant
3. Vul productcode en reden in
4. Meld de retour

**Klantenhistorie:**
- Bekijk eerdere leveringen per klant
- Zie notities en problemen van vorige bezoeken`
  },

  // ===== ADMIN =====
  {
    id: 'admin-dashboard',
    title: 'Admin Dashboard Overzicht',
    description: 'Navigatie en structuur',
    icon: LayoutDashboard,
    content: `### Admin Dashboard

**Hoofdnavigatie:**
- Dashboard: KPI's en statistieken
- Routes: Route beheer en optimalisatie
- Tijd: Tijdregistratie overzicht
- Admin: Alle beheerfuncties

**Admin menu:**
- Klanten: Klantenbeheer, uitnodigingen
- Leveranciers: Schema's voor ophalen
- Routes: Aanmaken, chauffeur toewijzen
- Taken: Overzicht en handmatig toevoegen
- Gebruikers: Accounts beheren
- Voertuigen: Wagenpark beheer
- Live Tracking: Realtime chauffeur locaties
- Analytics: Prestatie-inzichten
- Feedback: Vragen sturen naar AllParts Route
- Mededelingen: Berichten aan chauffeurs/klanten
- Instellingen: Feature configuratie`,
    category: 'admin',
    tags: ['dashboard', 'navigatie', 'admin']
  },
  {
    id: 'admin-first-steps',
    title: 'Eerste Stappen als Admin',
    description: 'Checklist om te beginnen',
    icon: Rocket,
    content: `### Aan de Slag

**Stap 1: Klanten toevoegen**
- Admin → Klanten → "Klant toevoegen"
- Vul naam, adres en klantnummer in
- Koppel direct aan routes
- Klant verschijnt automatisch bij chauffeur

**Stap 2: Routes aanmaken**
- Admin → Routes → "Route toevoegen"
- Geef een naam (bijv. "Route Noord")
- Wijs een vaste chauffeur toe (of gebruik dagelijkse toewijzing)

**Stap 3: Leveranciers instellen**
- Admin → Leveranciers → "Toevoegen"
- Stel terugkerend schema in (dagen + tijden)
- Taken worden automatisch om 06:00 aangemaakt

**Stap 4: Instellingen controleren**
- Admin → Instellingen
- Schakel gewenste features in (tracking, barcode, handtekening)`,
    category: 'admin',
    tags: ['beginnen', 'setup', 'admin', 'starten']
  },
  {
    id: 'customers-add',
    title: 'Klanten Beheren',
    description: 'Klanten toevoegen en beheren',
    icon: UserPlus,
    content: `### Klanten Beheren

**Klant toevoegen:**
1. Admin → Klanten → "Toevoegen"
2. Vul in: Naam, Adres, Klantnummer
3. Optioneel: barcode, zoekaliassen, openingstijden
4. Vink routes aan om direct te koppelen
5. "Klant aanmaken"

**Wat gebeurt automatisch?**
✅ Klant verschijnt in routes
✅ Taak wordt aangemaakt (pending)
✅ Chauffeur krijgt toegang

**Klant bewerken:**
- Klik op een klant om gegevens aan te passen
- Wijzig adres, openingstijden, gesloten dagen

**Klant deactiveren:**
- Zet "Actief" uit
- Klant verdwijnt uit routes maar data blijft behouden`,
    category: 'admin',
    tags: ['klanten', 'toevoegen', 'beheren']
  },
  {
    id: 'customers-invitation',
    title: 'Klant Uitnodigingen & Portal',
    description: 'Klanten toegang tot het portaal',
    icon: Mail,
    content: `### Klant Portal

**Uitnodiging versturen:**
1. Admin → Klanten
2. Klik "Uitnodiging versturen"
3. Voer het e-mailadres van de klant in
4. Klant ontvangt een e-mail met link (7 dagen geldig)
5. Klant maakt een account aan

**Wat ziet de klant in het portaal?**
✅ Geplande leveringen voor vandaag
✅ "X stops verwijderd" (relatieve afstand)
✅ Geschatte aankomsttijd
✅ Leveringshistorie
✅ Mededelingen

**Wat ziet de klant NIET?**
❌ Exacte GPS locatie chauffeur
❌ Kaart met chauffeur positie
❌ Namen van andere klanten
❌ Route-informatie

**Privacy:** Klanten zien alleen hun eigen leveringen.`,
    category: 'admin',
    tags: ['klanten', 'uitnodigingen', 'portal', 'privacy']
  },
  {
    id: 'suppliers-add',
    title: 'Leveranciers & Schema\'s',
    description: 'Ophaallocaties met automatische taken',
    icon: Building,
    content: `### Leveranciers

**Leverancier = vaste ophaallocatie**
(bijv. groothandel, magazijn)

**Aanmaken:**
1. Admin → Leveranciers → "Toevoegen"
2. Vul in: Naam, Adres, Nummer
3. Koppel aan routes
4. "Aanmaken"

**Terugkerend schema instellen:**
1. Klik "Schema toevoegen"
2. Selecteer route
3. Vink dagen aan (ma-vr)
4. Stel optioneel een tijd in
5. "Schema opslaan"

**Automatisch systeem:**
🕕 06:00 → Taken worden aangemaakt
🕛 18:15 → Voltooide taken worden opgeruimd
♻️ Volgende dag → Opnieuw aangemaakt

**Verschil met klanten:**
- Leveranciers: Ophalen (automatisch terugkerend)
- Klanten: Afleveren (handmatig toevoegen)`,
    category: 'admin',
    tags: ['leveranciers', 'schema', 'automatisch', 'ophalen']
  },
  {
    id: 'routes-create',
    title: 'Routes Aanmaken & Beheren',
    description: 'Routes opzetten en chauffeurs toewijzen',
    icon: Map,
    content: `### Routes

**Route aanmaken:**
1. Admin → Routes → "Toevoegen"
2. Geef een naam (bijv. "Route Noord")
3. Beschrijving (optioneel)
4. Wijs een vaste chauffeur toe (optioneel)
5. "Route aanmaken"

**Chauffeur toewijzing:**

**Vast:** Chauffeur is permanent gekoppeld
**Dagelijks:** Elke dag een andere chauffeur toewijzen via "Dagelijkse Toewijzing"

**Klanten/leveranciers koppelen:**
- Via het route-beheer
- Of bij het aanmaken van klanten/leveranciers

**Volgorde aanpassen:**
- Drag & drop in het route-beheer
- Het systeem leert de volgorde na 3+ voltooiingen

**Smart Routing:**
- Klik "Optimaliseer" voor automatische routeberekening
- Gebruikt Mapbox voor kortste route
- Houdt rekening met geleerde stoptijden`,
    category: 'admin',
    tags: ['routes', 'aanmaken', 'beheren', 'chauffeur']
  },
  {
    id: 'routes-daily',
    title: 'Dagelijkse Chauffeur Toewijzing',
    description: 'Flexibel chauffeurs roosteren',
    icon: CalendarDays,
    content: `### Dagelijkse Toewijzing

**Wanneer gebruiken?**
- Wisselende roosters
- Vakantie vervanging
- Invallers

**Hoe toewijzen?**
1. Routes → "Dagelijkse Toewijzing"
2. Selecteer route
3. Selecteer datum
4. Selecteer chauffeur
5. "Opslaan"

**Gevolg:**
✅ Chauffeur ziet de route op die dag
✅ Krijgt automatisch toegang tot klanten
✅ Na die dag verdwijnt de toewijzing

**Belangrijk:**
- Werkt naast de vaste chauffeur
- Chauffeur moet 'driver' rol en goedgekeurd zijn`,
    category: 'admin',
    tags: ['routes', 'dagelijks', 'roosteren', 'toewijzing']
  },
  {
    id: 'tasks-system',
    title: 'Taken Systeem',
    description: 'Hoe taken werken',
    icon: ListChecks,
    content: `### Taken

**Klanttaken:**
- Worden aangemaakt wanneer een klant aan een route wordt gekoppeld
- Niet automatisch terugkerend
- Na voltooiing verdwijnt de taak (opruiming om 18:15)

**Leverancierstaken:**
- Automatisch aangemaakt via schema's (06:00)
- Elke dag opnieuw (op ingestelde dagen)
- Na voltooiing opgeruimd (18:15)

**Taakstatus:**
pending → in_progress → completed

**Handmatig taak toevoegen:**
Admin → Taken → "Handmatig Toevoegen"

**Zichtbaarheid plannen:**
- Admin kan een "zichtbaar vanaf" tijdstip instellen
- Taak verschijnt pas op dat moment bij de chauffeur`,
    category: 'admin',
    tags: ['taken', 'systeem', 'automatisch']
  },
  {
    id: 'live-tracking',
    title: 'Live Tracking',
    description: 'Realtime chauffeur locaties volgen',
    icon: Eye,
    content: `### Live Tracking

**Vereisten:**
1. Mapbox token instellen (VITE_MAPBOX_TOKEN)
2. Feature instellingen: "Live Locatie Tracking" aan
3. Chauffeur geeft GPS-toestemming in browser

**Kaart bekijken:**
Admin → Live Driver Tracking
🟢 Actief (< 5 min geleden)
🟡 Verouderd (5-15 min)
🔴 Inactief (> 15 min)

**Instellingen:**
- Tracking interval: standaard 30 seconden
- Updates worden gedempt (max elke 30 sec)
- Locatie tracking start bij inloggen

**Privacy:**
- Klanten zien GEEN realtime GPS
- Klanten zien alleen "X stops verwijderd"
- Tracking is onzichtbaar voor chauffeurs

**Kosten:** Mapbox biedt 50.000 loads/maand gratis`,
    category: 'admin',
    tags: ['tracking', 'gps', 'mapbox', 'live', 'locatie']
  },
  {
    id: 'user-management',
    title: 'Gebruikersbeheer',
    description: 'Accounts aanmaken en beheren',
    icon: Users,
    content: `### Gebruikersbeheer

**Nieuwe gebruiker:**
1. Admin → Gebruikers
2. "Gebruiker toevoegen"
3. Vul naam en e-mail in
4. Selecteer rol (driver, admin, balie)
5. Gebruiker ontvangt een uitnodigingsmail

**Rollen:**
- **Driver:** Chauffeur, ziet routes en taken
- **Admin:** Beheert klanten, routes, chauffeurs
- **Balie:** Kantoor, kan routes en toewijzingen beheren
- **Super Admin:** Volledig beheer over alle bedrijven

**Account goedkeuren:**
- Nieuwe registraties moeten worden goedgekeurd
- Pas daarna krijgt de gebruiker toegang

**Account deactiveren:**
- Zet "Actief" uit om tijdelijk te blokkeren
- Of verwijder het account volledig`,
    category: 'admin',
    tags: ['gebruikers', 'accounts', 'rollen', 'beheer']
  },
  {
    id: 'shared-drivers',
    title: 'Gedeelde Chauffeur Accounts',
    description: 'Eén account voor meerdere chauffeurs',
    icon: Share2,
    content: `### Gedeelde Accounts

**Wat is het?**
Eén inlogaccount dat door meerdere chauffeurs wordt gedeeld (bijv. voor wisselende bezorgers).

**Hoe werkt het?**
1. Admin → Gedeelde Accounts
2. Maak een gedeeld account aan
3. Voeg chauffeursnamen toe
4. Bij inloggen kiest de chauffeur zijn/haar naam

**Regels:**
- Keuze geldt voor de hele kalenderdag
- Handmatige stop vereist aan einde van de dag
- Functionaliteit is identiek aan een vast account
- Tijd wordt geregistreerd op de gekozen naam

**Beheer:**
- Alleen admins kunnen gedeelde accounts beheren
- Chauffeurs toevoegen/verwijderen via admin panel`,
    category: 'admin',
    tags: ['gedeeld', 'account', 'chauffeurs', 'shared']
  },
  {
    id: 'announcements',
    title: 'Mededelingen',
    description: 'Berichten sturen naar chauffeurs en klanten',
    icon: Megaphone,
    content: `### Mededelingen

**Mededeling aanmaken:**
1. Admin → Mededelingen
2. "Nieuwe mededeling"
3. Vul titel en bericht in
4. Kies doelgroep: Chauffeurs, Klanten of Beide
5. Stel prioriteit in (info, waarschuwing, urgent)
6. Optioneel: start- en einddatum

**Waar verschijnt het?**
- Chauffeurs: op het home dashboard
- Klanten: in het klantenportaal

**Beheren:**
- Activeren/deactiveren
- Bewerken
- Verwijderen`,
    category: 'admin',
    tags: ['mededelingen', 'berichten', 'announcements']
  },
  {
    id: 'vehicles',
    title: 'Voertuigen Beheer',
    description: 'Wagenpark registreren',
    icon: Car,
    content: `### Voertuigen

**Voertuig toevoegen:**
1. Admin → Voertuigen
2. "Voertuig toevoegen"
3. Vul kenteken, merk, model in
4. Wijs toe aan chauffeur (optioneel)

**Functies:**
- Overzicht wagenpark
- Koppeling aan chauffeurs
- Tracking per voertuig`,
    category: 'admin',
    tags: ['voertuigen', 'auto', 'wagenpark']
  },
  {
    id: 'feature-settings',
    title: 'Feature Instellingen',
    description: 'App functies in- en uitschakelen',
    icon: Settings,
    content: `### Feature Instellingen

Admin → Instellingen → Feature Instellingen

**Beschikbare opties:**
- ✅ Live Locatie Tracking (interval instelbaar)
- ✅ Klant Tracking (relatieve positie)
- ✅ Foto verplicht bij aflevering
- ✅ Handtekening verplicht bij aflevering
- ✅ Barcode scanning
- ✅ Retouren module
- ✅ Failure reasons (reden bij niet-levering)
- ✅ Automatische tijdregistratie

**Analytics instellingen:**
- Brandstofprijs per liter
- Besparingspercentage
- Kosten per minuut

**Tracking interval:**
- Standaard: 30 seconden
- Minimum: 30 seconden (om API-kosten te beperken)`,
    category: 'admin',
    tags: ['instellingen', 'features', 'configuratie']
  },
  {
    id: 'time-management',
    title: 'Tijdregistratie Beheer',
    description: 'Werkuren van chauffeurs bekijken',
    icon: Timer,
    content: `### Tijdregistratie Beheer

**Overzicht:**
- Admin → Tijd
- Bekijk werkuren per chauffeur per dag
- Filter op datum en chauffeur

**Instellingen:**
- Admin → Instellingen → Tijdregistratie
- Betaalde uren: start- en eindtijd
- Automatisch starten/stoppen
- Auto-stop om 18:00 (standaard)
- Lunchpauze duur
- Overwerk-toeslag factor

**Automatische tijdregistratie:**
- Kan per bedrijf worden ingeschakeld
- Start automatisch bij inloggen
- Stopt automatisch op ingesteld tijdstip`,
    category: 'admin',
    tags: ['tijd', 'uren', 'registratie', 'beheer']
  },
  {
    id: 'analytics-admin',
    title: 'Analytics & Rapportages',
    description: 'Prestatie-inzichten en KPI\'s',
    icon: BarChart,
    content: `### Analytics

**Dashboard KPI's:**
- Totaal routes en taken
- Voltooiingspercentage
- Gemiddelde stoptijden
- Efficiëntie scores

**Route Analytics:**
- Prestaties per route
- Vergelijking over tijd
- On-time percentage

**Kosten inzicht:**
- Brandstofkosten (instelbaar per liter)
- Tijdkosten (instelbaar per minuut)
- Besparingsberekening

**Actie-indicatoren:**
🔴 On-time < 70%: Route herstructureren
🟡 Fluctuaties: Onderzoeken
🟢 Hoge efficiëntie: Behouden`,
    category: 'admin',
    tags: ['analytics', 'rapportages', 'kpi', 'prestaties']
  },
  {
    id: 'returns-admin',
    title: 'Retouren Beheer',
    description: 'Retourmeldingen van chauffeurs',
    icon: RefreshCw,
    content: `### Retouren

**Hoe werkt het?**
- Chauffeurs kunnen retouren melden onderweg
- Admin ziet alle retourmeldingen

**Retour informatie:**
- Klant
- Productcode
- Hoeveelheid
- Reden
- Status (pending/opgehaald)

**Inschakelen:**
Admin → Instellingen → "Retouren module" aan`,
    category: 'admin',
    tags: ['retouren', 'returns', 'retour']
  },

  // ===== WORKFLOWS =====
  {
    id: 'workflow-customer',
    title: 'Workflow: Nieuwe Klant',
    description: 'Complete stappenplan',
    icon: Workflow,
    content: `### Nieuwe Klant Toevoegen

**Stap 1:** Admin → Klanten → "Toevoegen"
- Vul naam, adres en klantnummer in
- Vink routes aan

**Automatisch:**
✅ Klant verschijnt in route
✅ Taak wordt aangemaakt
✅ Chauffeur krijgt toegang

**Stap 2:** Volgorde aanpassen
- Routes → Open route → Sleep naar positie

**Stap 3 (optioneel):** Klant uitnodigen
- "Uitnodiging versturen" → E-mail invoeren
- Klant krijgt toegang tot portaal

⏱️ Duurt: 2-3 minuten`,
    category: 'admin',
    tags: ['workflow', 'klant', 'stappenplan']
  },
  {
    id: 'workflow-supplier',
    title: 'Workflow: Leverancier Schema',
    description: 'Automatische ophaal instellen',
    icon: Repeat,
    content: `### Leverancier Schema Instellen

**Stap 1:** Leveranciers → "Toevoegen"
- Naam, adres, nummer invullen

**Stap 2:** Schema instellen
- "Schema toevoegen"
- Selecteer route
- Vink dagen aan (ma-vr)
- Tijd instellen (optioneel)
- "Opslaan"

**Resultaat:**
✅ Morgen 06:00: Taak verschijnt automatisch
✅ Chauffeur ziet de leverancier
✅ Na voltooiing: taak wordt opgeruimd
✅ Volgende dag: opnieuw aangemaakt

**Stap 3:** Volgorde
- Sleep leverancier naar boven in de route
- Eerst ophalen, dan leveren!

⏱️ Setup: 3-5 minuten
🎯 Daarna volledig automatisch!`,
    category: 'admin',
    tags: ['workflow', 'leverancier', 'schema', 'automatisch']
  },

  // ===== TROUBLESHOOTING =====
  {
    id: 'troubleshoot-tasks',
    title: 'Problemen: Taken niet zichtbaar',
    description: 'Troubleshooting gids',
    icon: AlertCircle,
    content: `### Taken niet zichtbaar?

**Checklist leverancierstaken:**
✅ Schema ingesteld voor vandaag?
✅ Is het al na 06:00?
✅ Leverancier actief?
✅ Route actief?
✅ Chauffeur toegewezen aan route?

**Veelvoorkomend:**
❌ "Taak om 14:00 aangemaakt, niet zichtbaar"
→ Leverancierstaken worden om 06:00 aangemaakt
→ Vandaag aangemaakt schema geldt pas morgen

❌ "Chauffeur ziet klant niet"
→ Controleer of chauffeur toegang heeft (driver_customer_access)
→ Controleer of klant aan de route is gekoppeld

**Oplossing:**
Admin → Taken → "Handmatig Toevoegen" voor directe taak`,
    category: 'admin',
    tags: ['troubleshooting', 'problemen', 'taken', 'niet zichtbaar']
  },
  {
    id: 'troubleshoot-tracking',
    title: 'Problemen: Tracking werkt niet',
    description: 'GPS en locatie problemen',
    icon: AlertCircle,
    content: `### Tracking werkt niet?

**Controleer:**
1. Feature instellingen: "Live Tracking" aan?
2. Mapbox token correct ingesteld?
3. Chauffeur heeft GPS-toestemming gegeven?
4. Browser locatie-instellingen staan aan?

**Chauffeur kant:**
- Open app-instellingen op telefoon
- Sta locatietoegang toe voor de browser
- Herlaad de app

**Admin kant:**
- Kaart toont kleurcodes:
  🟢 Recent (< 5 min)
  🟡 Oud (5-15 min)  
  🔴 Inactief (> 15 min)
- Geen marker? Chauffeur heeft nog geen locatie gedeeld`,
    category: 'admin',
    tags: ['troubleshooting', 'tracking', 'gps', 'locatie']
  },

  // ===== SUPER ADMIN =====
  {
    id: 'super-admin-overview',
    title: 'Super Admin Overzicht',
    description: 'Beheer over alle bedrijven',
    icon: Shield,
    content: `### Super Admin

**Mogelijkheden:**
- Alle bedrijven bekijken en beheren
- Bedrijven aanmaken en configureren
- Gebruikers over bedrijven heen beheren
- Bedrijfsregistraties goedkeuren/afwijzen
- Feedback van admins bekijken en beantwoorden
- Volledige audit log toegang

**Bedrijf selecteren:**
- Gebruik de bedrijfsselector bovenaan
- Alle data wordt gefilterd op gekozen bedrijf

**Feedback beheer:**
- Bekijk alle ingediende vragen van admins
- Beantwoord direct via het antwoordveld
- Markeer als voltooid of verwijder`,
    category: 'super_admin',
    tags: ['super admin', 'bedrijven', 'beheer']
  },
  {
    id: 'company-setup',
    title: 'Nieuw Bedrijf Opzetten',
    description: 'Stappen voor een nieuw bedrijf',
    icon: Building,
    content: `### Nieuw Bedrijf

**Via registratie:**
1. Bedrijfsregistraties → Beoordeel aanvraag
2. Goedkeuren → Bedrijf wordt automatisch aangemaakt
3. Admin-account wordt gekoppeld

**Handmatig:**
1. Bedrijven → "Bedrijf toevoegen"
2. Vul bedrijfsnaam en contactgegevens in
3. Maak een admin-gebruiker aan voor het bedrijf

**Na aanmaken:**
- Feature instellingen configureren
- Tijdregistratie-instellingen aanpassen
- Eerste admin kan klanten en routes instellen`,
    category: 'super_admin',
    tags: ['bedrijf', 'aanmaken', 'setup', 'registratie']
  },
];

const categoryIcons: Record<string, { icon: React.ComponentType<{ className?: string }>; label: string }[]> = {
  basic: [
    { icon: LogIn, label: 'Inloggen' },
    { icon: Smartphone, label: 'Installeren' },
    { icon: AlertCircle, label: 'Offline' },
    { icon: MessageSquare, label: 'Feedback' },
  ],
  driver: [
    { icon: LayoutDashboard, label: 'Home' },
    { icon: Route, label: 'Routes' },
    { icon: Clock, label: 'Tijd' },
    { icon: Camera, label: 'Foto\'s' },
    { icon: ListChecks, label: 'Notities' },
  ],
  admin: [
    { icon: Rocket, label: 'Starten' },
    { icon: Users, label: 'Klanten' },
    { icon: Building, label: 'Leveranciers' },
    { icon: Map, label: 'Routes' },
    { icon: Eye, label: 'Tracking' },
    { icon: Settings, label: 'Instellingen' },
  ],
  super_admin: [
    { icon: Shield, label: 'Overzicht' },
    { icon: Building, label: 'Bedrijven' },
  ],
};

const HelpPage = () => {
  const { user } = useSimpleAuth();
  const role = user?.role || 'basic';
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('basic');

  const filteredItems = helpItems.filter(item => {
    const matchesSearch = searchTerm === '' || 
      item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase())) ||
      item.content.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRole = 
      item.category === 'basic' ||
      (role === 'driver' && item.category === 'driver') ||
      (role === 'admin' && ['admin'].includes(item.category)) ||
      (role === 'super_admin' && ['admin', 'super_admin'].includes(item.category));
    
    return matchesSearch && matchesRole;
  });

  const getAvailableTabs = () => {
    const tabs = [{ value: 'basic', label: 'Basis' }];
    if (role === 'driver') tabs.push({ value: 'driver', label: 'Chauffeur' });
    if (role === 'admin' || role === 'super_admin') tabs.push({ value: 'admin', label: 'Admin' });
    if (role === 'super_admin') tabs.push({ value: 'super_admin', label: 'Super Admin' });
    return tabs;
  };

  const highlightText = (text: string) => {
    if (!searchTerm) return text;
    const parts = text.split(new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
    return parts.map((part, i) => 
      part.toLowerCase() === searchTerm.toLowerCase() 
        ? <mark key={i} className="bg-warning/30 text-foreground rounded px-0.5">{part}</mark>
        : part
    );
  };

  const renderContent = (content: string) => {
    return content.split('\n').map((line, i) => {
      if (line.startsWith('###')) {
        return <h3 key={i} className="text-base font-semibold mt-3 mb-1.5 text-foreground">{highlightText(line.replace('###', '').trim())}</h3>;
      }
      if (line.startsWith('**') && line.endsWith('**')) {
        return <p key={i} className="font-semibold mt-2 text-sm text-foreground">{highlightText(line.replace(/\*\*/g, ''))}</p>;
      }
      if (line.startsWith('- ')) {
        return <li key={i} className="ml-4 text-sm text-muted-foreground">{highlightText(line.substring(2))}</li>;
      }
      if (line.match(/^\d+\./)) {
        return <li key={i} className="ml-4 text-sm text-muted-foreground list-decimal">{highlightText(line.replace(/^\d+\.\s*/, ''))}</li>;
      }
      if (line.match(/^[✅❌⚠️ℹ️🔒📊⏱️📈🔴🟡🟢🕕🕛🎯➡️♻️🗑️👤🤖📦📥]/)) {
        return <p key={i} className="text-sm text-foreground my-0.5">{highlightText(line)}</p>;
      }
      if (line.trim() === '') {
        return <div key={i} className="h-1.5" />;
      }
      return <p key={i} className="text-sm text-muted-foreground leading-relaxed">{highlightText(line)}</p>;
    });
  };

  const tabItems = filteredItems.filter(item => item.category === activeTab);

  // Quick start items for admin
  const quickStartIds = ['admin-first-steps', 'workflow-customer', 'workflow-supplier'];
  const isAdmin = activeTab === 'admin';
  const quickStartItems = isAdmin ? tabItems.filter(i => quickStartIds.includes(i.id)) : [];
  const regularItems = isAdmin ? tabItems.filter(i => !quickStartIds.includes(i.id)) : tabItems;
  const icons = categoryIcons[activeTab] || [];

  return (
    <div className="min-h-screen bg-background pb-20">
      <MobileHeader title="Help & Ondersteuning" />
      
      <div className="p-4 space-y-4 md:pt-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            type="search"
            placeholder="Zoek in help artikelen..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Zoek help artikelen"
          />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full" style={{ gridTemplateColumns: `repeat(${getAvailableTabs().length}, 1fr)` }}>
            {getAvailableTabs().map(tab => (
              <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>
            ))}
          </TabsList>

          {getAvailableTabs().map(tab => (
            <TabsContent key={tab.value} value={tab.value} className="space-y-4 mt-4">
              {/* Category icon grid */}
              {!searchTerm && icons.length > 0 && tab.value === activeTab && (
                <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                  {(categoryIcons[tab.value] || []).map((cat, idx) => (
                    <button
                      key={idx}
                      className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-border bg-card hover:shadow-sm transition-all active:scale-95 touch-manipulation"
                      onClick={() => {
                        const el = document.getElementById(`help-section-${tab.value}-${idx}`);
                        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                    >
                      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                        <cat.icon className="h-4 w-4 text-primary" />
                      </div>
                      <span className="text-[11px] font-medium text-foreground">{cat.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Quick Start for admin */}
              {isAdmin && tab.value === 'admin' && quickStartItems.length > 0 && !searchTerm && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Rocket className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-semibold text-foreground">Snel aan de slag</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {quickStartItems.map(item => (
                      <Card key={item.id} className="border-primary/20 bg-primary/5 cursor-pointer hover:shadow-sm transition-all"
                        onClick={() => {
                          const el = document.getElementById(`accordion-${item.id}`);
                          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          el?.click();
                        }}
                      >
                        <CardContent className="p-3 flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <item.icon className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{item.title}</p>
                            <p className="text-[11px] text-muted-foreground truncate">{item.description}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Accordion articles */}
              {(searchTerm ? filteredItems.filter(i => i.category === tab.value) : regularItems).length > 0 ? (
                <Accordion type="multiple" className="space-y-1.5">
                  {(searchTerm ? filteredItems.filter(i => i.category === tab.value) : (tab.value === 'admin' ? regularItems : tabItems)).map((item, idx) => (
                    <AccordionItem key={item.id} value={item.id} className="border rounded-lg px-1 data-[state=open]:bg-accent/30" id={`help-section-${tab.value}-${idx}`}>
                      <AccordionTrigger className="py-3 px-3 hover:no-underline" id={`accordion-${item.id}`}>
                        <div className="flex items-center gap-3 text-left">
                          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <item.icon className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">{highlightText(item.title)}</p>
                            <p className="text-[11px] text-muted-foreground">{highlightText(item.description)}</p>
                          </div>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="px-3 pb-3">
                        <div className="pl-11 space-y-0.5">
                          {renderContent(item.content)}
                          <div className="flex flex-wrap gap-1.5 mt-3 pt-2 border-t border-border">
                            {item.tags.map(tag => (
                              <Badge key={tag} variant="secondary" className="text-[10px] px-1.5 py-0">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              ) : (
                <Card>
                  <CardContent className="py-8 text-center">
                    <HelpCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      Geen help artikelen gevonden voor "{searchTerm}"
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          ))}
        </Tabs>

        <Card>
          <CardContent className="py-5 text-center">
            <MessageCircle className="h-7 w-7 mx-auto text-primary mb-2" />
            <p className="text-sm font-medium text-foreground mb-0.5">Meer hulp nodig?</p>
            <p className="text-xs text-muted-foreground">
              Ga naar Admin → Feedback om contact op te nemen met AllParts Route.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default HelpPage;
