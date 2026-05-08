import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface UsePaginatedDataOptions {
  tableName: string;
  pageSize?: number;
  filters?: Record<string, any>;
  orderBy?: { column: string; ascending?: boolean };
}

export const usePaginatedData = <T = any>({
  tableName,
  pageSize = 50,
  filters,
  orderBy = { column: 'created_at', ascending: false }
}: UsePaginatedDataOptions) => {
  const [data, setData] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    
    setLoading(true);
    setError(null);

    try {
      let query: any = supabase
        .from(tableName as any)
        .select('*')
        .range(page * pageSize, (page + 1) * pageSize - 1)
        .order(orderBy.column, { ascending: orderBy.ascending ?? false });

      // Apply filters
      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            query = query.eq(key, value);
          }
        });
      }

      const { data: newData, error: queryError } = await query;

      if (queryError) throw queryError;

      if (newData && newData.length < pageSize) {
        setHasMore(false);
      }

      setData(prev => [...prev, ...(newData as T[] || [])]);
      setPage(p => p + 1);
    } catch (err) {
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, [tableName, page, pageSize, filters, orderBy, loading, hasMore]);

  const reset = useCallback(() => {
    setData([]);
    setPage(0);
    setHasMore(true);
    setError(null);
  }, []);

  return {
    data,
    loadMore,
    hasMore,
    loading,
    error,
    reset
  };
};
