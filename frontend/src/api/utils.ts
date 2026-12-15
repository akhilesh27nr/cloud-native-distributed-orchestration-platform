export function extractData<T>(response: any): T {
  if (response?.data?.content !== undefined) {
    return response.data.content as T;
  }
  if (response?.data?.items !== undefined) {
    return response.data.items as T;
  }
  if (response?.data !== undefined) {
    return response.data as T;
  }
  return response as T;
}

export function extractItems<T>(response: any): T[] {
  const data = extractData<T[] | { items?: T[], content?: T[] }>(response);
  if (Array.isArray(data)) {
    return data;
  }
  if (data && typeof data === 'object') {
    if (Array.isArray((data as any).items)) return (data as any).items;
    if (Array.isArray((data as any).content)) return (data as any).content;
  }
  return [];
}

export interface PaginationMeta {
  totalItems: number;
  totalPages: number;
  page?: number;
  size?: number;
}

export function extractPagination(response: any): PaginationMeta {
  const data = response?.data || response;
  return {
    totalItems: data.totalElements ?? data.totalItems ?? 0,
    totalPages: data.totalPages ?? 0,
    page: data.page ?? data.number ?? 0,
    size: data.size ?? 20,
  };
}

export function extractError(error: any): string {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.message) {
    return error.message;
  }
  return 'An unexpected error occurred';
}
