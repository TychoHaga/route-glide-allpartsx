import React, { useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Truck, 
  MapPin, 
  Clock, 
  Users, 
  Settings, 
  ChevronRight, 
  ChevronLeft,
  Sparkles,
  CheckCircle2,
  Route,
  Bell
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { cn } from '@/lib/utils';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  features: string[];
  color: string;
}

const driverSteps: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welkom bij AllParts Route',
    description: 'Jouw slimme assistent voor efficiënte bezorgroutes. Laten we je snel op weg helpen.',
    icon: <Sparkles className="h-12 w-12" />,
    features: [
      'Automatische route optimalisatie',
      'Real-time locatie tracking',
      'Eenvoudig taken afvinken'
    ],
    color: 'from-primary to-primary/70'
  },
  {
    id: 'routes',
    title: 'Jouw Routes',
    description: 'Bekijk je toegewezen routes en klanten. De volgorde is geoptimaliseerd voor de kortste rijtijd.',
    icon: <Route className="h-12 w-12" />,
    features: [
      'Swipe om taken af te vinken',
      'Bekijk klantgeschiedenis',
      'Voeg notities en foto\'s toe'
    ],
    color: 'from-blue-500 to-blue-400'
  },
  {
    id: 'time',
    title: 'Urenregistratie',
    description: 'Houd automatisch je werktijd bij. Start en stop met één klik of laat het systeem het voor je doen.',
    icon: <Clock className="h-12 w-12" />,
    features: [
      'Automatische start bij inloggen',
      'Pauzes registreren',
      'Overzicht van gewerkte uren'
    ],
    color: 'from-green-500 to-green-400'
  },
  {
    id: 'ready',
    title: 'Klaar om te starten!',
    description: 'Je bent helemaal klaar. Veel succes met je routes vandaag!',
    icon: <CheckCircle2 className="h-12 w-12" />,
    features: [
      'Hulp nodig? Bekijk de help pagina',
      'Vragen? Neem contact op met je admin',
      'Ga nu naar je routes'
    ],
    color: 'from-emerald-500 to-emerald-400'
  }
];

const adminSteps: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Welkom bij AllParts Route',
    description: 'Het complete platform voor route- en bezorgmanagement. Laten we je wegwijs maken.',
    icon: <Sparkles className="h-12 w-12" />,
    features: [
      'Beheer routes en chauffeurs',
      'Real-time tracking en analytics',
      'Klantenbeheer en communicatie'
    ],
    color: 'from-primary to-primary/70'
  },
  {
    id: 'routes',
    title: 'Route Management',
    description: 'Maak en beheer routes, wijs chauffeurs toe en optimaliseer met AI.',
    icon: <MapPin className="h-12 w-12" />,
    features: [
      'Drag & drop route planning',
      'AI-gestuurde optimalisatie',
      'Automatische klanttoewijzing'
    ],
    color: 'from-blue-500 to-blue-400'
  },
  {
    id: 'drivers',
    title: 'Chauffeursbeheer',
    description: 'Volg je chauffeurs live, bekijk prestaties en beheer toegangsrechten.',
    icon: <Users className="h-12 w-12" />,
    features: [
      'Live locatie tracking',
      'Prestatie analytics',
      'Urenregistratie beheer'
    ],
    color: 'from-orange-500 to-orange-400'
  },
  {
    id: 'customers',
    title: 'Klantenbeheer',
    description: 'Beheer je klanten, stuur uitnodigingen en geef ze toegang tot hun leveringsstatus.',
    icon: <Truck className="h-12 w-12" />,
    features: [
      'Klant portaal uitnodigingen',
      'Leveringsstatus tracking',
      'Communicatie historie'
    ],
    color: 'from-purple-500 to-purple-400'
  },
  {
    id: 'settings',
    title: 'Instellingen & Meer',
    description: 'Pas je bedrijfsinstellingen aan, configureer functies en bekijk analytics.',
    icon: <Settings className="h-12 w-12" />,
    features: [
      'Bedrijfsinstellingen',
      'Feature configuratie',
      'Geavanceerde analytics'
    ],
    color: 'from-slate-500 to-slate-400'
  },
  {
    id: 'ready',
    title: 'Klaar om te beginnen!',
    description: 'Je hebt alle tools om je bezorgoperatie te optimaliseren. Veel succes!',
    icon: <CheckCircle2 className="h-12 w-12" />,
    features: [
      'Start met route planning',
      'Nodig chauffeurs uit',
      'Bekijk de analytics'
    ],
    color: 'from-emerald-500 to-emerald-400'
  }
];

interface OnboardingModalProps {
  open: boolean;
  onComplete: () => void;
  userRole: 'driver' | 'admin';
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onComplete,
  userRole
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const { user } = useSimpleAuth();
  
  const steps = userRole === 'admin' ? adminSteps : driverSteps;
  const progress = ((currentStep + 1) / steps.length) * 100;
  const step = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      handleComplete();
    } else {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    setCurrentStep(prev => Math.max(0, prev - 1));
  };

  const handleComplete = async () => {
    if (user) {
      try {
        await supabase
          .from('profiles')
          .update({ 
            onboarding_completed: true,
            onboarding_completed_at: new Date().toISOString()
          })
          .eq('id', user.id);
      } catch (error) {
        console.error('Failed to update onboarding status:', error);
      }
    }
    onComplete();
  };

  const handleSkip = async () => {
    await handleComplete();
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent 
        className="sm:max-w-lg p-0 overflow-hidden border-0 bg-background"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {/* Progress bar */}
        <div className="px-6 pt-6">
          <div className="flex items-center justify-between mb-2">
            <Badge variant="secondary" className="text-xs">
              Stap {currentStep + 1} van {steps.length}
            </Badge>
            <button 
              onClick={handleSkip}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Overslaan
            </button>
          </div>
          <Progress value={progress} className="h-1" />
        </div>

        {/* Content */}
        <div className="p-6 pt-4">
          {/* Icon with gradient background */}
          <div className={cn(
            "w-20 h-20 rounded-2xl mx-auto mb-6 flex items-center justify-center text-white bg-gradient-to-br shadow-lg",
            step.color
          )}>
            {step.icon}
          </div>

          {/* Title and description */}
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold mb-2">{step.title}</h2>
            <p className="text-muted-foreground">{step.description}</p>
          </div>

          {/* Features list */}
          <div className="space-y-3 mb-8">
            {step.features.map((feature, index) => (
              <div 
                key={index} 
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 animate-fade-in"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center text-white bg-gradient-to-br",
                  step.color
                )}>
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <span className="text-sm">{feature}</span>
              </div>
            ))}
          </div>

          {/* Step indicators */}
          <div className="flex justify-center gap-2 mb-6">
            {steps.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentStep(index)}
                className={cn(
                  "w-2 h-2 rounded-full transition-all duration-300",
                  index === currentStep 
                    ? "w-6 bg-primary" 
                    : index < currentStep 
                      ? "bg-primary/50" 
                      : "bg-muted-foreground/30"
                )}
              />
            ))}
          </div>

          {/* Navigation buttons */}
          <div className="flex gap-3">
            {currentStep > 0 && (
              <Button
                variant="outline"
                onClick={handlePrevious}
                className="flex-1"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Vorige
              </Button>
            )}
            <Button
              onClick={handleNext}
              className={cn(
                "flex-1 bg-gradient-to-r text-white border-0",
                step.color
              )}
            >
              {isLastStep ? (
                <>
                  Aan de slag!
                  <Sparkles className="h-4 w-4 ml-1" />
                </>
              ) : (
                <>
                  Volgende
                  <ChevronRight className="h-4 w-4 ml-1" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
