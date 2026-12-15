const fs = require('fs');
const path = require('path');

const generateProducts = () => {
  const products = [];
  const categories = ['Mobiles', 'Electronics', 'Fashion', 'Home', 'Beauty'];
  const brands = ['Apple', 'Samsung', 'Sony', 'Nike', 'Adidas', 'LG', 'Philips', 'Puma', 'L\'Oreal', 'Nivea'];
  
  let idCounter = 1;
  
  for (let c = 0; c < categories.length; c++) {
    for (let i = 1; i <= 24; i++) { // 5 * 24 = 120 products
      const category = categories[c];
      const brand = brands[Math.floor(Math.random() * brands.length)];
      const originalPrice = Math.floor(Math.random() * 50000) + 500;
      const discountPercentage = Math.floor(Math.random() * 50);
      const price = Math.floor(originalPrice - (originalPrice * discountPercentage) / 100);
      
      products.push({
        id: `prod_${idCounter}`,
        slug: `${brand.toLowerCase()}-${category.toLowerCase()}-item-${i}`,
        name: `${brand} Premium ${category} Item ${i}`,
        brand: brand,
        category: category,
        subcategory: `${category} Accessories`,
        shortDescription: `A premium ${category.toLowerCase()} item by ${brand}.`,
        fullDescription: `This is a highly detailed description for the ${brand} Premium ${category} Item ${i}. It features the latest technology and premium build quality.`,
        highlights: ['High Quality', '1 Year Warranty', 'Durable'],
        specifications: {
          'Color': 'Black',
          'Weight': '500g'
        },
        images: [
          `https://placehold.co/600x600/1e293b/fff?text=${category}+${i}`,
          `https://placehold.co/600x600/334155/fff?text=${category}+Alt`
        ],
        price: price,
        originalPrice: originalPrice,
        discountPercentage: discountPercentage,
        rating: (Math.random() * 2 + 3).toFixed(1),
        reviewCount: Math.floor(Math.random() * 1000),
        stock: Math.floor(Math.random() * 100),
        seller: `TopSeller_${Math.floor(Math.random() * 5)}`,
        deliveryEstimate: '2-3 Business Days',
        variants: [],
        colors: ['Black', 'White', 'Blue'],
        sizes: ['S', 'M', 'L'],
        badges: discountPercentage > 30 ? ['Great Deal'] : [],
        featured: Math.random() > 0.8,
        trending: Math.random() > 0.8,
        bestSeller: Math.random() > 0.9,
        newArrival: Math.random() > 0.7,
        sponsored: Math.random() > 0.9
      });
      idCounter++;
    }
  }
  return products;
};

const products = generateProducts();
const dataDir = path.join(__dirname, '../ecommerce-app/frontend/src/data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

fs.writeFileSync(path.join(dataDir, 'products.json'), JSON.stringify(products, null, 2));

const categories = [
  { id: 'cat_1', slug: 'mobiles', name: 'Mobiles', icon: 'smartphone', image: '', subcategories: ['Smartphones', 'Accessories'] },
  { id: 'cat_2', slug: 'electronics', name: 'Electronics', icon: 'tv', image: '', subcategories: ['Laptops', 'Cameras'] },
  { id: 'cat_3', slug: 'fashion', name: 'Fashion', icon: 'shirt', image: '', subcategories: ['Men', 'Women'] },
  { id: 'cat_4', slug: 'home', name: 'Home', icon: 'home', image: '', subcategories: ['Furniture', 'Decor'] },
  { id: 'cat_5', slug: 'beauty', name: 'Beauty', icon: 'smile', image: '', subcategories: ['Makeup', 'Skincare'] }
];
fs.writeFileSync(path.join(dataDir, 'categories.json'), JSON.stringify(categories, null, 2));

console.log('Mock data generated successfully in src/data/');
