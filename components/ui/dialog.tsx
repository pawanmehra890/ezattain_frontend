import React from 'react';
import Modal from '../Modal';

const DialogContext = React.createContext<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
} | null>(null);

export function Dialog({
  children,
  open,
  onOpenChange,
}: {
  children: React.ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <DialogContext.Provider value={{ open, onOpenChange }}>
      {children}
    </DialogContext.Provider>
  );
}

export function DialogContent({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const context = React.useContext(DialogContext);
  if (!context) return null;

  let headerTitle = '';
  let footerContent: React.ReactNode = null;
  const mainChildren: React.ReactNode[] = [];

  React.Children.forEach(children, (child) => {
    if (React.isValidElement(child)) {
      if (child.type === DialogHeader) {
        React.Children.forEach((child.props as any).children, (subChild) => {
          if (React.isValidElement(subChild) && subChild.type === DialogTitle) {
            headerTitle = (subChild.props as any).children;
          }
        });
      } else if (child.type === DialogFooter) {
        footerContent = child;
      } else {
        mainChildren.push(child);
      }
    } else {
      mainChildren.push(child);
    }
  });

  return (
    <Modal
      isOpen={context.open}
      onClose={() => context.onOpenChange(false)}
      title={headerTitle}
      footer={footerContent}
      maxWidth="2xl"
    >
      {mainChildren}
    </Modal>
  );
}

export function DialogHeader({ children }: { children: React.ReactNode }) {
  return null; // Rendered dynamically inside DialogContent
}

export function DialogTitle({ children }: { children: React.ReactNode }) {
  return null; // Rendered dynamically inside DialogContent
}

export function DialogFooter({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex flex-col sm:flex-row justify-end gap-2 ${className}`}>{children}</div>;
}
