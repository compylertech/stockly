// @ts-nocheck
import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { createTask, useProperty } from "../../data/frontdesk";

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FIELD = "h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";

export default function CreateTaskModal({ isOpen, onClose }: CreateTaskModalProps) {
  const { current } = useProperty();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState("medium");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!isOpen) return null;
  const save = async () => {
    if (!title.trim()) return setProblem("Give the task a title.");
    setBusy(true);
    setProblem("");
    try {
      await createTask({ property: current ? current.id : undefined, title, description, priority, due });
      setTitle("");
      setDescription("");
      setDue("");
      onClose();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose} />
      <div role="dialog" aria-label="Create Task" className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-gray-900">Create Task</h2>
          <button onClick={onClose} aria-label="Close" className="cursor-pointer rounded p-1 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-gray-900" htmlFor="task-title">Title</label>
            <input id="task-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-900" htmlFor="task-description">Description</label>
            <textarea id="task-description" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[80px] w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm text-gray-900" htmlFor="task-due">Due date</label>
              <input id="task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={FIELD} />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-900" htmlFor="task-priority">Priority</label>
              <select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value)} className={FIELD}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          {problem && <p role="alert" className="text-sm text-pill-danger-fg">{problem}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={onClose} className="cursor-pointer">Cancel</Button>
          <Button disabled={busy} onClick={save} className="cursor-pointer bg-teal-700 text-white hover:bg-teal-800">Create task</Button>
        </div>
      </div>
    </>
  );
}
