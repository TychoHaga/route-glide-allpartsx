
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Eye, EyeOff, Building2, Route, Clock, MapPin, Shield, ArrowLeft, CheckCircle, Truck, Users, Package } from 'lucide-react';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().trim().email('Ongeldig email adres').max(255, 'Email te lang'),
  password: z.string().min(6, 'Wachtwoord moet minimaal 6 karakters zijn').max(100, 'Wachtwoord te lang'),
});

const companyRegistrationSchema = z.object({
  companyName: z.string().trim().min(1, 'Bedrijfsnaam is verplicht').max(200, 'Bedrijfsnaam te lang'),
  contactName: z.string().trim().min(1, 'Contactpersoon is verplicht').max(200, 'Naam te lang'),
  contactEmail: z.string().trim().email('Ongeldig email adres').max(255, 'Email te lang'),
  contactPhone: z.string().trim().max(50, 'Telefoonnummer te lang').optional(),
  companyAddress: z.string().trim().max(500, 'Adres te lang').optional(),
  numberOfDrivers: z.string().optional(),
  additionalInfo: z.string().trim().max(1000, 'Aanvullende informatie te lang').optional(),
});

const businessFeatures = [
  { icon: Route, title: 'Slimme Routes', desc: 'Automatische route-optimalisatie' },
  { icon: Clock, title: 'Tijdregistratie', desc: 'Automatische uren bijhouden' },
  { icon: MapPin, title: 'Live Tracking', desc: 'Real-time chauffeur locatie' },
  { icon: Shield, title: 'Veilig & Betrouwbaar', desc: 'Enterprise-grade beveiliging' },
];

const customerFeatures = [
  { icon: Package, title: 'Track & Trace', desc: 'Volg je levering live' },
  { icon: Clock, title: 'Levertijd', desc: 'Zie wanneer je pakket komt' },
  { icon: MapPin, title: 'Locatie', desc: 'Chauffeur positie in real-time' },
  { icon: CheckCircle, title: 'Status Updates', desc: 'Direct op de hoogte' },
];

