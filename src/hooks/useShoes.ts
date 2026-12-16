import { useState, useEffect, useCallback } from 'react';
import { fetchCatalogShoes } from '@/services/shoeService';
import { SHOES as LOCAL_SHOES, BRANDS as LOCAL_BRANDS, CATEGORIES as LOCAL_CATEGORIES } from '@/data/shoes';
import type { ShoeItem, ShoeCategory } from '@/types/shoe';

interface UseShoesReturn {
  shoes: ShoeItem[];
  brands: string[];
  categories: ShoeCategory[];
  loading: boolean;
  isLiveBackend: boolean;
  refreshShoes: () => Promise<void>;
}

/**
 * React hook providing a unified catalog source.
 * Loads from Supabase if available, otherwise falls back to local data.
 */
export function useShoes(): UseShoesReturn {
  const [shoes, setShoes] = useState<ShoeItem[]>(LOCAL_SHOES);
  const [brands, setBrands] = useState<string[]>(LOCAL_BRANDS);
  const [categories, setCategories] = useState<ShoeCategory[]>(LOCAL_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [isLiveBackend, setIsLiveBackend] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const fetchedShoes = await fetchCatalogShoes();
      setShoes(fetchedShoes);
      setBrands(Array.from(new Set(fetchedShoes.map(s => s.brand))).sort());
      setCategories(Array.from(new Set(fetchedShoes.map(s => s.category))) as ShoeCategory[]);
      // Detect if we're using live backend (Supabase returned data different from local fallback)
      setIsLiveBackend(fetchedShoes.length > 0 && !arraysEqual(fetchedShoes, LOCAL_SHOES));
    } catch (err) {
      console.error('[useShoes] Failed to load catalog:', err);
      // Ultimate fallback
      setShoes(LOCAL_SHOES);
      setBrands(LOCAL_BRANDS);
      setCategories(LOCAL_CATEGORIES);
      setIsLiveBackend(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  return {
    shoes,
    brands,
    categories,
    loading,
    isLiveBackend,
    refreshShoes: loadCatalog,
  };
}

function arraysEqual<T>(a: T[], b: T[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((val, i) => val === b[i]);
}