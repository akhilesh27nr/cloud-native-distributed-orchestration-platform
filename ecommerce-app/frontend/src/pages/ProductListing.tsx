import React, { useState, useEffect } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { Product } from '../types';
import { ProductCard } from '../components/product/ProductCard';
import { Filter, ChevronDown, X } from 'lucide-react';
import { trackAnalytics, trackProductSearch } from '../utils/analytics';
import { useProducts } from '../hooks/useProducts';

export const ProductListing: React.FC = () => {
  const { slug } = useParams(); // For categories
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const query = searchParams.get('q')?.toLowerCase();

  const [products, setProducts] = useState<Product[]>([]);
  const [filtered, setFiltered] = useState<Product[]>([]);
  const [sort, setSort] = useState('relevance');

  const [maxPrice, setMaxPrice] = useState<number>(100000);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [minRating, setMinRating] = useState<number>(0);

  const { products: allProducts, loading } = useProducts();

  useEffect(() => {
    if (loading) return;

    const metadata = {
      appliedFilters: {
        maxPrice,
        selectedBrands,
        minRating,
      },
      sort,
      resultCount: filtered.length,
    };

    if (slug) {
      trackAnalytics('CATEGORY_VIEWED', 'CATEGORY', slug, metadata, { debounceMs: 1000, dedupKey: `category-view:${slug}` });
    } else if (query) {
      trackProductSearch(query, filtered.length, metadata.appliedFilters);
    } else {
      trackAnalytics('CATEGORY_VIEWED', 'CATEGORY', 'all', metadata, { debounceMs: 1000, dedupKey: 'category-view:all' });
    }
  }, [slug, query, filtered.length, sort, maxPrice, selectedBrands, minRating, loading]);
  useEffect(() => {
    let results = allProducts;
    if (slug) {
      results = results.filter(p => p.category.toLowerCase() === slug.toLowerCase());
    }
    if (query) {
      results = results.filter(p =>
        p.name.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    }
    setProducts(results);
  }, [allProducts, slug, query]);

  useEffect(() => {
    let results = [...products];

    // Apply Price Filter
    results = results.filter(p => p.price <= maxPrice);

    // Apply Brand Filter
    if (selectedBrands.length > 0) {
      results = results.filter(p => selectedBrands.includes(p.brand));
    }

    // Apply Rating Filter
    if (minRating > 0) {
      results = results.filter(p => Number(p.rating) >= minRating);
    }

    // Apply Sort
    if (sort === 'price-low') results.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') results.sort((a, b) => b.price - a.price);
    if (sort === 'rating') results.sort((a, b) => Number(b.rating) - Number(a.rating));
    if (sort === 'discount') results.sort((a, b) => b.discountPercentage - a.discountPercentage);

    setFiltered(results);
  }, [products, maxPrice, selectedBrands, minRating, sort]);

  const handleSort = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSort(e.target.value);
  };

  const toggleBrand = (brand: string) => {
    setSelectedBrands(prev => 
      prev.includes(brand) ? prev.filter(b => b !== brand) : [...prev, brand]
    );
  };

  const availableBrands = Array.from(new Set(products.map(p => p.brand))).slice(0, 8); // Show top 8 brands

  const clearFilters = () => {
    setMaxPrice(100000);
    setSelectedBrands([]);
    setMinRating(0);
  };

  return (
    <div className="product-listing container">
      <div className="breadcrumbs">
        Home &gt; {slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : query ? `Search: "${query}"` : 'Products'}
      </div>
      
      <div className="listing-layout" style={{ display: 'flex', gap: '30px', marginTop: '20px' }}>
        {/* Sidebar */}
        <aside className="filter-sidebar" style={{ width: '250px', flexShrink: 0 }}>
          <div className="filter-header" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <h3>Filters</h3>
            <button className="btn-icon" onClick={clearFilters}>Clear All</button>
          </div>
          <div className="filter-group" style={{ marginBottom: '20px' }}>
            <h4>Price Range: Up to ₹{maxPrice}</h4>
            <input 
              type="range" 
              min="0" 
              max="100000" 
              step="1000"
              value={maxPrice} 
              onChange={e => setMaxPrice(Number(e.target.value))} 
              style={{ width: '100%' }}
            />
          </div>
          <div className="filter-group" style={{ marginBottom: '20px' }}>
            <h4>Brand</h4>
            {availableBrands.map(brand => (
              <label key={brand} style={{ display: 'block', marginBottom: '8px', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={selectedBrands.includes(brand)}
                  onChange={() => toggleBrand(brand)}
                  style={{ marginRight: '8px' }}
                /> 
                {brand}
              </label>
            ))}
          </div>
          <div className="filter-group" style={{ marginBottom: '20px' }}>
            <h4>Customer Rating</h4>
            <label style={{ display: 'block', marginBottom: '8px', cursor: 'pointer' }}>
              <input type="radio" name="rating" checked={minRating === 4} onChange={() => setMinRating(4)} style={{ marginRight: '8px' }} /> 4★ & above
            </label>
            <label style={{ display: 'block', marginBottom: '8px', cursor: 'pointer' }}>
              <input type="radio" name="rating" checked={minRating === 3} onChange={() => setMinRating(3)} style={{ marginRight: '8px' }} /> 3★ & above
            </label>
            <label style={{ display: 'block', marginBottom: '8px', cursor: 'pointer' }}>
              <input type="radio" name="rating" checked={minRating === 0} onChange={() => setMinRating(0)} style={{ marginRight: '8px' }} /> Any Rating
            </label>
          </div>
        </aside>

        {/* Main Content */}
        <main className="listing-main" style={{ flex: 1 }}>
          <div className="listing-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
            <h2>{filtered.length} Products Found</h2>
            <div className="sort-box">
              <label>Sort By: </label>
              <select value={sort} onChange={handleSort} style={{ padding: '8px', borderRadius: '4px' }}>
                <option value="relevance">Relevance</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="rating">Customer Rating</option>
                <option value="discount">Highest Discount</option>
              </select>
            </div>
          </div>

          <div className="product-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px' }}>
            {filtered.map(p => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          
          {filtered.length === 0 && (
            <div className="empty-state" style={{ textAlign: 'center', padding: '50px 0' }}>
              <h3>No products found</h3>
              <p>Try adjusting your filters or search query.</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
