import { useQuery } from '@tanstack/react-query';
import { fetchPlatformStatus } from '../system';

export const usePlatformStatus = () => {
  return useQuery({
    queryKey: ['platform-status'],
    queryFn: async () => {
      return await fetchPlatformStatus();
    },
    refetchInterval: 30000,
  });
};
