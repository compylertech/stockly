import { Component, type ReactNode } from "react";
import { rememberWorkspace } from "../lib/persist";
import { Button } from "./ui";

/** The last resort: say what happened and offer a way out instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div role="alert" className="card-elevated max-w-md p-8 text-center">
          <h1 className="font-display text-xl">Something went wrong</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This screen couldn't be shown. Your records are still stored in this browser. Try again, or go back and choose a workspace.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => window.location.reload()}>Try again</Button>
            <Button
              variant="outline"
              onClick={() => {
                rememberWorkspace("");
                window.location.hash = "#/";
                window.location.reload();
              }}
            >
              Choose a workspace
            </Button>
          </div>
        </div>
      </main>
    );
  }
}
