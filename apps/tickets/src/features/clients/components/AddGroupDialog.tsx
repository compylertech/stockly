import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Textarea } from "../../../components/ui/textarea";
import { useCreateOrganizationGroup } from "../hooks/useClientMutations";

/** "Add group" button + form for creating a bank/parent grouping of clients. */
export function AddGroupDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const create = useCreateOrganizationGroup();

  function reset() {
    setName("");
    setDescription("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Organization name is required.");
      return;
    }
    create.mutate(
      { name: trimmed, description: description.trim() || undefined },
      {
        onSuccess: () => {
          toast.success("Organization created");
          setOpen(false);
          reset();
        },
        onError: (err) =>
          toast.error(
            err instanceof Error && err.message ? err.message : "Couldn't create the organization.",
          ),
      },
    );
  }

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        variant="default"
        className="h-10 cursor-pointer gap-2 rounded-md px-4 text-sm"
      >
        <Plus className="h-4 w-4" /> Add organization
      </Button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) reset();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Add an organization</DialogTitle>
            <DialogDescription>
              A parent organization you can add branches under.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Name *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={150}
                className="h-11 bg-card"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Description</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                placeholder="Optional"
                className="min-h-20 bg-card"
              />
            </div>
            <DialogFooter className="pt-3">
              <Button
                type="button"
                variant="destructive"
                className="text-white"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={create.isPending}
                className="gap-2 bg-success hover:bg-success/90"
              >
                <Plus className="h-4 w-4" /> {create.isPending ? "Creating…" : "Create organiztion"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
