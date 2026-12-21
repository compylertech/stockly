// @ts-nocheck
import { X, Clock } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';

interface AddShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddShiftModal({ isOpen, onClose }: AddShiftModalProps) {
  if (!isOpen) return null;

  const handleSubmit = () => {
    // Handle shift scheduling
    console.log('Schedule shift');
    onClose();
  };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/36 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-[540px] bg-white z-50 border-l border-line flex flex-col animate-in slide-in-from-right duration-300 rounded-tl-2xl rounded-bl-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-line">
          <h2 className="text-ink">Schedule New Shift</h2>
          <button
            onClick={onClose}
            className="p-0.5 hover:bg-gray-100 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-ink-muted" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="border border-line rounded-xl p-4">
            <h3 className="text-ink mb-6">Details</h3>

            <div className="space-y-6">
              {/* Staff Member */}
              <div className="space-y-1">
                <label className="text-sm text-ink">
                  Staff Member
                </label>
                <Select defaultValue="">
                  <SelectTrigger className="w-full bg-white border-line">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pearl1">Pearl Adzoko - Housekeeping</SelectItem>
                    <SelectItem value="pearl2">Pearl Adzoko - Concierge</SelectItem>
                    <SelectItem value="pearl3">Pearl Adzoko - Front Desk</SelectItem>
                    <SelectItem value="pearl4">Pearl Adzoko - Reception</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Date */}
              <div className="space-y-1">
                <label className="text-sm text-ink">
                  Date
                </label>
                <Input
                  type="text"
                  placeholder="DD / MM / YYYY"
                  className="bg-white border-line text-ink-subtle"
                />
              </div>

              {/* Shift Type */}
              <div className="space-y-1">
                <label className="text-sm text-ink">
                  Shift Type
                </label>
                <Select defaultValue="custom">
                  <SelectTrigger className="w-full bg-white border-line">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">Custom</SelectItem>
                    <SelectItem value="morning">Morning</SelectItem>
                    <SelectItem value="afternoon">Afternoon</SelectItem>
                    <SelectItem value="evening">Evening</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Start Time and End Time */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <label className="text-sm text-ink">
                    Start Time
                  </label>
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="Custom"
                      className="bg-white border-line text-ink-subtle pr-10"
                    />
                    <Clock className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-subtle pointer-events-none" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm text-ink">
                    End Time
                  </label>
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="Custom"
                      className="bg-white border-line text-ink-subtle pr-10"
                    />
                    <Clock className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-ink-subtle pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-line p-5">
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1 bg-white border-line text-ink-muted hover:bg-gray-50 cursor-pointer"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              className="flex-1 bg-brand hover:bg-brand-hover text-white cursor-pointer"
              onClick={handleSubmit}
            >
              Schedule Shift
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}