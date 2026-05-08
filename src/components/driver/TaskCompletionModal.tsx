import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Ban, X } from 'lucide-react';
import CompanyCallButton from '../CompanyCallButton';
import SignatureCanvas from './SignatureCanvas';
import ModalShell from './completion/ModalShell';
import ModalHeader from './completion/ModalHeader';
import ModalFooter from './completion/ModalFooter';
import PhotoSection from './completion/PhotoSection';
import BarcodeScanSection from './completion/BarcodeScanSection';
import FailureFlow from './completion/FailureFlow';

interface TaskCompletionModalProps {
  customerName: string;
  onComplete: (photos?: File[], notes?: string, signature?: Blob, failureReason?: string, barcodeScanned?: string) => void;
  onCancel: () => void;
  photoRequired?: boolean;
  signatureRequired?: boolean;
  failureReasonsEnabled?: boolean;
  failureReasons?: { label: string }[];
  barcodeScanningEnabled?: boolean;
  customerBarcode?: string;
}

const MAX_PHOTOS = 5;

const TaskCompletionModal: React.FC<TaskCompletionModalProps> = ({
  customerName,
  onComplete,
  onCancel,
  photoRequired = false,
  signatureRequired = false,
  failureReasonsEnabled = true,
  failureReasons,
  barcodeScanningEnabled = false,
  customerBarcode,
}) => {
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [showPhotoError, setShowPhotoError] = useState(false);
  const [signatureBlob, setSignatureBlob] = useState<Blob | null>(null);
  const [showSignatureError, setShowSignatureError] = useState(false);
  const [showFailureFlow, setShowFailureFlow] = useState(false);
  const [scannedBarcode, setScannedBarcode] = useState<string | null>(null);

  const handlePhotoAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = MAX_PHOTOS - photos.length;
    const newFiles = files.slice(0, remaining);

    setPhotos(prev => [...prev, ...newFiles]);
    setShowPhotoError(false);

    newFiles.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreviews(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    setPhotoPreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (photoRequired && photos.length === 0) {
      setShowPhotoError(true);
      return;
    }
    if (signatureRequired && !signatureBlob) {
      setShowSignatureError(true);
      return;
    }
    onComplete(
      photos.length > 0 ? photos : undefined,
      notes || undefined,
      signatureBlob || undefined,
      undefined,
      scannedBarcode || undefined
    );
  };

  const handleFailureSubmit = (reason: string, failureNotes?: string) => {
    onComplete(undefined, failureNotes, undefined, reason, undefined);
  };

  if (showFailureFlow) {
    return (
      <FailureFlow
        customerName={customerName}
        onSubmit={handleFailureSubmit}
        onBack={() => setShowFailureFlow(false)}
        reasons={failureReasons}
      />
    );
  }

  return (
    <ModalShell>
      <ModalHeader
        title="Levering voltooien"
        subtitle={customerName}
        onClose={onCancel}
        actions={<CompanyCallButton size="sm" variant="ghost" className="shrink-0 h-8 w-8 p-0 [&>span]:hidden" />}
      />

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2.5 md:p-4 md:space-y-4">
        {barcodeScanningEnabled && (
          <BarcodeScanSection
            expectedBarcode={customerBarcode}
            scannedBarcode={scannedBarcode}
            onScan={setScannedBarcode}
          />
        )}

        <PhotoSection
          photos={photos}
          photoPreviews={photoPreviews}
          maxPhotos={MAX_PHOTOS}
          required={photoRequired}
          showError={showPhotoError}
          onAdd={handlePhotoAdd}
          onRemove={removePhoto}
        />

        <SignatureCanvas
          onSave={(blob) => { setSignatureBlob(blob); setShowSignatureError(false); }}
          required={signatureRequired}
          showError={showSignatureError}
          compact
        />

        <div>
          <label className="block text-xs font-medium mb-1">Notities (optioneel)</label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Opmerkingen..."
            rows={2}
            className="text-xs min-h-0 resize-none"
          />
        </div>
      </div>

      <ModalFooter>
        <div className="flex gap-2">
          <Button onClick={handleSubmit} className="flex-1 bg-green-600 hover:bg-green-700 h-11 text-sm font-medium">
            ✓ Voltooien
          </Button>
          <Button variant="outline" onClick={onCancel} className="h-11 text-sm px-4">
            Annuleren
          </Button>
        </div>
        {failureReasonsEnabled && (
          <Button
            variant="outline"
            className="w-full mt-2 h-10 text-xs text-destructive border-destructive/30 hover:bg-destructive/10"
            onClick={() => setShowFailureFlow(true)}
          >
            <Ban className="w-3.5 h-3.5 mr-1.5" /> Kan niet leveren
          </Button>
        )}
      </ModalFooter>
    </ModalShell>
  );
};

export default TaskCompletionModal;
