
import React from 'react';
import { Button } from '@/components/ui/button';
import { Phone } from 'lucide-react';
import { useSimpleAuth } from '@/contexts/SimpleAuthContext';
import { useSupabaseData } from '@/contexts/SupabaseDataContext';
import { useToast } from '@/hooks/use-toast';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';
import { logger } from '@/utils/logger';

interface CompanyCallButtonProps {
  className?: string;
  size?: 'sm' | 'default' | 'lg';
  variant?: 'default' | 'outline' | 'ghost';
}

const CompanyCallButton: React.FC<CompanyCallButtonProps> = ({ 
  className = '', 
  size = 'default',
  variant = 'outline'
}) => {
  const { user } = useSimpleAuth();
  const { companies } = useSupabaseData();
  const { toast } = useToast();
  const { triggerHapticFeedback } = useMobileFeatures();

  logger.log('CompanyCallButton - user:', user);
  logger.log('CompanyCallButton - companies:', companies);

  const company = companies.find(c => c.id === user?.company_id);
  logger.log('CompanyCallButton - found company:', company);
  
  // Gebruik eerst het telefoonnummer van de chauffeur, anders het bedrijfsnummer
  const phoneNumber = user?.phone_number || company?.phone_number || company?.contact_phone;
  logger.log('CompanyCallButton - phoneNumber:', phoneNumber);

  const handleCall = async () => {
    // Trigger haptic feedback for mobile users
    await triggerHapticFeedback();
    
    logger.log('handleCall called with phoneNumber:', phoneNumber);
    
    if (!phoneNumber) {
      toast({
        title: "Geen telefoonnummer",
        description: "Er is geen telefoonnummer ingesteld voor dit bedrijf. Neem contact op met de admin.",
        variant: "destructive",
      });
      return;
    }

    // Remove any spaces, dashes, parentheses and keep only digits and + sign
    const cleanNumber = phoneNumber.replace(/[\s\-\(\)\.]/g, '').replace(/[^\d+]/g, '');
    logger.log('Clean number:', cleanNumber);
    
    try {
      // On mobile devices, this will open the phone dialer
      // On desktop, it may open the default calling app
      if (typeof window !== 'undefined') {
        window.location.href = `tel:${cleanNumber}`;
      }
      
      toast({
        title: "Bellen...",
        description: `Bellen naar ${company?.name || 'bedrijf'}`,
      });
    } catch (error) {
      console.error('Error making call:', error);
      toast({
        title: "Bellen mislukt",
        description: "Er is een probleem opgetreden bij het bellen. Probeer het opnieuw.",
        variant: "destructive",
      });
    }
  };

  if (!user?.company_id) {
    return null;
  }

  return (
    <Button
      onClick={handleCall}
      variant={variant}
      size={size}
      className={`touch-manipulation active:scale-95 ${className}`}
      disabled={!phoneNumber}
      title={phoneNumber ? `Bel ${company?.name || 'bedrijf'}: ${phoneNumber}` : 'Geen telefoonnummer beschikbaar'}
    >
      <Phone className="w-3 h-3 mr-1" />
      <span className="text-xs">Bel</span>
    </Button>
  );
};

export default CompanyCallButton;
