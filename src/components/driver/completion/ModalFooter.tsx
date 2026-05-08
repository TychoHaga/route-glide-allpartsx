import React from 'react';

interface ModalFooterProps {
  children: React.ReactNode;
}

const ModalFooter: React.FC<ModalFooterProps> = ({ children }) => {
  return (
    <div className="border-t shrink-0 p-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:p-4">
      {children}
    </div>
  );
};

export default ModalFooter;
