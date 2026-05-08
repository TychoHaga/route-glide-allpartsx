import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useFeatureSettings } from '@/hooks/useFeatureSettings';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { CheckCircle2, Info } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SetupStep {
  id: string;
  title: string;
  description: string;
  features: {
    key: string;
    label: string;
    description: string;
    recommended: boolean;
  }[];
}

const SETUP_STEPS: SetupStep[] = [
  {
    id: 'tracking',
    title: 'Locatie Tracking',
    description: 'Volg waar je chauffeurs zijn en optimaliseer routes',
    features: [
      {
        key: 'live_location_enabled',
        label: 'Live Locatie Tracking',
        description: 'Volg chauffeurs in real-time op de kaart',
        recommended: true
      },
      {
        key: 'customer_tracking_enabled',
        label: 'Klant Tracking',
        description: 'Laat klanten hun bestelling volgen',
        recommended: true
      }
    ]
  },
  {
    id: 'delivery',
    title: 'Bezorg Instellingen',
    description: 'Configureer hoe bezorgingen worden afgehandeld',
    features: [
      {
        key: 'photo_required_on_delivery',
        label: 'Verplichte Foto bij Levering',
        description: 'Chauffeurs moeten een foto maken bij elke levering',
        recommended: false
      },
      {
        key: 'returns_enabled',
        label: 'Retouren Systeem',
        description: 'Chauffeurs kunnen retouren registreren',
        recommended: true
      }
    ]
  },
  {
    id: 'time',
    title: 'Tijd Registratie',
    description: 'Beheer hoe werktijd wordt bijgehouden',
    features: [
      {
        key: 'auto_time_tracking_enabled',
        label: 'Automatische Tijd Tracking',
        description: 'Start/stop werktijd automatisch',
        recommended: false
      }
    ]
  }
];

export const CompanySetupWizard = ({ onComplete }: { onComplete: () => void }) => {
  const { user } = useSimpleAuth();
  const { settings, updateSettings } = useFeatureSettings();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(0);
  const [localSettings, setLocalSettings] = useState<Record<string, boolean>>({
    live_location_enabled: true,
    customer_tracking_enabled: true,
    photo_required_on_delivery: false,
    returns_enabled: true,
    auto_time_tracking_enabled: false,
  });

  const currentStepData = SETUP_STEPS[currentStep];
  const isLastStep = currentStep === SETUP_STEPS.length - 1;

  const handleFeatureToggle = (key: string, value: boolean) => {
    setLocalSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleApplyRecommended = () => {
    const recommended: Record<string, boolean> = {};
    SETUP_STEPS.forEach(step => {
      step.features.forEach(feature => {
        recommended[feature.key] = feature.recommended;
      });
    });
    setLocalSettings(recommended);
    toast({
      title: "Aanbevolen instellingen toegepast",
      description: "De beste instellingen voor de meeste bedrijven zijn geselecteerd.",
    });
  };

  const handleNext = () => {
    if (isLastStep) {
      handleComplete();
    } else {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleComplete = async () => {
    try {
      await updateSettings(localSettings as any);
      toast({
        title: "Setup voltooid!",
        description: "Je instellingen zijn opgeslagen. Je kunt deze altijd aanpassen in Admin → Functie Instellingen.",
      });
      onComplete();
    } catch (error) {
      console.error('Error saving settings:', error);
      toast({
        title: "Fout bij opslaan",
        description: "Kon de instellingen niet opslaan. Probeer het opnieuw.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 pt-16">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                {SETUP_STEPS.map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-2 flex-1 rounded-full transition-colors ${
                      idx <= currentStep ? 'bg-primary' : 'bg-muted'
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm text-muted-foreground ml-4">
                {currentStep + 1} / {SETUP_STEPS.length}
              </span>
            </div>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-primary" />
              {currentStepData.title}
            </CardTitle>
            <CardDescription>{currentStepData.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {currentStep === 0 && (
              <div className="bg-muted p-4 rounded-lg flex items-start gap-3 mb-4">
                <Info className="h-5 w-5 text-primary mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Welkom bij AllPartsRoute!</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Laten we de app instellen voor jouw bedrijf. Je kunt deze instellingen later altijd aanpassen.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={handleApplyRecommended}
                  >
                    Gebruik aanbevolen instellingen
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {currentStepData.features.map(feature => (
                <div
                  key={feature.key}
                  className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={feature.key} className="font-medium">
                        {feature.label}
                      </Label>
                      {feature.recommended && (
                        <Badge variant="secondary" className="text-xs">
                          Aanbevolen
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {feature.description}
                    </p>
                  </div>
                  <Switch
                    id={feature.key}
                    checked={localSettings[feature.key]}
                    onCheckedChange={(checked) => handleFeatureToggle(feature.key, checked)}
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-between pt-4 border-t">
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={currentStep === 0}
              >
                Vorige
              </Button>
              <Button onClick={handleNext}>
                {isLastStep ? 'Voltooien' : 'Volgende'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