const LoginForm = () => {
  const { signIn, resetPassword, loading: authLoading } = useSimpleAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isResetPassword, setIsResetPassword] = useState(false);
  const [showCompanyRegistration, setShowCompanyRegistration] = useState(false);
  const [loginMode, setLoginMode] = useState<'business' | 'customer'>('business');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [companyForm, setCompanyForm] = useState({
    companyName: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    companyAddress: '',
    numberOfDrivers: '',
    additionalInfo: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || authLoading) return;
    setIsSubmitting(true);
    
    try {
      if (isResetPassword) {
        const validated = loginSchema.shape.email.parse(email);
        await resetPassword(validated);
        setIsResetPassword(false);
      } else {
        const validated = loginSchema.parse({ email, password });
        await signIn(validated.email, validated.password);

        // After successful sign-in, verify the user has the correct role for the selected login mode
        const { data: { user: authUser } } = await supabase.auth.getUser();
        if (authUser) {
          const { data: roles } = await supabase
            .from('user_roles')
            .select('role')
            .eq('user_id', authUser.id);

          const userRoles = roles?.map(r => r.role) || [];

          const isCustomer = userRoles.includes('customer');
          const isBusiness = userRoles.some(r => ['admin', 'driver', 'super_admin', 'balie'].includes(r));

          if (loginMode === 'customer' && !isCustomer) {
            toast({
              title: "Verkeerd account type",
              description: "Dit account is geen klant-account. Gebruik de 'Bedrijf / Chauffeur' login.",
              variant: "destructive",
            });
            await supabase.auth.signOut();
            return;
          }

          if (loginMode === 'business' && !isBusiness) {
            toast({
              title: "Verkeerd account type",
              description: "Dit is een klant-account. Gebruik de 'Klant' login.",
              variant: "destructive",
            });
            await supabase.auth.signOut();
            return;
          }
        }
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({ title: "Validatiefout", description: error.errors[0].message, variant: "destructive" });
      }
    }
    setIsSubmitting(false);
  };

  const handleCompanyRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    try {
      const validated = companyRegistrationSchema.parse(companyForm);
      const { error } = await supabase
        .from('company_registrations')
        .insert({
          company_name: validated.companyName,
          contact_name: validated.contactName,
          contact_email: validated.contactEmail,
          contact_phone: validated.contactPhone || null,
          company_address: validated.companyAddress || null,
          number_of_drivers: validated.numberOfDrivers ? parseInt(validated.numberOfDrivers) : null,
          additional_info: validated.additionalInfo || null,
        });

      if (error) throw error;

      toast({ title: "Aanmelding verzonden!", description: "Je aanmelding wordt binnenkort beoordeeld." });
      setCompanyForm({ companyName: '', contactName: '', contactEmail: '', contactPhone: '', companyAddress: '', numberOfDrivers: '', additionalInfo: '' });
      setShowCompanyRegistration(false);
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({ title: "Validatiefout", description: error.errors[0].message, variant: "destructive" });
      } else {
        toast({ title: "Fout bij aanmelden", description: "Er is een fout opgetreden.", variant: "destructive" });
      }
    }
    setIsSubmitting(false);
  };

  const goBack = () => {
    setIsResetPassword(false);
    setShowCompanyRegistration(false);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col lg:flex-row bg-background">
      {/* Left panel — Branding (hidden on mobile, visible on desktop) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden" style={{ background: 'var(--gradient-primary)' }}>
        {/* Decorative circles */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-white/5 animate-float" />
        <div className="absolute bottom-12 right-12 w-64 h-64 rounded-full bg-white/5 animate-float" style={{ animationDelay: '1.5s' }} />
        <div className="absolute top-1/3 right-1/4 w-32 h-32 rounded-full bg-white/10 animate-float" style={{ animationDelay: '0.8s' }} />
        
        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <img 
                src="/assets/allparts-a-logo-v2.png"
              alt="AllParts Logo" 
              className="h-12 w-auto object-contain drop-shadow-lg"
            />
            <span className="text-white/90 text-xl font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              AllParts Route
            </span>
          </div>

          {/* Hero text */}
          <div className="space-y-6 max-w-md">
            <h1 className="text-4xl xl:text-5xl font-extrabold text-white leading-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              {loginMode === 'customer' ? (
                <>Volg je<br /><span className="text-white/80">levering.</span></>
              ) : (
                <>Bezorging.<br /><span className="text-white/80">Geoptimaliseerd.</span></>
              )}
            </h1>
            <p className="text-lg text-white/70 leading-relaxed">
              {loginMode === 'customer' 
                ? 'Bekijk in real-time waar je chauffeur is en wanneer je levering aankomt.'
                : 'De slimste route management voor distributeurs. Bespaar tijd, brandstof en moeite.'}
            </p>
            
            {/* Feature pills */}
            <div className="grid grid-cols-2 gap-3 pt-4">
              {(loginMode === 'customer' ? customerFeatures : businessFeatures).map((f, i) => (
                <div 
                  key={i}
                  className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10"
                >
                  <f.icon className="h-5 w-5 text-white/80 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-white">{f.title}</p>
                    <p className="text-xs text-white/60">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Product features */}
          <div className="flex items-center gap-8">
            <div>
              <Route className="h-6 w-6 text-white/80 mb-1" />
              <p className="text-sm font-semibold text-white">Route Optimalisatie</p>
              <p className="text-xs text-white/60">Slimste route berekening</p>
            </div>
            <div className="w-px h-12 bg-white/20" />
            <div>
              <MapPin className="h-6 w-6 text-white/80 mb-1" />
              <p className="text-sm font-semibold text-white">Live Tracking</p>
              <p className="text-xs text-white/60">Real-time chauffeur positie</p>
            </div>
            <div className="w-px h-12 bg-white/20" />
            <div>
              <Shield className="h-6 w-6 text-white/80 mb-1" />
              <p className="text-sm font-semibold text-white">Offline Ready</p>
              <p className="text-xs text-white/60">Werkt zonder internet</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel — Form */}
      <div className="flex-1 flex items-center justify-center px-5 py-8 sm:p-8 bg-background overflow-y-auto">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile logo & branding */}
          <div className="lg:hidden text-center space-y-2">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-1" style={{ background: 'var(--gradient-primary)' }}>
              <img 
                src="/assets/allparts-a-logo-v2.png" 
                alt="AllParts Route Logo" 
                className="h-10 w-auto object-contain animate-scale-in"
              />
            </div>
            <p className="text-xs text-muted-foreground font-medium">Bezorging Geoptimaliseerd</p>
          </div>

          {/* Back button */}
          {(isResetPassword || showCompanyRegistration) && (
            <button
              onClick={goBack}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors touch-manipulation"
            >
              <ArrowLeft className="h-4 w-4" />
              Terug naar login
            </button>
          )}

          {/* Header */}
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              {showCompanyRegistration ? 'Bedrijf Aanmelden' : 
               isResetPassword ? 'Wachtwoord Resetten' : 'Welkom terug'}
            </h2>
            <p className="text-muted-foreground">
              {showCompanyRegistration ? 'Meld je bedrijf aan voor AllParts Route' :
               isResetPassword ? 'Voer je email in om je wachtwoord te resetten' :
               loginMode === 'customer' ? 'Log in om je leveringsstatus te bekijken' :
               'Log in op je AllParts Route account'}
            </p>
          </div>

          {/* Login mode toggle */}
          {!isResetPassword && !showCompanyRegistration && (
            <div className="flex rounded-lg border border-border bg-muted p-1 gap-1">
              <button
                type="button"
                onClick={() => setLoginMode('business')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-sm font-medium transition-all touch-manipulation ${
                  loginMode === 'business'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Truck className="h-4 w-4" />
                Bedrijf / Chauffeur
              </button>
              <button
                type="button"
                onClick={() => setLoginMode('customer')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-sm font-medium transition-all touch-manipulation ${
                  loginMode === 'customer'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Package className="h-4 w-4" />
                Klant
              </button>
            </div>
          )}

          {/* Forms */}
          {!showCompanyRegistration ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              {loginMode === 'customer' && !isResetPassword && (
                <div className="rounded-lg bg-muted/50 border border-border px-4 py-3">
                  <p className="text-sm text-muted-foreground">
                    Log in met het account dat je hebt aangemaakt via de uitnodigingslink.
                  </p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="naam@bedrijf.nl"
                  className="h-12 text-base"
                />
              </div>
              
              {!isResetPassword && (
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-medium">Wachtwoord</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="h-12 text-base pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground touch-manipulation"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
              )}

              {!isResetPassword && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsResetPassword(true)}
                    className="text-sm text-primary hover:text-primary/80 transition-colors touch-manipulation"
                  >
                    Wachtwoord vergeten?
                  </button>
                </div>
              )}
              
              <Button 
                type="submit" 
                className="w-full h-12 text-base font-semibold touch-manipulation"
                style={{ background: 'var(--gradient-primary)' }}
                disabled={isSubmitting || authLoading}
              >
                {(isSubmitting || authLoading) ? 'Bezig...' : 
                  isResetPassword ? 'Reset Link Verzenden' : 'Inloggen'
                }
              </Button>
            </form>
          ) : (
            <form onSubmit={handleCompanyRegistration} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2 sm:col-span-2">
                  <Label className="text-sm font-medium">Bedrijfsnaam *</Label>
                  <Input value={companyForm.companyName} onChange={(e) => setCompanyForm({...companyForm, companyName: e.target.value})} required placeholder="Bedrijfsnaam B.V." className="h-12" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Contactpersoon *</Label>
                  <Input value={companyForm.contactName} onChange={(e) => setCompanyForm({...companyForm, contactName: e.target.value})} required placeholder="Volledige naam" className="h-12" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Email *</Label>
                  <Input type="email" value={companyForm.contactEmail} onChange={(e) => setCompanyForm({...companyForm, contactEmail: e.target.value})} required placeholder="email@bedrijf.nl" className="h-12" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Telefoon</Label>
                  <Input type="tel" value={companyForm.contactPhone} onChange={(e) => setCompanyForm({...companyForm, contactPhone: e.target.value})} placeholder="06-12345678" className="h-12" />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Aantal chauffeurs</Label>
                  <Input type="number" value={companyForm.numberOfDrivers} onChange={(e) => setCompanyForm({...companyForm, numberOfDrivers: e.target.value})} placeholder="5" min="1" className="h-12" />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label className="text-sm font-medium">Bedrijfsadres</Label>
                  <Input value={companyForm.companyAddress} onChange={(e) => setCompanyForm({...companyForm, companyAddress: e.target.value})} placeholder="Straat 1, 1234 AB Plaats" className="h-12" />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label className="text-sm font-medium">Aanvullende informatie</Label>
                  <Textarea value={companyForm.additionalInfo} onChange={(e) => setCompanyForm({...companyForm, additionalInfo: e.target.value})} placeholder="Vertel ons meer over je behoeften..." rows={3} />
                </div>
              </div>
              
              <Button 
                type="submit" 
                className="w-full h-12 text-base font-semibold touch-manipulation"
                style={{ background: 'var(--gradient-primary)' }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Bezig...' : 'Aanmelding Verzenden'}
              </Button>
            </form>
          )}

          {/* Footer links */}
          {!isResetPassword && !showCompanyRegistration && loginMode === 'business' && (
            <div className="pt-4 border-t border-border">
              <button
                onClick={() => setShowCompanyRegistration(true)}
                className="flex items-center justify-center gap-2 w-full py-3 text-sm text-muted-foreground hover:text-foreground transition-colors touch-manipulation rounded-lg hover:bg-muted"
              >
                <Building2 className="w-4 h-4" />
                Nieuw bedrijf? Meld je aan
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default LoginForm;
