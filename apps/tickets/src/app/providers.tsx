import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "../components/ui/sonner";
import type { ReactNode } from "react";

export function AppProviders({ queryClient, children }: { queryClient: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#101828",
            color: "#FFFFFF",
            border: "1px solid #1D2939",
            borderRadius: "10px",
            boxShadow: "none",
          },
          classNames: {
            description: "!text-white/80",
          },
        }}
      />
    </QueryClientProvider>
  );
}
