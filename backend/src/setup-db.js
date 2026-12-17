import "dotenv/config";
import { connectToDatabase, closeDatabase } from "./db.js";

const properties = [
  { slug: "skyline-residences", title: "Skyline Residences", location: "Kokapet", type: "Apartment", bedrooms: "3 BHK", mode: "Buy", price: 14500000, priceLabel: "₹1.45 Cr", image: "photo-one", photos: "01 / 08" },
  { slug: "courtyard-villas", title: "The Courtyard Villas", location: "Narsingi", type: "Villa", bedrooms: "4 BHK", mode: "Buy", price: 28000000, priceLabel: "₹2.80 Cr", image: "photo-two", photos: "01 / 12" },
  { slug: "palm-grove-villas", title: "Palm Grove Villas", location: "Tellapur", type: "Villa", bedrooms: "4 BHK", mode: "Buy", price: 22500000, priceLabel: "₹2.25 Cr", image: "photo-four", photos: "01 / 10" },
  { slug: "urban-square", title: "Urban Square", location: "Hitec City", type: "Apartment", bedrooms: "3 BHK", mode: "Buy", price: 18200000, priceLabel: "₹1.82 Cr", image: "photo-five", photos: "01 / 09" },
  { slug: "greenwood-estate", title: "Greenwood Estate", location: "Gachibowli", type: "Villa", bedrooms: "5 BHK", mode: "Buy", price: 34000000, priceLabel: "₹3.40 Cr", image: "photo-six", photos: "01 / 11" },
  { slug: "maple-residency", title: "Maple Residency", location: "Kondapur", type: "Apartment", bedrooms: "2 BHK", mode: "Buy", price: 9800000, priceLabel: "₹98 L", image: "photo-three", photos: "01 / 07" },
  { slug: "olive-park-living", title: "Olive Park Living", location: "Kondapur", type: "Apartment", bedrooms: "2 BHK", mode: "Rent", price: 38000, priceLabel: "₹38,000", image: "photo-three", photos: "01 / 06" },
  { slug: "horizon-heights", title: "Horizon Heights", location: "Hitec City", type: "Apartment", bedrooms: "3 BHK", mode: "Rent", price: 52000, priceLabel: "₹52,000", image: "photo-four", photos: "01 / 10" },
  { slug: "lakeview-residences", title: "Lakeview Residences", location: "Financial District", type: "Apartment", bedrooms: "3 BHK", mode: "Rent", price: 68000, priceLabel: "₹68,000", image: "photo-five", photos: "01 / 08" },
  { slug: "garden-villa", title: "The Garden Villa", location: "Gachibowli", type: "Villa", bedrooms: "4 BHK", mode: "Rent", price: 95000, priceLabel: "₹95,000", image: "photo-six", photos: "01 / 14" }
];

try {
  const db = await connectToDatabase();
  await Promise.all([
    db.collection("properties").createIndex({ slug: 1 }, { unique: true }),
    db.collection("properties").createIndex({ isActive: 1, mode: 1 }),
    db.collection("newsletter_subscribers").createIndex({ email: 1 }, { unique: true }),
    db.collection("owner_listings").createIndex({ reference: 1 }, { unique: true }),
    db.collection("enquiries").createIndex({ createdAt: -1 }),
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("auth_sessions").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("auth_sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("organization_members").createIndex({ email: 1 }, { unique: true })
  ]);
  await db.collection("properties").bulkWrite(properties.map(property => ({
    updateOne: {
      filter: { slug: property.slug },
      update: { $setOnInsert: { ...property, isActive: true, createdAt: new Date() } },
      upsert: true
    }
  })));
  console.log("MongoDB indexes and sample property records are ready.");
} catch (error) {
  console.error("MongoDB setup failed:", error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
