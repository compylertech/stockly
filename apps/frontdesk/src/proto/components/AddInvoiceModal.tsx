// @ts-nocheck
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from './ui/button';
import AddInvoiceWrapper from './AddInvoiceWrapper';

export default function AddInvoiceModal() {
  const [isOpen, setIsOpen] = useState(false);

  const handleClose = () => {
    setIsOpen(false);
  };

  return (
    <>
      <Button 
        className="bg-[#0e6656] hover:bg-[#0a5246] text-white cursor-pointer h-9"
        onClick={() => setIsOpen(true)}
      >
        <Plus className="w-4 h-4 mr-2" />
        Add Invoice
      </Button>

      {/* Modal */}
      {isOpen && (
        <>
          {/* Overlay with 36% opacity */}
          <div
            className="fixed inset-0 bg-black/[0.36] z-50"
            onClick={handleClose}
          />

          {/* Modal Content - Right Side Drawer */}
          <div className="fixed right-0 top-0 bottom-0 z-50 w-[540px]">
            <AddInvoiceWrapper onClose={handleClose} />
          </div>
        </>
      )}
    </>
  );
}
