// @ts-nocheck
import { X, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import imgImage from "../assets/26f191cfd55fa96ef156736db11bc018d2e9ad4a.png";

interface Maintenance {
  id: string;
  roomNumber: string;
  type: string;
  blockFrom: string;
  blockTo: string;
  description: string;
  status: 'In progress' | 'Done' | 'Pending' | 'Cancelled' | 'Closed';
  closingNotes: string;
  assignedTo?: string;
  priority?: string;
  comments?: Array<{
    id: string;
    user: string;
    email: string;
    text: string;
    date: string;
  }>;
}

interface MaintenanceDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  maintenance: Maintenance | null;
  onStatusChange?: (status: string) => void;
  onEdit?: () => void;
}

export default function MaintenanceDetailsModal({ isOpen, onClose, maintenance, onStatusChange, onEdit }: MaintenanceDetailsModalProps) {
  const [newComment, setNewComment] = useState('');
  const [comments, setComments] = useState<Array<{
    id: string;
    user: string;
    email: string;
    text: string;
    date: string;
  }>>(maintenance?.comments || [
    {
      id: '1',
      user: 'Pearl Adzoko',
      email: 'pearl@gmail.com',
      text: 'This is a test',
      date: '12-Mar-2025 19:43'
    }
  ]);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);

  if (!isOpen || !maintenance) return null;

  const handleAddComment = () => {
    if (newComment.trim()) {
      const newCommentObj = {
        id: String(comments.length + 1),
        user: 'Pearl Adzoko',
        email: 'pearl@gmail.com',
        text: newComment,
        date: new Date().toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        })
      };
      setComments([...comments, newCommentObj]);
      setNewComment('');
    }
  };

  const handleDeleteComment = (id: string) => {
    setComments(comments.filter(c => c.id !== id));
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'in progress':
        return { bg: 'bg-pill-info-bg text-pill-info-fg border border-pill-info-line', text: '', dot: 'var(--pill-info-fg)' };
      case 'done':
        return { bg: 'bg-pill-success-bg text-pill-success-fg border border-pill-success-line', text: '', dot: 'var(--pill-success-fg)' };
      case 'pending':
        return { bg: 'bg-pill-neutral-bg text-pill-neutral-fg border border-pill-neutral-line', text: '', dot: 'var(--pill-neutral-fg)' };
      case 'cancelled':
        return { bg: 'bg-pill-danger-bg text-pill-danger-fg border border-pill-danger-line', text: '', dot: 'var(--pill-danger-fg)' };
      case 'closed':
        return { bg: 'bg-pill-brand-bg text-pill-brand-fg border border-pill-brand-line', text: '', dot: 'var(--pill-brand-fg)' };
      default:
        return { bg: 'bg-pill-info-bg text-pill-info-fg border border-pill-info-line', text: '', dot: 'var(--pill-info-fg)' };
    }
  };

  const statusColors = getStatusColor(maintenance.status);

  return (
    <>
      {/* Overlay with 36% opacity */}
      <div 
        className="fixed inset-0 bg-[rgba(0,0,0,0.36)] bg-opacity-36 z-40"
        onClick={onClose}
      />
      
      {/* Modal sliding from right */}
      <div className="fixed right-0 top-0 bottom-0 w-[560px] z-50 bg-white rounded-tl-[16px] rounded-bl-[16px] border-l border-line flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-line p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-ui font-medium text-[18px] text-ink tracking-[-0.27px]">
              Maintenance Details
            </h2>
            <button 
              onClick={onClose}
              className="p-[2px] rounded-[6px] hover:bg-gray-100 cursor-pointer"
            >
              <X className="w-5 h-5 text-ink-muted" />
            </button>
          </div>
        </div>

        {/* Maintenance Type Header with Status and Actions */}
        <div className="bg-white border-b border-line p-5">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <h3 className="font-ui font-medium text-[18px] text-ink tracking-[-0.27px] mb-1">
                {maintenance.type}
              </h3>
              <p className="font-ui text-sm text-ink-muted tracking-[-0.084px]">
                Maintenance ID: {maintenance.id}
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              {/* Status Badge */}
              <div className={`${statusColors.bg} flex items-center gap-1 px-2 py-1 rounded-[6px]`}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 16 16">
                  <circle cx="8" cy="8" r="3" fill={statusColors.dot} />
                </svg>
                <span className={`${statusColors.text} font-ui font-medium text-xs`}>
                  {maintenance.status}
                </span>
              </div>

              {/* Change Status Button */}
              <div className="relative">
                <button 
                  onClick={() => setShowStatusDropdown(!showStatusDropdown)}
                  className="border border-brand text-brand px-4 py-2 rounded-[10px] flex items-center gap-2 hover:bg-[#f0f9f7] cursor-pointer"
                >
                  <span className="font-ui font-medium text-sm">Change Status</span>
                  <ChevronDown className="w-5 h-5" />
                </button>
                
                {showStatusDropdown && (
                  <div className="absolute top-full mt-1 right-0 bg-white border border-line rounded-lg z-10 min-w-[160px]">
                    {['In progress', 'Done', 'Pending', 'Cancelled', 'Closed'].map((status) => (
                      <button
                        key={status}
                        onClick={() => {
                          onStatusChange?.(status);
                          setShowStatusDropdown(false);
                        }}
                        className="w-full text-left px-4 py-2 hover:bg-gray-50 cursor-pointer text-sm"
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Edit Button */}
              <button 
                onClick={onEdit}
                className="bg-brand text-white px-4 py-2 rounded-[10px] hover:bg-brand-hover cursor-pointer"
              >
                <span className="font-ui font-medium text-sm">Edit</span>
              </button>
            </div>
          </div>
        </div>

        {/* Details Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="space-y-3">
            {/* Row 1: Room Number & Maintenance Type */}
            <div className="flex gap-3">
              <div className="flex-1">
                <p className="font-ui font-medium text-sm text-ink mb-1">Room Number</p>
                <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.roomNumber}</p>
              </div>
              <div className="flex-1">
                <p className="font-ui font-medium text-sm text-ink mb-1">Maintenance Type</p>
                <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.type}</p>
              </div>
            </div>

            {/* Row 2: Date From & Date To */}
            <div className="flex gap-3">
              <div className="flex-1">
                <p className="font-ui font-medium text-sm text-ink mb-1">Date From</p>
                <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.blockFrom}</p>
              </div>
              <div className="flex-1">
                <p className="font-ui font-medium text-sm text-ink mb-1">Date To</p>
                <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.blockTo}</p>
              </div>
            </div>

            {/* Row 3: Assign To & Priority */}
            <div className="flex gap-3">
              <div className="flex-1">
                <p className="font-ui font-medium text-sm text-ink mb-1">Assign To</p>
                <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.assignedTo || '--'}</p>
              </div>
              <div className="flex-1">
                <p className="font-ui font-medium text-sm text-ink mb-1">Priority</p>
                <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.priority || 'In-person'}</p>
              </div>
            </div>

            {/* Row 4: Description */}
            <div>
              <p className="font-ui font-medium text-sm text-ink mb-1">Descripton</p>
              <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.description || '-'}</p>
            </div>

            {/* Row 5: Comment/Note */}
            <div>
              <p className="font-ui font-medium text-sm text-ink mb-1">Comment/Note</p>
              <p className="font-ui text-xs text-ink-muted tracking-[0.48px]">{maintenance.closingNotes || '-'}</p>
            </div>

            {/* Add Comment Section */}
            <div className="flex gap-4 items-end pt-2">
              <div className="flex-1">
                <p className="font-ui font-medium text-sm text-ink mb-1">Add comment</p>
                <div className="bg-white border border-line rounded-[12px]">
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Placeholder text..."
                    className="w-full p-3 font-ui text-sm text-ink placeholder:text-ink-subtle resize-none focus:outline-none rounded-[12px]"
                    rows={3}
                    maxLength={200}
                  />
                  <div className="flex items-center justify-end gap-2 px-3 pb-2">
                    <span className="font-ui text-[11px] text-ink-subtle uppercase tracking-[0.22px]">
                      {newComment.length}/200
                    </span>
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 12 12">
                      <path d="M1 11L11 1M11 1H1M11 1V11" stroke="#99A0AE" strokeWidth="1" />
                    </svg>
                  </div>
                </div>
              </div>
              <button 
                onClick={handleAddComment}
                className="bg-brand text-white px-4 py-2 rounded-[10px] hover:bg-brand-hover cursor-pointer"
              >
                <span className="font-ui font-medium text-sm">Comment</span>
              </button>
            </div>

            {/* Comments List */}
            <div className="space-y-4 pt-2">
              {comments.map((comment) => (
                <div key={comment.id} className="flex gap-2">
                  <div className="w-8 h-8 rounded-full overflow-hidden shrink-0">
                    <img src={imgImage} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1">
                    <p className="font-ui font-medium text-sm text-ink">
                      {comment.email}
                    </p>
                    <p className="font-ui text-sm text-ink mt-1">
                      {comment.text}
                    </p>
                    <div className="flex items-center gap-4 mt-1">
                      <p className="font-ui text-sm text-ink-muted">
                        {comment.date}
                      </p>
                      <button 
                        onClick={() => handleDeleteComment(comment.id)}
                        className="font-ui text-sm text-brand hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}