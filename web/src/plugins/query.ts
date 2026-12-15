import { QueryClient } from '@tanstack/vue-query';
import { shouldRetry } from '../domain/aasErrors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      // „Nicht gefunden“ ist eine Antwort, kein Ausfall; Axon Core ist langsam, daher höchstens ein zweiter Versuch
      retry: shouldRetry,
    },
  },
});
