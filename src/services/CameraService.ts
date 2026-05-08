import { supabase } from "@/integrations/supabase/client";
import { logger } from '@/utils/logger';

export interface CameraCapture {
  file: File;
  blob: Blob;
  dataUrl: string;
  metadata: {
    timestamp: Date;
    location?: {
      latitude: number;
      longitude: number;
    };
    taskId?: string;
    routeId?: string;
  };
}

export class CameraService {
  private static instance: CameraService;
  private stream: MediaStream | null = null;

  private constructor() {}

  static getInstance(): CameraService {
    if (!CameraService.instance) {
      CameraService.instance = new CameraService();
    }
    return CameraService.instance;
  }

  // Check if camera is available
  async isCameraAvailable(): Promise<boolean> {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return false;
      }
      
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.some(device => device.kind === 'videoinput');
    } catch (error) {
      console.error('Camera availability check failed:', error);
      return false;
    }
  }

  // Start camera stream
  async startCamera(facingMode: 'user' | 'environment' = 'environment'): Promise<MediaStream> {
    try {
      if (this.stream) {
        this.stopCamera();
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: facingMode,
          width: { ideal: 1920, max: 1920 },
          height: { ideal: 1080, max: 1080 }
        },
        audio: false
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      return this.stream;
    } catch (error) {
      console.error('Failed to start camera:', error);
      throw new Error('Camera toegang geweigerd of niet beschikbaar');
    }
  }

  // Stop camera stream
  stopCamera(): void {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
  }

  // Capture photo from video element
  async capturePhoto(
    videoElement: HTMLVideoElement,
    metadata: Partial<CameraCapture['metadata']> = {}
  ): Promise<CameraCapture> {
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      
      if (!context) {
        throw new Error('Canvas context niet beschikbaar');
      }

      // Set canvas dimensions to match video
      canvas.width = videoElement.videoWidth;
      canvas.height = videoElement.videoHeight;

      // Draw video frame to canvas
      context.drawImage(videoElement, 0, 0);

      // Get current location if available
      let location: { latitude: number; longitude: number } | undefined;
      try {
        if (navigator.geolocation) {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 5000,
              maximumAge: 30000
            });
          });
          location = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          };
        }
      } catch (error) {
        logger.log('Location not available for photo metadata');
      }

      // Convert canvas to blob and data URL
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to create blob from canvas'));
          }
        }, 'image/jpeg', 0.9);
      });

      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);

      // Create file from blob
      const file = new File([blob], `task-photo-${Date.now()}.jpg`, {
        type: 'image/jpeg'
      });

      const capture: CameraCapture = {
        file,
        blob,
        dataUrl,
        metadata: {
          timestamp: new Date(),
          location,
          ...metadata
        }
      };

      return capture;
    } catch (error) {
      console.error('Failed to capture photo:', error);
      throw new Error('Foto maken mislukt');
    }
  }

  // Upload photo to Supabase storage
  async uploadPhoto(
    capture: CameraCapture,
    bucket: string = 'task-photos'
  ): Promise<{ path: string; url: string }> {
    try {
      const fileName = `${capture.metadata.taskId || 'general'}-${Date.now()}.jpg`;
      const filePath = `${new Date().getFullYear()}/${new Date().getMonth() + 1}/${fileName}`;

      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(filePath, capture.file, {
          cacheControl: '3600',
          upsert: false,
          contentType: 'image/jpeg'
        });

      if (error) {
        throw error;
      }

      // For private buckets we generate signed URLs on read; expose the path here.
      // The `url` field is kept for backwards compatibility but mirrors the path.
      return {
        path: data.path,
        url: data.path
      };
    } catch (error) {
      console.error('Failed to upload photo:', error);
      
      // Store photo offline for later sync
      await this.storePhotoOffline(capture);
      
      throw new Error('Upload mislukt - foto wordt offline opgeslagen');
    }
  }

  // Store photo offline for later sync
  private async storePhotoOffline(capture: CameraCapture): Promise<void> {
    try {
      const db = await this.openIndexedDB();
      const transaction = db.transaction(['photos'], 'readwrite');
      const store = transaction.objectStore('photos');
      
      await store.add({
        data: {
          blob: capture.blob,
          metadata: capture.metadata
        },
        timestamp: Date.now()
      });

      logger.log('Photo stored offline for later sync');
      
      // Register background sync
      if ('serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.ready;
          if ('sync' in (registration as any)) {
            await (registration as any).sync.register('photo-sync');
          }
        } catch (error) {
          logger.log('[CameraService] Background sync registration failed:', error);
        }
      }
    } catch (error) {
      console.error('Failed to store photo offline:', error);
    }
  }

  // Open IndexedDB for offline storage
  private openIndexedDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('AllPartsOfflineDB', 1);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBRequest).result;
        
        if (!db.objectStoreNames.contains('photos')) {
          db.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
        }
      };
    });
  }

  // Get available cameras
  async getAvailableCameras(): Promise<MediaDeviceInfo[]> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(device => device.kind === 'videoinput');
    } catch (error) {
      console.error('Failed to get camera devices:', error);
      return [];
    }
  }

  // Switch camera (front/back)
  async switchCamera(): Promise<MediaStream> {
    const currentFacingMode = this.getCurrentFacingMode();
    const newFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';
    return this.startCamera(newFacingMode);
  }

  private getCurrentFacingMode(): 'user' | 'environment' {
    if (!this.stream) return 'environment';
    
    const videoTrack = this.stream.getVideoTracks()[0];
    const constraints = videoTrack.getConstraints();
    
    return (constraints.facingMode as string) === 'user' ? 'user' : 'environment';
  }
}

// Export singleton instance
export const cameraService = CameraService.getInstance();