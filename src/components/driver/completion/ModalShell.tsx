import React from 'react';
import { createPortal } from 'react-dom';

interface ModalShellProps {
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ children }) => {
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex flex-col bg-background md:bg-black/50 md:items-center md:justify-center md:p-4">
      <div className="flex flex-col bg-background w-full h-full max-h-[100dvh] md:w-full md:max-w-md md:max-h-[85vh] md:rounded-lg md:border md:shadow-lg">
        {children}
      </div>
    </div>,
    document.body
  );
};

export default ModalShell;
