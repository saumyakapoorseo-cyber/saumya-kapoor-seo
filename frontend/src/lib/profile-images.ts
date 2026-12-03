const localProfileSlugs = new Set([
  "saumya-kapoor-71d3f9",
  "priya-sharma",
  "ananya-reddy",
  "kavya-nair",
  "meera-iyer",
  "sneha-patel",
  "divya-krishnan",
  "pooja-singh",
  "ritika-gupta",
  "nisha-menon",
  "aishwarya-rao",
  "isha-verma",
  "neha-joshi",
  "sanjana-das",
  "tanvi-kulkarni",
  "shreya-kapoor",
  "harini-suresh",
  "rhea-fernandes",
  "sakshi-mishra",
  "lavanya-gowda",
  "madhuri-shetty",
]);

export function getProfileImage(slug: string, media: string[] = []): string | null {
  return media[0] || (localProfileSlugs.has(slug) ? `/profiles/${slug}.webp` : null);
}

export function getProfileImages(slug: string, media: string[] = []): string[] {
  const localImage = getProfileImage(slug, media);
  if (!localImage) return [];
  return media.length ? media : [localImage];
}
