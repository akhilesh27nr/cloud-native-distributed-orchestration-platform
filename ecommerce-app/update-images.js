const fs = require('fs');
const path = require('path');

const productsFile = path.join(__dirname, 'frontend/src/data/products.json');
let products = JSON.parse(fs.readFileSync(productsFile, 'utf8'));

async function updateImages() {
  console.log('Fetching real product images from DummyJSON API...');
  const res = await fetch('https://dummyjson.com/products?limit=200');
  const data = await res.json();
  
  // Categorize DummyJSON images to our categories
  const categoryMap = {
    'Mobiles': ['smartphones', 'tablets', 'mobile-accessories'],
    'Electronics': ['laptops'],
    'Fashion': ['mens-shirts', 'womens-dresses', 'womens-shoes', 'mens-shoes', 'mens-watches', 'womens-watches', 'womens-bags', 'sunglasses'],
    'Home': ['furniture', 'home-decoration', 'kitchen-accessories'],
    'Beauty': ['beauty', 'skin-care', 'fragrances']
  };

  const imagesByCategory = {
    'Mobiles': [],
    'Electronics': [],
    'Fashion': [],
    'Home': [],
    'Beauty': []
  };

  // Extract images
  data.products.forEach(p => {
    let matchedCat = 'Electronics'; // fallback
    for (const [cat, dummyCats] of Object.entries(categoryMap)) {
      if (dummyCats.includes(p.category)) {
        matchedCat = cat;
        break;
      }
    }
    if (p.thumbnail) {
      imagesByCategory[matchedCat].push(p.images && p.images.length > 0 ? p.images : [p.thumbnail]);
    }
  });

  // Assign to our products
  products.forEach((p, i) => {
    const catImages = imagesByCategory[p.category];
    // Use modulo to safely wrap around if we have fewer images than products
    const selectedImages = catImages[i % catImages.length];
    
    // Ensure we have at least an array of images
    if (selectedImages && selectedImages.length > 0) {
      // Create a 3-image array (pad with the first image if needed)
      p.images = [
        selectedImages[0], 
        selectedImages[1] || selectedImages[0], 
        selectedImages[2] || selectedImages[0]
      ];
    }
  });

  fs.writeFileSync(productsFile, JSON.stringify(products, null, 2));
  console.log('Successfully updated product images with incredibly fast DummyJSON CDN images!');
}

updateImages().catch(console.error);
