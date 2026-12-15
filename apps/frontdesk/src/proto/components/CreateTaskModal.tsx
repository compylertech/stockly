// @ts-nocheck
import { X, Upload } from "lucide-react";
import { Button } from "./ui/button";
import { useState } from "react";

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CreateTaskModal({ isOpen, onClose }: CreateTaskModalProps) {
  const [formData, setFormData] = useState({
    roomNumber: "",
    taskType: "",
    description: "",
    dateFrom: "",
    dateTo: "",
    assignTo: "",
    priority: "",
    comment: "",
    attachment: "",
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = () => {
    console.log("Creating task:", formData);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div 
        className="fixed inset-0 bg-black/[0.36] z-[9998] transition-opacity"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed top-0 right-0 h-full w-full max-w-lg bg-white shadow-2xl z-[9999] flex flex-col animate-slide-in-right overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-gray-900">Create Task</h2>
          <button 
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition-colors cursor-pointer"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 px-6 py-6 space-y-6">
          {/* Details Section */}
          <div>
            <h3 className="text-sm text-gray-900 mb-4">Details</h3>

            {/* Room Number */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Room Number
              </label>
              <div className="relative">
                <select
                  value={formData.roomNumber}
                  onChange={(e) => handleInputChange('roomNumber', e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent appearance-none cursor-pointer bg-white"
                >
                  <option value="">Select</option>
                  <option value="101">101</option>
                  <option value="102">102</option>
                  <option value="201">201</option>
                  <option value="202">202</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Task Type */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Task Type
              </label>
              <div className="relative">
                <select
                  value={formData.taskType}
                  onChange={(e) => handleInputChange('taskType', e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent appearance-none cursor-pointer bg-white"
                >
                  <option value="">Select</option>
                  <option value="cleaning">Cleaning</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="inspection">Inspection</option>
                  <option value="restock">Restock</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Description
              </label>
              <div className="relative">
                <textarea
                  value={formData.description}
                  onChange={(e) => {
                    if (e.target.value.length <= 200) {
                      handleInputChange('description', e.target.value);
                    }
                  }}
                  placeholder="Placeholder text..."
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent resize-none h-24"
                />
                <div className="absolute bottom-2 right-3 text-xs text-gray-400">
                  {formData.description.length}/200
                </div>
              </div>
            </div>

            {/* Date From */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Date From
              </label>
              <input
                type="text"
                value={formData.dateFrom}
                onChange={(e) => handleInputChange('dateFrom', e.target.value)}
                placeholder="DD / MM / YYYY"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
              />
            </div>

            {/* Date To */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Date To
              </label>
              <input
                type="text"
                value={formData.dateTo}
                onChange={(e) => handleInputChange('dateTo', e.target.value)}
                placeholder="DD / MM / YYYY"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
              />
            </div>

            {/* Assign To */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Assign To
              </label>
              <div className="relative">
                <select
                  value={formData.assignTo}
                  onChange={(e) => handleInputChange('assignTo', e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent appearance-none cursor-pointer bg-white"
                >
                  <option value="">Select</option>
                  <option value="john">John Smith</option>
                  <option value="jane">Jane Doe</option>
                  <option value="mike">Mike Johnson</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Priority */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Priority
              </label>
              <div className="relative">
                <select
                  value={formData.priority}
                  onChange={(e) => handleInputChange('priority', e.target.value)}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent appearance-none cursor-pointer bg-white"
                >
                  <option value="">Select</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Comment/Note */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Comment/Note
              </label>
              <div className="relative">
                <textarea
                  value={formData.comment}
                  onChange={(e) => {
                    if (e.target.value.length <= 200) {
                      handleInputChange('comment', e.target.value);
                    }
                  }}
                  placeholder="Placeholder text..."
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent resize-none h-24"
                />
                <div className="absolute bottom-2 right-3 text-xs text-gray-400">
                  {formData.comment.length}/200
                </div>
              </div>
            </div>

            {/* Add Attachment */}
            <div className="mb-4">
              <label className="block text-sm text-gray-700 mb-2">
                Add Attachment
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={formData.attachment}
                  onChange={(e) => handleInputChange('attachment', e.target.value)}
                  placeholder="Select file"
                  className="w-full px-3 py-2.5 pr-10 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0E6656] focus:border-transparent"
                  readOnly
                />
                <button className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer">
                  <Upload className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex items-center gap-3">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1 cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            className="flex-1 bg-[#0E6656] hover:bg-[#0E6656]/90 text-white cursor-pointer"
          >
            Create Task
          </Button>
        </div>
      </div>
    </>
  );
}