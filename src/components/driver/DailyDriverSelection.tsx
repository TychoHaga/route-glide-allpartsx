import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useSharedDrivers } from '@/hooks/useSharedDrivers';
import { User, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { nl } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import { logger } from '@/utils/logger';

interface DailyDriverSelectionProps {
  onDriverSelected: () => void;
}

const DailyDriverSelection: React.FC<DailyDriverSelectionProps> = ({ onDriverSelected }) => {
  const { loading, selectDriver, getDriverOptions } = useSharedDrivers();
  const [selectedName, setSelectedName] = useState<string>('');
  const [isConfirming, setIsConfirming] = useState(false);

  const driverOptions = getDriverOptions();

  const handleConfirmDriver = async () => {
    if (!selectedName) return;

    setIsConfirming(true);
    try {
      selectDriver(selectedName);
      logger.log('Driver selected:', selectedName);
      onDriverSelected();
    } catch (error) {
      console.error('Error setting driver:', error);
    } finally {
      setIsConfirming(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background pt-4 px-4 flex items-center justify-center">
        <div className="text-muted-foreground">Laden...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pt-4 px-4">
      <Card className="w-full max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-2">
            <User className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="flex items-center justify-center space-x-2">
            <Calendar className="h-5 w-5" />
            <span>Selecteer je profiel</span>
          </CardTitle>
          <CardDescription>
            Kies je naam om de werkdag te starten
            <div className="mt-2 text-sm font-medium text-foreground">
              {format(new Date(), 'EEEE, d MMMM yyyy', { locale: nl })}
            </div>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Kies je naam:</label>
            <Select value={selectedName} onValueChange={setSelectedName}>
              <SelectTrigger>
                <SelectValue placeholder="Selecteer chauffeur..." />
              </SelectTrigger>
              <SelectContent>
                {driverOptions.map(option => (
                  <SelectItem key={option.id} value={option.name}>
                    <div className="flex items-center gap-2">
                      {option.name}
                      {option.isAccountDefault && (
                        <Badge variant="secondary" className="text-xs">Account</Badge>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {selectedName && (
            <div className="bg-primary/10 p-3 rounded-md border border-primary/20">
              <p className="text-sm text-primary">
                Je bent ingelogd als: <strong>{selectedName}</strong>
              </p>
            </div>
          )}
          
          <Button 
            onClick={handleConfirmDriver}
            disabled={!selectedName || isConfirming}
            className="w-full"
          >
            {isConfirming ? 'Bezig met instellen...' : 'Start Werkdag'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default DailyDriverSelection;
