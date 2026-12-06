export const config = {
  whatsapp: (import.meta.env.VITE_WHATSAPP_PHONE || '254110513073').replace(/\D/g, ''),
  email: import.meta.env.VITE_BUSINESS_EMAIL || 'imbalajoy@gmail.com',
  phone: import.meta.env.VITE_BUSINESS_PHONE || '+254110513073',
  hours: import.meta.env.VITE_BUSINESS_HOURS || 'Add business opening hours',
  address: import.meta.env.VITE_BUSINESS_ADDRESS || 'Kitale, Kenya',
  mapQuery: import.meta.env.VITE_BUSINESS_MAP_QUERY || 'Kitale, Kenya',
  instagram: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/j0ey_ab.by/',
  slogan: 'WHERE ELEGANCE MEETS CONFIDENCE.',
};

export const categories = [
  "Men's Wear", "Women's Wear", "Children's Fashion", 'Dresses', 'Shirts & Tops',
  'Trousers & Jeans', 'Shoes', 'Handbags & Accessories', 'Fashion Collections',
];

export const colourOptions = [
  { name: 'Black', hex: '#25231f' },
  { name: 'White', hex: '#ffffff' },
  { name: 'Blue', hex: '#3478a8' },
  { name: 'Navy Blue', hex: '#243653' },
  { name: 'Light Blue', hex: '#8ec5e5' },
  { name: 'Green', hex: '#54865a' },
  { name: 'Dark Green', hex: '#244c39' },
  { name: 'Red', hex: '#c83e3e' },
  { name: 'Pink', hex: '#e899ad' },
  { name: 'Yellow', hex: '#f0ce51' },
  { name: 'Orange', hex: '#e9873c' },
  { name: 'Purple', hex: '#8055a7' },
  { name: 'Brown', hex: '#80593d' },
  { name: 'Grey', hex: '#969696' },
  { name: 'Beige', hex: '#d7c5a5' },
  { name: 'Cream', hex: '#f1ead8' },
  { name: 'Maroon', hex: '#742d42' },
];

const legacyColourHex = {
  ivory: '#f5f0e6',
  sand: '#d6c1a1',
  stone: '#a8a39a',
  charcoal: '#3e3e3e',
  navy: '#243653',
  tan: '#c49a6c',
  rose: '#d89aa6',
  olive: '#777b3b',
  neutral: '#d9cebc',
};

export function colourHex(name) {
  const normalized = name.trim().toLowerCase();
  return colourOptions.find((option) => option.name.toLowerCase() === normalized)?.hex || legacyColourHex[normalized] || '#d6d0c6';
}

export const gallery = [
  { title: 'Modern tailoring', category: "Men's fashion", image: 'photo-1617137968427-85924c800a22' },
  { title: 'Everyday elegance', category: "Women's fashion", image: 'photo-1483985988355-763728e1935b' },
  { title: 'Off-duty, elevated', category: 'Casual outfits', image: 'photo-1529139574466-a303027c1d8b' },
  { title: 'A moment in black', category: 'Dresses', image: 'photo-1595777457583-95e059d581b8' },
  { title: 'The finishing touch', category: 'Accessories', image: 'photo-1584917865442-de89df76afd3' },
  { title: 'The new season', category: 'Fashion trends', image: 'photo-1485230895905-ec40ba36b9bc' },
  { title: 'Quiet confidence', category: 'Official wear', image: 'photo-1591047139829-d91aecb6caea' },
  { title: 'A softer silhouette', category: 'New arrivals', image: 'photo-1485230895905-ec40ba36b9bc' },
];
