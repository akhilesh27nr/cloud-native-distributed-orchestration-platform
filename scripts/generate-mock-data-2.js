const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '../ecommerce-app/frontend/src/data');

const brands = ['Apple', 'Samsung', 'Sony', 'Nike', 'Adidas', 'LG', 'Philips', 'Puma', 'L\'Oreal', 'Nivea', 'Dell', 'HP', 'Lenovo', 'Asus', 'Acer', 'Bose', 'JBL', 'Canon', 'Nikon', 'Panasonic', 'Casio', 'Fossil', 'Titan', 'Fastrack', 'Wildcraft'];
const brandsData = brands.map((b, i) => ({ id: `brand_${i}`, name: b }));
fs.writeFileSync(path.join(dataDir, 'brands.json'), JSON.stringify(brandsData, null, 2));

const sellers = Array.from({length: 10}, (_, i) => ({ id: `seller_${i}`, name: `TopSeller_${i}`, rating: (Math.random() * 2 + 3).toFixed(1) }));
fs.writeFileSync(path.join(dataDir, 'sellers.json'), JSON.stringify(sellers, null, 2));

const coupons = [
  { code: 'WELCOME50', discount: 50, type: 'fixed', minOrder: 500, description: '₹50 off on your first order' },
  { code: 'SAVE20', discount: 20, type: 'percentage', minOrder: 1000, description: '20% off up to ₹500' }
];
fs.writeFileSync(path.join(dataDir, 'coupons.json'), JSON.stringify(coupons, null, 2));

const offers = [
  { id: 'off_1', title: 'HDFC Bank Offer', description: '10% Instant Discount on HDFC Credit Cards' },
  { id: 'off_2', title: 'Exchange Offer', description: 'Up to ₹10,000 off on Exchange' }
];
fs.writeFileSync(path.join(dataDir, 'offers.json'), JSON.stringify(offers, null, 2));

const reviews = Array.from({length: 30}, (_, i) => ({
  id: `rev_${i}`,
  productId: `prod_${Math.floor(Math.random() * 120) + 1}`,
  user: `User ${i}`,
  rating: Math.floor(Math.random() * 5) + 1,
  title: 'Great product',
  comment: 'This product is exactly as described. Very happy with the purchase.',
  date: new Date().toISOString()
}));
fs.writeFileSync(path.join(dataDir, 'reviews.json'), JSON.stringify(reviews, null, 2));

console.log('Extra mock data generated successfully in src/data/');
