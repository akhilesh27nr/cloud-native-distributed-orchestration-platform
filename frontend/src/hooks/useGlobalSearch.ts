import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../api/client';
import { commerceClient } from '../api/commerce';
import axios from 'axios';

export interface SearchResult {
  type: string;
  id: string;
  title: string;
  subtitle: string;
  route: string;
}

export interface GlobalSearchResponse {
  items: SearchResult[];
  totalItems: number;
}

export interface SearchSuggestion {
  type: string;
  text: string;
  id: string;
}

export const useGlobalSearch = (query: string, namespaceId?: string) => {
  return useQuery({
    queryKey: ['global-search', query, namespaceId],
    queryFn: async (): Promise<GlobalSearchResponse> => {
      if (!query || query.length < 2) return { items: [], totalItems: 0 };

      // 1. Search Java Control Plane
      const platformPromise = apiClient.get('/analytics/search', {
        params: { q: query, namespaceId }
      }).catch(e => {
        console.error('Platform search failed:', e);
        return { data: { items: [], totalItems: 0 } };
      });

      // 2. Search Node.js Commerce Backend
      const commercePromise = commerceClient.get('/search', {
        params: { q: query },
      }).catch(e => {
        console.error('Commerce search failed:', e);
        return { data: { items: [], totalItems: 0 } };
      });

      const [platformRes, commerceRes] = await Promise.all([platformPromise, commercePromise]);

      const items = [
        ...(platformRes.data?.items || []),
        ...(commerceRes.data?.items || [])
      ];

      return {
        items,
        totalItems: items.length
      };
    },
    enabled: query.length >= 2,
    staleTime: 5000
  });
};

export const useSearchSuggestions = (query: string) => {
  return useQuery({
    queryKey: ['search-suggestions', query],
    queryFn: async (): Promise<SearchSuggestion[]> => {
      if (!query || query.length < 2) return [];

      const platformPromise = apiClient.get('/analytics/search/suggestions', {
        params: { q: query }
      }).catch(() => ({ data: { suggestions: [] } }));

      const commercePromise = commerceClient.get('/search/suggestions', {
        params: { q: query },
      }).catch(() => ({ data: { suggestions: [] } }));

      const [platformRes, commerceRes] = await Promise.all([platformPromise, commercePromise]);

      return [
        ...(platformRes.data?.suggestions || []),
        ...(commerceRes.data?.suggestions || [])
      ].slice(0, 10);
    },
    enabled: query.length >= 2,
    staleTime: 60000
  });
};
