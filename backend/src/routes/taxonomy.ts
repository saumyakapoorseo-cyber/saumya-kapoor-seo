import { Router } from "express";
import mongoose from "mongoose";
import { Category } from "../models/Category";
import { Location } from "../models/Location";
import { requireRole } from "../middleware/requireRole";
const router = Router();
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 150);
const validId = (v: unknown) => typeof v === "string" && mongoose.isValidObjectId(v);
const duplicate = (e: any) => e?.code === 11000;

// Public, read-only taxonomy feeds contain active values only.
router.get("/public/categories", async (_req, res) => res.json({ items: await Category.find({ isActive: true }).select("name slug description").sort({ sortOrder: 1, name: 1 }).lean() }));
router.get("/public/locations", async (_req, res) => res.json({ items: await Location.find({ isActive: true }).select("city state country slug").sort({ country: 1, state: 1, city: 1 }).lean() }));

router.get("/categories", requireRole("editor"), async (_req, res) => res.json({ items: await Category.find().sort({ sortOrder: 1, name: 1 }).lean() }));
router.post("/categories", requireRole("admin"), async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const sortOrder = Number(req.body?.sortOrder ?? 0);
  if (name.length < 2 || name.length > 80 || description.length > 500 || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) return res.status(400).json({ error: "Enter a valid category name, description and sort order" });
  try { const item = await Category.create({ name, slug: slugify(name), description, sortOrder }); return res.status(201).json({ item }); }
  catch (e) { if (duplicate(e)) return res.status(409).json({ error: "A category with this slug already exists" }); throw e; }
});
router.patch("/categories/:id", requireRole("admin"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid category ID" });
  const item = await Category.findById(req.params.id); if (!item) return res.status(404).json({ error: "Category not found" });
  const b = req.body || {};
  if (b.name !== undefined) { if (typeof b.name !== "string" || b.name.trim().length < 2 || b.name.trim().length > 80) return res.status(400).json({ error: "Category name must be 2–80 characters" }); item.name = b.name.trim(); item.slug = slugify(item.name); }
  if (b.description !== undefined) { if (typeof b.description !== "string" || b.description.trim().length > 500) return res.status(400).json({ error: "Description must be at most 500 characters" }); item.description = b.description.trim(); }
  if (b.isActive !== undefined) { if (typeof b.isActive !== "boolean") return res.status(400).json({ error: "isActive must be boolean" }); item.isActive = b.isActive; }
  if (b.sortOrder !== undefined) { if (!Number.isInteger(b.sortOrder) || b.sortOrder < 0 || b.sortOrder > 10000) return res.status(400).json({ error: "Invalid sort order" }); item.sortOrder = b.sortOrder; }
  try { await item.save(); res.json({ item }); } catch (e) { if (duplicate(e)) return res.status(409).json({ error: "A category with this slug already exists" }); throw e; }
});

router.get("/locations", requireRole("editor"), async (_req, res) => res.json({ items: await Location.find().sort({ country: 1, state: 1, city: 1 }).lean() }));
router.post("/locations", requireRole("admin"), async (req, res) => {
  const city = typeof req.body?.city === "string" ? req.body.city.trim() : "";
  const state = typeof req.body?.state === "string" ? req.body.state.trim() : "";
  const country = typeof req.body?.country === "string" ? req.body.country.trim() : "India";
  if (city.length < 2 || city.length > 80 || state.length < 2 || state.length > 80 || country.length < 2 || country.length > 80) return res.status(400).json({ error: "Enter valid city, state and country values" });
  const slug = [city, state, country].map(slugify).join("-");
  try { const item = await Location.create({ city, state, country, slug }); return res.status(201).json({ item }); }
  catch (e) { if (duplicate(e)) return res.status(409).json({ error: "This location already exists" }); throw e; }
});
router.patch("/locations/:id", requireRole("admin"), async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid location ID" });
  const item = await Location.findById(req.params.id); if (!item) return res.status(404).json({ error: "Location not found" });
  const b = req.body || {};
  for (const key of ["city", "state", "country"] as const) if (b[key] !== undefined) { if (typeof b[key] !== "string" || b[key].trim().length < 2 || b[key].trim().length > 80) return res.status(400).json({ error: `Invalid ${key}` }); item[key] = b[key].trim(); }
  if (b.isActive !== undefined) { if (typeof b.isActive !== "boolean") return res.status(400).json({ error: "isActive must be boolean" }); item.isActive = b.isActive; }
  item.slug = [item.city, item.state, item.country].map(slugify).join("-");
  try { await item.save(); res.json({ item }); } catch (e) { if (duplicate(e)) return res.status(409).json({ error: "This location already exists" }); throw e; }
});
export default router;
