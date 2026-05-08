import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Button } from '@/components/ui/button';
import { X, ScanLine, CheckCircle2, AlertTriangle, Camera, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.QR_CODE,
];

interface BarcodeScannerProps {
  onScan: (value: string) => void;
  onClose: () => void;
  expectedBarcode?: string;
}

const BarcodeScanner: React.FC<BarcodeScannerProps> = ({ onScan, onClose, expectedBarcode }) => {
  const [error, setError] = useState<string | null>(null);
  const [scannedValue, setScannedValue] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<'starting' | 'active' | 'scanned'>('starting');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const containerIdRef = useRef(`barcode-reader-${Math.random().toString(36).slice(2)}`);
  const containerId = containerIdRef.current;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const stopAndClearScanner = useCallback(async (scanner: Html5Qrcode | null) => {
    if (!scanner) return;
    try {
      if (scanner.isScanning) await scanner.stop();
    } catch { /* ignore */ }
    try {
      await scanner.clear();
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    let active = true;
    let scanner: Html5Qrcode | null = null;
    let handlingScan = false;

    const startScanner = async () => {
      try {
        scanner = new Html5Qrcode(containerId, {
          formatsToSupport: SUPPORTED_FORMATS,
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 15,
            qrbox: { width: 280, height: 100 },
            aspectRatio: 1.7778,
            disableFlip: false,
            experimentalFeatures: {
              useBarCodeDetectorIfSupported: true,
            },
          } as any,
          async (decodedText) => {
            if (!active || handlingScan) return;
            handlingScan = true;
            setScanStatus('scanned');
            setScannedValue(decodedText);

            await stopAndClearScanner(scanner);

            if (active) {
              onScanRef.current(decodedText);
            }
          },
          () => {} // scan attempt failures are normal
        );

        if (active) setScanStatus('active');
      } catch (err) {
        if (!active) return;
        setError('Kan camera niet openen. Controleer de toestemming.');
        console.error('Barcode scanner error:', err);
      }
    };

    startScanner();

    return () => {
      active = false;
      void stopAndClearScanner(scanner);
    };
  }, [containerId, stopAndClearScanner]);

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const tempScanner = new Html5Qrcode('__barcode_file_scan__', {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });

      // Create a hidden container for the file scanner
      let tempDiv = document.getElementById('__barcode_file_scan__');
      if (!tempDiv) {
        tempDiv = document.createElement('div');
        tempDiv.id = '__barcode_file_scan__';
        tempDiv.style.display = 'none';
        document.body.appendChild(tempDiv);
      }

      const result = await tempScanner.scanFile(file, true);
      tempScanner.clear();
      tempDiv.remove();

      setScannedValue(result);
      setScanStatus('scanned');

      // Stop live scanner if running
      await stopAndClearScanner(scannerRef.current);

      onScanRef.current(result);
    } catch {
      setError('Geen barcode gevonden in de afbeelding. Probeer opnieuw.');
    }

    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [stopAndClearScanner]);

  const isMatch = scannedValue && expectedBarcode ? scannedValue === expectedBarcode : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium flex items-center gap-1.5">
          <ScanLine className="w-4 h-4" /> Barcode Scanner
        </span>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {error ? (
        <div className="space-y-2">
          <div className="text-destructive text-sm p-3 border border-destructive/30 rounded-md">
            {error}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full gap-2"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-4 h-4" />
            Upload foto van barcode
          </Button>
        </div>
      ) : scannedValue ? (
        <div className={cn(
          "p-3 rounded-md border text-sm space-y-1",
          isMatch === true && "border-green-500 bg-green-50 dark:bg-green-950/20",
          isMatch === false && "border-orange-500 bg-orange-50 dark:bg-orange-950/20",
          isMatch === null && "border-border bg-muted"
        )}>
          <div className="flex items-center gap-2">
            {isMatch === true && <CheckCircle2 className="w-4 h-4 text-green-600" />}
            {isMatch === false && <AlertTriangle className="w-4 h-4 text-orange-600" />}
            <span className="font-mono font-medium">{scannedValue}</span>
          </div>
          {isMatch === true && <p className="text-green-700 dark:text-green-400">Barcode komt overeen ✓</p>}
          {isMatch === false && (
            <p className="text-orange-700 dark:text-orange-400">
              Verwacht: <span className="font-mono">{expectedBarcode}</span>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <div id={containerId} className="w-full rounded-md overflow-hidden" />
            {scanStatus === 'active' && (
              <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs text-center py-1.5 flex items-center justify-center gap-1.5">
                <Camera className="w-3 h-3 animate-pulse" />
                Richt de camera op de barcode
              </div>
            )}
            {scanStatus === 'starting' && (
              <div className="flex items-center justify-center py-8 text-muted-foreground text-sm gap-2">
                <Camera className="w-4 h-4 animate-pulse" />
                Camera wordt gestart...
              </div>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full gap-2 text-xs"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-3.5 h-3.5" />
            Of upload een foto van de barcode
          </Button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileUpload}
      />
    </div>
  );
};

export default BarcodeScanner;
