import { useEffect, useRef, useState } from "react";
import {
  Upload, Download, Trash2, FileText, FileImage, FileSpreadsheet, FileArchive, File as FileIcon, Eye,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "../../../../components/ui/dialog";
import { cn } from "../../../../lib/utils";
import { fmtRelative, readableSize } from "../../../../lib/format";
import { backendAttachmentToAttachment } from "../../mappers";
import {
  useDeleteTicketAttachment,
  useTicketAttachments,
  useUploadTicketAttachment,
} from "../../hooks/useTicketAttachments";
import { useTicketMutations } from "../../hooks/useTicketMutations";
import type { Attachment, Ticket } from "../../types";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ["image/", "application/pdf", "application/msword", "application/vnd.openxmlformats", "text/"];

interface PendingUpload {
  id: string;
  name: string;
  size: number;
  mime: string;
  progress: number;
  thumbnailUrl?: string;
}

export function AttachmentsTab({ ticket, locked = false }: { ticket: Ticket; locked?: boolean }) {
  const { addAttachment, removeAttachment } = useTicketMutations();
  const isMockTicket = ticket.id.startsWith("TK-");
  const attachmentsQuery = useTicketAttachments(ticket.id, !isMockTicket);
  const uploadAttachment = useUploadTicketAttachment();
  const deleteAttachment = useDeleteTicketAttachment();
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState<Attachment | null>(null);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadPreviewUrlsRef = useRef<Set<string>>(new Set());
  const attachments = isMockTicket
    ? ticket.attachments
    : (attachmentsQuery.data ?? []).map(backendAttachmentToAttachment);

  useEffect(() => {
    return () => {
      uploadPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      uploadPreviewUrlsRef.current.clear();
    };
  }, []);

  function updatePendingUpload(id: string, progress: number) {
    setPendingUploads((items) =>
      items.map((item) =>
        item.id === id ? { ...item, progress: Math.max(item.progress, progress) } : item,
      ),
    );
  }

  function removePendingUpload(id: string) {
    setPendingUploads((items) => {
      const item = items.find((x) => x.id === id);
      if (item?.thumbnailUrl && uploadPreviewUrlsRef.current.has(item.thumbnailUrl)) {
        URL.revokeObjectURL(item.thumbnailUrl);
        uploadPreviewUrlsRef.current.delete(item.thumbnailUrl);
      }
      return items.filter((x) => x.id !== id);
    });
  }

  function handleFiles(files: FileList | null) {
    if (!files) return;
    Array.from(files).forEach((f) => {
      if (f.size > MAX_BYTES) { toast.error(`${f.name} is over 10MB`); return; }
      const mime = f.type;
      if (mime && !ALLOWED.some((a) => mime.startsWith(a))) { toast.error(`${f.name} type not supported`); return; }
      if (!isMockTicket) {
        const uploadId = typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${f.name}-${f.lastModified}-${Date.now()}`;
        const thumbnailUrl = f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined;
        if (thumbnailUrl) uploadPreviewUrlsRef.current.add(thumbnailUrl);
        setPendingUploads((items) => [
          {
            id: uploadId,
            name: f.name,
            size: f.size,
            mime: f.type || "application/octet-stream",
            progress: 5,
            thumbnailUrl,
          },
          ...items,
        ]);
        uploadAttachment.mutate(
          {
            ticketId: ticket.id,
            file: f,
            displayName: f.name,
            onProgress: (progress) => updatePendingUpload(uploadId, progress),
          },
          {
            onSuccess: () => {
              removePendingUpload(uploadId);
              toast.success(`${f.name} uploaded`);
            },
            onError: (err) => {
              removePendingUpload(uploadId);
              toast.error(err instanceof Error && err.message ? err.message : `${f.name} upload failed`);
            },
          },
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        addAttachment(ticket.id, f, String(reader.result || ""));
        toast.success(`${f.name} uploaded`);
      };
      reader.readAsDataURL(f);
    });
  }

  function handleRemove(attachment: Attachment) {
    if (isMockTicket) {
      removeAttachment(ticket.id, attachment.id);
      toast.success("File removed");
      return;
    }

    deleteAttachment.mutate(
      { ticketId: ticket.id, attachmentId: attachment.id },
      {
        onSuccess: () => {
          toast.success("File removed");
        },
        onError: (err) => {
          toast.error(err instanceof Error && err.message ? err.message : "Couldn't remove file.");
        },
      },
    );
  }

  return (
    <>
      <div className="space-y-6">
        {locked ? (
          <p className="rounded-md border border-dashed border-border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
            This ticket is {ticket.status.toLowerCase()}. Reopen it to add attachments.
          </p>
        ) : (
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); handleFiles(e.dataTransfer.files); }}
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[14px] border-2 border-dashed p-10 text-center transition-colors",
              over ? "border-primary bg-primary/5" : "border-border bg-card hover:border-[#CBD5E1]",
            )}
          >
            <Upload className="h-6 w-6 text-muted-foreground" />
            <div>
              <div className="text-sm font-medium text-foreground">Drop files or click to upload</div>
              <div className="mt-1 text-xs text-muted-foreground">Images, PDF and documents · up to 10MB each</div>
            </div>
            <input
              ref={inputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
            />
          </div>
        )}

        {attachments.length > 0 || pendingUploads.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pendingUploads.map((upload) => (
              <PendingAttachmentCard key={upload.id} upload={upload} />
            ))}
            {attachments.map((a) => (
              <AttachmentCard
                key={a.id}
                a={a}
                onView={() => setPreview(a)}
                onRemove={locked ? undefined : () => handleRemove(a)}
              />
            ))}
          </div>
        ) : (
          <div className="card-elevated p-8 text-center text-sm text-muted-foreground">
            {attachmentsQuery.isLoading ? "Loading attachments..." : "No attachments yet."}
          </div>
        )}
      </div>
      <AttachmentPreviewDialog attachment={preview} onOpenChange={(open) => { if (!open) setPreview(null); }} />
    </>
  );
}

function fileIconFor(mime: string) {
  if (mime.startsWith("image/")) return { Icon: FileImage, color: "#6941C6" };
  if (mime.includes("pdf")) return { Icon: FileText, color: "#D92D20" };
  if (mime.includes("sheet") || mime.includes("excel") || mime.includes("csv")) return { Icon: FileSpreadsheet, color: "#067647" };
  if (mime.includes("zip") || mime.includes("archive")) return { Icon: FileArchive, color: "#B54708" };
  if (mime.startsWith("text/")) return { Icon: FileText, color: "#175CD3" };
  return { Icon: FileIcon, color: "#475467" };
}

function PendingAttachmentCard({ upload }: { upload: PendingUpload }) {
  const { Icon, color } = fileIconFor(upload.mime);
  const progress = Math.min(100, Math.max(0, upload.progress));
  return (
    <div className="card-elevated-sm flex items-start gap-3 p-4">
      {upload.thumbnailUrl ? (
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md border border-border bg-[#F8FAFC]">
          <img src={upload.thumbnailUrl} alt="" className="h-full w-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-white/35" />
        </div>
      ) : (
        <div className="flex h-14 w-14 shrink-0 animate-pulse items-center justify-center rounded-md" style={{ backgroundColor: `${color}1A` }}>
          <Icon className="h-6 w-6" style={{ color }} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{upload.name}</div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">{readableSize(upload.size)} · Uploading {progress}%</div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EAECF0]">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 h-7 w-32 animate-pulse rounded-md bg-[#F2F4F7]" />
      </div>
    </div>
  );
}

function AttachmentCard({ a, onView, onRemove }: { a: Attachment; onView: () => void; onRemove?: () => void }) {
  const { Icon, color } = fileIconFor(a.mime);
  const fileUrl = a.dataUrl;
  const thumbnailUrl = a.thumbnailUrl || (a.mime.startsWith("image/") ? fileUrl : undefined);
  return (
    <div className="card-elevated-sm flex items-start gap-3 p-4">
      {thumbnailUrl ? (
        <button
          type="button"
          onClick={onView}
          className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-border bg-[#F8FAFC] transition-colors hover:border-primary"
          aria-label={`Preview ${a.name}`}
        >
          <img src={thumbnailUrl} alt="" className="h-full w-full object-cover" />
        </button>
      ) : (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md" style={{ backgroundColor: `${color}1A` }}>
          <Icon className="h-6 w-6" style={{ color }} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-foreground">{a.name}</div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">{readableSize(a.size)} · {fmtRelative(a.addedAt)}</div>
        <div className="mt-3 flex items-center gap-1.5">
          {fileUrl && (
            <>
              <button
                onClick={onView}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] text-foreground transition-colors hover:border-primary"
              >
                <Eye className="h-3 w-3" /> View
              </button>
              <a
                href={fileUrl}
                download={a.name}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] text-foreground transition-colors hover:border-primary"
              >
                <Download className="h-3 w-3" /> Download
              </a>
            </>
          )}
          {onRemove && (
            <button
              onClick={onRemove}
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] text-destructive transition-colors hover:border-destructive"
            >
              <Trash2 className="h-3 w-3" /> Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function AttachmentPreviewDialog({
  attachment,
  onOpenChange,
}: {
  attachment: Attachment | null;
  onOpenChange: (open: boolean) => void;
}) {
  const url = attachment?.dataUrl;
  return (
    <Dialog open={Boolean(attachment)} onOpenChange={onOpenChange}>
      {attachment && (
        <DialogContent className="max-h-[90vh] max-w-[min(960px,calc(100vw-2rem))] overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-6 pb-4 pt-6">
            <DialogTitle className="truncate pr-8">{attachment.name}</DialogTitle>
            <DialogDescription>
              {readableSize(attachment.size)} · {attachment.mime || "application/octet-stream"}
            </DialogDescription>
          </DialogHeader>
          <div className="bg-[#F8FAFC] p-4">
            {url && attachment.mime.startsWith("image/") ? (
              <div className="flex max-h-[70vh] items-center justify-center overflow-auto rounded-md border border-border bg-card">
                <img src={url} alt={attachment.name} className="max-h-[70vh] max-w-full object-contain" />
              </div>
            ) : url ? (
              <iframe
                title={attachment.name}
                src={url}
                className="h-[70vh] w-full rounded-md border border-border bg-card"
              />
            ) : (
              <div className="rounded-md border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                Preview unavailable.
              </div>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
