"use client";
import React, { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "react-query";
import SwalInit from "@/components/SwalInit";

export const queryClient = new QueryClient({
   defaultOptions: {
      queries: {
         // Keep recent data during module switches so remounts don’t refetch immediately.
         staleTime: 30 * 1000,
         refetchOnWindowFocus: false,
         retry: 1,
      },
   },
});

interface ClientProviderProps {
   children: ReactNode;
}

const ClientProvider: React.FC<ClientProviderProps> = ({ children }) => {
   return (
      <QueryClientProvider client={queryClient}>
         <SwalInit />
         {children}
      </QueryClientProvider>
   );
};

export default ClientProvider;
