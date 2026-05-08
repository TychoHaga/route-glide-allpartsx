import { useToast } from '@/hooks/use-toast';
import { useUndoable } from '@/hooks/useUndoable';
import { addBreadcrumb } from '@/config/sentry';

export const useDataOperations = () => {
  const { toast } = useToast();
  const { addUndoAction } = useUndoable();

  const showSuccessToast = (
    title: string, 
    description: string, 
    isAdmin: boolean = false,
    undoAction?: () => Promise<void>,
    undoDescription?: string
  ) => {
    const duration = isAdmin ? 10000 : 3000;
    
    // Add breadcrumb for data operations
    addBreadcrumb('data-operation', title, { description, isAdmin }, 'info');
    
    const toastData: any = {
      title,
      description,
      duration
    };

    // Add undo action if provided
    if (undoAction && undoDescription) {
      const actionId = `undo_${Date.now()}`;
      
      addUndoAction({
        id: actionId,
        action: undoAction,
        description: undoDescription,
        timestamp: Date.now()
      });

      toastData.action = {
        label: 'Ongedaan maken',
        onClick: undoAction
      };
    }
    
    toast(toastData);
  };

  const showErrorToast = (title: string, description: string) => {
    // Add breadcrumb for errors
    addBreadcrumb('error', title, { description }, 'error');
    
    toast({
      title,
      description,
      variant: "destructive",
      duration: 5000
    });
  };

  return {
    showSuccessToast,
    showErrorToast
  };
};
