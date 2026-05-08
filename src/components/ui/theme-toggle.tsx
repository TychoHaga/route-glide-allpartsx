import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { useMobileFeatures } from '@/hooks/useMobileFeatures';

export const ThemeToggle = () => {
  const { theme, setTheme } = useTheme();
  const { triggerHapticFeedback } = useMobileFeatures();

  const handleToggle = async () => {
    await triggerHapticFeedback();
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleToggle}
      className="touch-manipulation active:scale-95"
    >
      <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
};