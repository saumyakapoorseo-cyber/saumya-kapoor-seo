const locationImages: Record<string, string> = {
  banaswadi: "/locations/banaswadi.webp",
  "brigade-road": "/locations/brigade-road.webp",
  btm: "/locations/btm.webp",
  "electronic-city": "/locations/electronic-city.webp",
  hebbal: "/locations/hebbal.webp",
  "hsr-layout": "/locations/hsr-layout.webp",
  indiranagar: "/locations/indiranagar.webp",
  jayanagar: "/locations/jayanagar.webp",
  "jp-nagar": "/locations/jp-nagar.webp",
  koramanagala: "/locations/koramanagala.webp",
  "kr-puram": "/locations/kr-puram.webp",
  majestic: "/locations/majestic.webp",
  malleshwaram: "/locations/malleshwaram.webp",
  marathahalli: "/locations/marathahalli.webp",
  "mg-road": "/locations/mg-road.webp",
  "rr-nagar": "/locations/rr-nagar.webp",
  shivajinagar: "/locations/shivajinagar.webp",
  vijayanagar: "/locations/vijayanagar.webp",
  whitefield: "/locations/whitefield.webp",
  yeshwantpur: "/locations/yeshwantpur.webp",
};

export function getLocationImage(slug: string): string | undefined {
  return locationImages[slug];
}
