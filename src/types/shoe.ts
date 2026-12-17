export type ShoeCategory = 'Sneakers' | 'Runners' | 'Boots' | 'Luxury' | 'Archive';

export type FitNote = 'True to size' | 'Runs half size small' | 'Runs half size large';

export interface ShoeItem {
  id: string;
  brand: string;
  model: string;
  colorway: string;
  category: ShoeCategory;
  releaseYear: number;
  price: number;
  image: string; // e.g., "/shoes/nike-vomero-chrome.png"
  accentColor: string; // hex color extracted/chosen to match the shoe's highlight
  sizes: string[]; // e.g., ["US 8", "US 8.5", "US 9", "US 9.5", "US 10", "US 11"]
  materials: string[];
  story: string;
  badge?: 'GRAIL' | 'LIMITED' | 'ARCHIVE' | 'NEW DROP';
  sku?: string; // stock-keeping unit, e.g. "DJ6188-100"
  fitNote?: FitNote; // fit guidance
  soldOut?: boolean; // true if the sneaker is sold out
}

export interface BagItem {
  shoe: ShoeItem;
  size: string;
  quantity: number;
}
