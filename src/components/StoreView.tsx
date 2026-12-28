import React, { useMemo, useState } from 'react';
import { Check, Heart, Plus, Search, Star } from 'lucide-react';
import { PRODUCTS } from '../data/products';
import type { CartItem, Category, Product } from '../types/shop';
import { ProductVisual } from './ProductVisual';

interface StoreViewProps {
  cart: CartItem[];
  isEffectivelyOnline: boolean;
  onAddToCart: (product: Product, variantName: string) => void;
}

const CATEGORIES: Array<'All' | Category> = ['All', 'Electronics', 'Accessories', 'Essentials'];
type SortMode = 'featured' | 'price-asc' | 'price-desc' | 'rating';

const CATEGORY_ACCENT: Record<Category, string> = {
  Electronics: 'text-indigo-700',
  Accessories: 'text-amber-700',
  Essentials: 'text-emerald-700',
};

export const StoreView: React.FC<StoreViewProps> = ({
  cart,
  isEffectivelyOnline,
  onAddToCart,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | Category>('All');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [justAddedId, setJustAddedId] = useState<number | null>(null);
  const [selectedVariants, setSelectedVariants] = useState<Record<number, number>>({});
  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      const saved = localStorage.getItem('synccart_wishlist');
      return saved ? (JSON.parse(saved) as number[]) : [];
    } catch {
      return [];
    }
  });

  const cartQtyMap = useMemo(() => {
    const map = new Map<number, number>();
    for (const item of cart) {
      map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
    }
    return map;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => {
      const catOk = selectedCategory === 'All' || p.category === selectedCategory;
      const savedOk = !showSavedOnly || wishlist.includes(p.id);
      const textOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && savedOk && textOk;
    });

    if (sortMode === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortMode === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortMode === 'rating') return [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [selectedCategory, showSavedOnly, wishlist, searchQuery, sortMode]);

  const toggleWishlist = (productId: number) => {
    setWishlist((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        localStorage.setItem('synccart_wishlist', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleAdd = (product: Product, variantName: string) => {
    onAddToCart(product, variantName);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 900);
  };

  return (
    <div className="space-y-8">
      {/* SyncCart Hero Banner */}
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#1E1B4B] via-[#312E81] to-[#1D4ED8] text-white p-7 sm:p-10 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-sky-400/20 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-24 -bottom-16 h-48 w-48 rounded-full bg-emerald-400/20 blur-2xl"
        />

        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              SyncCart
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-indigo-100 leading-relaxed">
              Shop electronics, desk accessories, and daily essentials anytime — instant local
              shopping offline with fast WebAssembly sync when you reconnect.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setShowSavedOnly(false);
                  document.getElementById('catalog-grid')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-indigo-950 hover:bg-indigo-50 transition-colors cursor-pointer"
              >
                Shop Collection
              </button>
              <span className="text-xs text-indigo-200">
                Free delivery · {isEffectivelyOnline ? 'Online & synced' : 'Offline mode active'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowSavedOnly(false);
                setSelectedCategory('Electronics');
              }}
              className="rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm px-4 py-3 text-left transition-colors cursor-pointer"
            >
              <div className="text-xl font-bold tabular-nums">3</div>
              <div className="text-xs text-indigo-100 mt-0.5">Electronics</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSavedOnly(false);
                setSelectedCategory('Accessories');
              }}
              className="rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm px-4 py-3 text-left transition-colors cursor-pointer"
            >
              <div className="text-xl font-bold tabular-nums">3</div>
              <div className="text-xs text-amber-200 mt-0.5">Accessories</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSavedOnly(false);
                setSelectedCategory('Essentials');
              }}
              className="rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm px-4 py-3 text-left transition-colors cursor-pointer"
            >
              <div className="text-xl font-bold tabular-nums">3</div>
              <div className="text-xs text-emerald-200 mt-0.5">Essentials</div>
            </button>
          </div>
        </div>
      </section>

      {/* Filter, Wishlist, Sort & Search Toolbar */}
      <div id="catalog-grid" className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setShowSavedOnly(false);
                  setSelectedCategory(cat);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !showSavedOnly && selectedCategory === cat
                    ? 'bg-white text-indigo-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowSavedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              showSavedOnly
                ? 'border-rose-300 bg-rose-50 text-rose-700'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${showSavedOnly ? 'fill-rose-500 text-rose-500' : ''}`} />
            Saved ({wishlist.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            aria-label="Sort products"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, brands..."
              aria-label="Search products"
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          {showSavedOnly
            ? 'No saved items yet. Tap the heart icon on any product to save it here.'
            : `No products match “${searchQuery}”. Clear the search box to view all 9 items.`}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => {
            const inCart = cartQtyMap.get(product.id) ?? 0;
            const added = justAddedId === product.id;
            const isSaved = wishlist.includes(product.id);
            const activeVariantIdx = selectedVariants[product.id] ?? 0;
            const activeVariant = product.variants[activeVariantIdx] ?? product.variants[0];
            const discountPct = Math.round(((product.mrp - product.price) / product.mrp) * 100);

            return (
              <article
                key={product.id}
                className="group relative flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              >
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={isSaved ? `Remove ${product.name} from saved` : `Save ${product.name}`}
                  className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      isSaved ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
                    }`}
                  />
                </button>

                <ProductVisual
                  iconKey={product.iconKey}
                  category={product.category}
                  tintHex={activeVariant.hex}
                />

                <div className="flex flex-col flex-1 p-5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-semibold ${CATEGORY_ACCENT[product.category]}`}>
                      {product.brand} · {product.category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {product.rating.toFixed(1)}
                      <span className="text-slate-400 font-normal">
                        ({product.reviews.toLocaleString('en-IN')})
                      </span>
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-lg font-semibold text-slate-900 leading-snug">
                    {product.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed flex-1">
                    {product.shortDesc}
                  </p>

                  {/* Color Swatch Selector */}
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">Color:</span>
                    <div className="flex items-center gap-1.5">
                      {product.variants.map((variant, idx) => (
                        <button
                          key={variant.name}
                          type="button"
                          onClick={() =>
                            setSelectedVariants((prev) => ({ ...prev, [product.id]: idx }))
                          }
                          title={variant.name}
                          aria-label={`Select ${variant.name}`}
                          className={`w-4.5 h-4.5 rounded-full border-2 transition-transform cursor-pointer ${
                            idx === activeVariantIdx
                              ? 'border-indigo-600 scale-110'
                              : 'border-white ring-1 ring-slate-300'
                          }`}
                          style={{ backgroundColor: variant.hex }}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] text-slate-600 truncate">
                      {activeVariant.name}
                    </span>
                  </div>

                  {/* Price & Action */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-end justify-between gap-3">
                    <div className="tabular-nums">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-bold text-slate-900">
                          ₹{product.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-slate-400 line-through">
                          ₹{product.mrp.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs font-semibold text-emerald-700">
                          {discountPct}% off
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {product.deliveryText}
                        {inCart > 0 ? ` · ${inCart} in cart` : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAdd(product, activeVariant.name)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        added
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {added ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Added
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          Add to Cart
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
