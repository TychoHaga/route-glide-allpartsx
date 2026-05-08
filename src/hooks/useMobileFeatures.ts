import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard, KeyboardResize, KeyboardStyle } from '@capacitor/keyboard';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { logger } from '@/utils/logger';

export const useMobileFeatures = () => {
  const [isNativeApp, setIsNativeApp] = useState(false);

  useEffect(() => {
    const initMobileFeatures = async () => {
      const isNative = Capacitor.isNativePlatform();
      setIsNativeApp(isNative);

      if (isNative) {
        // Configure status bar
        try {
          await StatusBar.setStyle({ style: Style.Dark });
          await StatusBar.setBackgroundColor({ color: '#1e40af' });
        } catch (error) {
          logger.log('Status bar not available');
        }

        // Configure keyboard
        try {
          await Keyboard.setAccessoryBarVisible({ isVisible: true });
          await Keyboard.setStyle({ style: KeyboardStyle.Dark });
          await Keyboard.setResizeMode({ mode: KeyboardResize.Body });
        } catch (error) {
          logger.log('Keyboard configuration not available');
        }
      }
    };

    initMobileFeatures();
  }, []);

  const triggerHapticFeedback = async (style: ImpactStyle = ImpactStyle.Light) => {
    if (isNativeApp) {
      try {
        await Haptics.impact({ style });
      } catch (error) {
        logger.log('Haptics not available');
      }
    }
  };

  const isIOS = () => Capacitor.getPlatform() === 'ios';
  const isAndroid = () => Capacitor.getPlatform() === 'android';

  return {
    isNativeApp,
    isIOS: isIOS(),
    isAndroid: isAndroid(),
    triggerHapticFeedback,
  };
};