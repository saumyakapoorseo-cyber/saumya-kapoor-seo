import { Location } from "../models/Location";

const DEFAULT_LOCATIONS = [
  ["Banaswadi", "banaswadi"],
  ["Brigade Road", "brigade-road"],
  ["BTM Layout", "btm"],
  ["Electronic City", "electronic-city"],
  ["Hebbal", "hebbal"],
  ["HSR Layout", "hsr-layout"],
  ["Indiranagar", "indiranagar"],
  ["Jayanagar", "jayanagar"],
  ["JP Nagar", "jp-nagar"],
  ["Koramangala", "koramanagala"],
  ["KR Puram", "kr-puram"],
  ["Majestic", "majestic"],
  ["Malleshwaram", "malleshwaram"],
  ["Marathahalli", "marathahalli"],
  ["MG Road", "mg-road"],
  ["RR Nagar", "rr-nagar"],
  ["Shivajinagar", "shivajinagar"],
  ["Vijayanagar", "vijayanagar"],
  ["Whitefield", "whitefield"],
  ["Yeshwantpur", "yeshwantpur"],
] as const;

let seedPromise: Promise<void> | null = null;

/** Create the initial Bengaluru locality pages once without overwriting existing values. */
export function seedDefaultLocations(): Promise<void> {
  if (!seedPromise) {
    seedPromise = Promise.all(DEFAULT_LOCATIONS.map(async ([city, slug]) => {
      try {
        await Location.updateOne(
          { slug },
          { $setOnInsert: { city, slug, state: "Karnataka", country: "India", isActive: true } },
          { upsert: true },
        );
      } catch (error) {
        // Concurrent serverless cold starts can race on the unique slug index.
        if ((error as { code?: number })?.code !== 11000) throw error;
      }
    })).then(() => undefined).catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}
