import { useState, useCallback, useRef } from 'react';

export interface UndoAction {
  id: string;
  action: () => Promise<void>;
  description: string;
  timestamp: number;
}

const UNDO_TIMEOUT = 5000; // 5 seconds
const MAX_QUEUE_SIZE = 5;

export const useUndoable = () => {
  const [undoQueue, setUndoQueue] = useState<UndoAction[]>([]);
  const timeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const addUndoAction = useCallback((action: UndoAction) => {
    setUndoQueue(prev => {
      const newQueue = [action, ...prev].slice(0, MAX_QUEUE_SIZE);
      return newQueue;
    });

    // Auto-remove after timeout
    const timeout = setTimeout(() => {
      removeUndoAction(action.id);
    }, UNDO_TIMEOUT);
    
    timeoutsRef.current.set(action.id, timeout);
  }, []);

  const performUndo = useCallback(async (actionId: string) => {
    const action = undoQueue.find(a => a.id === actionId);
    if (!action) return false;

    try {
      await action.action();
      removeUndoAction(actionId);
      return true;
    } catch (error) {
      console.error('Error performing undo:', error);
      return false;
    }
  }, [undoQueue]);

  const removeUndoAction = useCallback((actionId: string) => {
    setUndoQueue(prev => prev.filter(a => a.id !== actionId));
    
    const timeout = timeoutsRef.current.get(actionId);
    if (timeout) {
      clearTimeout(timeout);
      timeoutsRef.current.delete(actionId);
    }
  }, []);

  const clearQueue = useCallback(() => {
    timeoutsRef.current.forEach(timeout => clearTimeout(timeout));
    timeoutsRef.current.clear();
    setUndoQueue([]);
  }, []);

  return {
    undoQueue,
    addUndoAction,
    performUndo,
    removeUndoAction,
    clearQueue
  };
};