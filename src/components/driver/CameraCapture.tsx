import React, { useState, useRef, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Camera, SwitchCamera, X, Check, Download, Edit } from "lucide-react";
import { cameraService, CameraCapture as CameraCaptureType } from '@/services/CameraService';
import { PhotoAnnotation } from './PhotoAnnotation';
import { logger } from '@/utils/logger';

interface CameraCaptureProps {
  onCapture: (capture: CameraCaptureType) => void;
  onClose: () => void;
  taskId?: string;
  routeId?: string;
  className?: string;
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({
  onCapture,
  onClose,
  taskId,
  routeId,
  className = ""
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [capturedCapture, setCapturedCapture] = useState<CameraCaptureType | null>(null);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [showAnnotation, setShowAnnotation] = useState(false);

  // Initialize camera on mount
  useEffect(() => {
    initializeCamera();
    checkAvailableCameras();

    return () => {
      cleanup();
    };
  }, []);

  const initializeCamera = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const isAvailable = await cameraService.isCameraAvailable();
      if (!isAvailable) {
        throw new Error('Camera niet beschikbaar op dit apparaat');
      }

      const mediaStream = await cameraService.startCamera(facingMode);
      setStream(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await new Promise<void>((resolve) => {
          if (videoRef.current) {
            videoRef.current.onloadedmetadata = () => resolve();
          }
        });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Camera kon niet worden gestart';
      setError(errorMessage);
      console.error('Camera error:', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const checkAvailableCameras = async () => {
    try {
      const cameras = await cameraService.getAvailableCameras();
      setAvailableCameras(cameras);
    } catch (error) {
      logger.log('Could not enumerate camera devices:', error);
    }
  };

  const switchCamera = async () => {
    try {
      setIsLoading(true);
      const newStream = await cameraService.switchCamera();
      setStream(newStream);
      setFacingMode(prev => prev === 'user' ? 'environment' : 'user');

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
      }
    } catch (err) {
      console.error('Camera switch error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;

    try {
      setIsCapturing(true);

      const capture = await cameraService.capturePhoto(videoRef.current, {
        taskId,
        routeId
      });

      setCapturedPhoto(capture.dataUrl);
      setCapturedCapture(capture);
      
      // Show preview and let user confirm
      return capture;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Foto maken mislukt';
      console.error('Capture error:', errorMessage);
      return null;
    } finally {
      setIsCapturing(false);
    }
  };

  const confirmCapture = async () => {
    if (!videoRef.current) return;

    try {
      const capture = await cameraService.capturePhoto(videoRef.current, {
        taskId,
        routeId
      });

      onCapture(capture);
      cleanup();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Foto bevestigen mislukt';
      console.error('Confirm error:', errorMessage);
    }
  };

  const retakePhoto = () => {
    setCapturedPhoto(null);
    setCapturedCapture(null);
    setShowAnnotation(false);
  };

  const handleAnnotate = () => {
    setShowAnnotation(true);
  };

  const handleAnnotationSave = (annotatedBlob: Blob) => {
    // Convert blob to File
    const file = new File([annotatedBlob], `annotated-${Date.now()}.jpg`, { type: 'image/jpeg' });
    
    // Create new capture with annotated image
    const reader = new FileReader();
    reader.onloadend = () => {
      const annotatedCapture: CameraCaptureType = {
        ...capturedCapture!,
        file,
        blob: annotatedBlob,
        dataUrl: reader.result as string,
      };
      
      onCapture(annotatedCapture);
      cleanup();
    };
    reader.readAsDataURL(annotatedBlob);
  };

  const handleAnnotationCancel = () => {
    setShowAnnotation(false);
  };

  const cleanup = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    cameraService.stopCamera();
  };

  const handleClose = () => {
    cleanup();
    onClose();
  };

  if (isLoading) {
    return (
      <Card className={`w-full max-w-md mx-auto ${className}`}>
        <CardContent className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Camera wordt geladen...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={`w-full max-w-md mx-auto ${className}`}>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Camera Error
            <Button variant="ghost" size="sm" onClick={handleClose}>
              <X className="h-4 w-4" />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-destructive mb-4">{error}</p>
          <div className="flex gap-2">
            <Button onClick={initializeCamera} className="flex-1">
              Opnieuw proberen
            </Button>
            <Button variant="outline" onClick={handleClose}>
              Sluiten
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show annotation view
  if (showAnnotation && capturedPhoto) {
    return (
      <PhotoAnnotation
        imageUrl={capturedPhoto}
        onSave={handleAnnotationSave}
        onCancel={handleAnnotationCancel}
      />
    );
  }

  return (
    <Card className={`w-full max-w-md mx-auto ${className}`}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            Foto maken
          </div>
          <Button variant="ghost" size="sm" onClick={handleClose}>
            <X className="h-4 w-4" />
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Camera preview or captured photo */}
        <div className="relative">
          {capturedPhoto ? (
            <img 
              src={capturedPhoto} 
              alt="Captured" 
              className="w-full h-64 object-cover rounded-lg"
            />
          ) : (
            <div className="relative">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-64 object-cover rounded-lg bg-gray-900"
              />
              
              {/* Camera overlay */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-4 left-4 right-4 flex justify-between">
                  <div className="bg-black/50 text-white px-2 py-1 rounded text-xs">
                    {facingMode === 'environment' ? 'Achtercamera' : 'Voorcamera'}
                  </div>
                  {taskId && (
                    <div className="bg-black/50 text-white px-2 py-1 rounded text-xs">
                      Taak foto
                    </div>
                  )}
                </div>
                
                {/* Focus indicator */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-20 h-20 border border-white/50 rounded"></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex justify-center gap-4">
          {capturedPhoto ? (
            // Confirmation controls
            <>
              <Button 
                variant="outline" 
                onClick={retakePhoto}
                className="flex items-center gap-2"
              >
                <Camera className="h-4 w-4" />
                Opnieuw
              </Button>
              <Button 
                variant="secondary"
                onClick={handleAnnotate}
                className="flex items-center gap-2"
              >
                <Edit className="h-4 w-4" />
                Annoteren
              </Button>
              <Button 
                onClick={confirmCapture}
                className="flex items-center gap-2"
              >
                <Check className="h-4 w-4" />
                Bevestigen
              </Button>
            </>
          ) : (
            // Capture controls
            <>
              {availableCameras.length > 1 && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={switchCamera}
                  disabled={isCapturing}
                >
                  <SwitchCamera className="h-4 w-4" />
                </Button>
              )}
              
              <Button 
                onClick={capturePhoto}
                disabled={isCapturing}
                size="lg"
                className="rounded-full w-16 h-16 p-0"
              >
                <Camera className="h-6 w-6" />
              </Button>
            </>
          )}
        </div>

        {/* Info */}
        {!capturedPhoto && (
          <p className="text-sm text-muted-foreground text-center">
            Houd het apparaat stabiel en zorg voor goede belichting
          </p>
        )}
      </CardContent>
    </Card>
  );
};