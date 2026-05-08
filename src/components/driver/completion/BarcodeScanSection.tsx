import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ScanLine } from 'lucide-react';
import { cn } from '@/lib/utils';
import BarcodeScanner from '../BarcodeScanner';

interface BarcodeScanSectionProps {
  expectedBarcode?: string;
  scannedBarcode: string | null;
  onScan: (value: string) => void;
}

const BarcodeScanSection: React.FC<BarcodeScanSectionProps> = ({ expectedBarcode, scannedBarcode, onScan }) => {
  const [showScanner, setShowScanner] = useState(false);

  if (showScanner) {
    return (
      <BarcodeScanner
        onScan={(val) => { onScan(val); setShowScanner(false); }}
        onClose={() => setShowScanner(false)}
        expectedBarcode={expectedBarcode}
      />
    );
  }

  if (scannedBarcode) {
    const isMatch = scannedBarcode === expectedBarcode;
    return (
      <div className={cn(
        "p-2 rounded-md border text-xs",
        isMatch
          ? "border-green-500 bg-green-50 dark:bg-green-950/20"
          : "border-orange-500 bg-orange-50 dark:bg-orange-950/20"
      )}>
        <span className="font-mono">{scannedBarcode}</span>
        {isMatch ? ' ✓' : ` (verwacht: ${expectedBarcode})`}
        <Button variant="link" size="sm" className="ml-2 p-0 h-auto text-xs" onClick={() => setShowScanner(true)}>
          Opnieuw
        </Button>
      </div>
    );
  }

  return (
    <Button variant="outline" className="w-full h-9 text-xs" onClick={() => setShowScanner(true)}>
      <ScanLine className="w-3.5 h-3.5 mr-1.5" /> Scan barcode
    </Button>
  );
};

export default BarcodeScanSection;
