const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://umeshmeena2571_db_user:Umesh2892026@bmc.fwxeg1r.mongodb.net/bmc_dairy?retryWrites=true&w=majority";

// Vercel Serverless ke liye cached MongoDB connection
let isConnected = false;
async function connectDB() {
  if (isConnected && mongoose.connection.readyState === 1) return;
  await mongoose.connect(MONGO_URI, {
    serverSelectionTimeoutMS: 8000
  });
  isConnected = true;
}

// Har API request se pehle DB connection sunishchit karein
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("MongoDB Error:", err.message);
    res.status(500).json({ error: "Database connection failed: " + err.message });
  }
});

const SamitiSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  phone: { type: String, required: true }
});
const Samiti = mongoose.models.Samiti || mongoose.model("Samiti", SamitiSchema);

const RateSettingSchema = new mongoose.Schema({
  key: { type: String, default: "main_rate" },
  fatRate: { type: Number, default: 925 },
  bonus: { type: Number, default: 2.00 }
});
const RateSetting = mongoose.models.RateSetting || mongoose.model("RateSetting", RateSettingSchema);

const MilkEntrySchema = new mongoose.Schema({
  sheetDate: String,
  actualDate: String,
  shift: String,
  samitiCode: String,
  samitiName: String,
  phone: String,
  kg: Number,
  ltr: Number,
  clr: Number,
  fat: Number,
  snf: Number,
  kiloFat: Number,
  kiloSnf: Number,
  ratePerLtr: Number,
  amount: Number,
  createdAt: { type: Date, default: Date.now }
});
const MilkEntry = mongoose.models.MilkEntry || mongoose.model("MilkEntry", MilkEntrySchema);

const BmcDailySchema = new mongoose.Schema({
  sheetDate: { type: String, required: true, unique: true },
  ownEveLtr: Number, ownEveFat: Number, ownEveSnf: Number, ownEveClr: Number,
  ownMornLtr: Number, ownMornFat: Number, ownMornSnf: Number, ownMornClr: Number,
  tankLtr: Number, tankClr: Number, tankFat: Number, tankSnf: Number
});
const BmcDaily = mongoose.models.BmcDaily || mongoose.model("BmcDaily", BmcDailySchema);

app.get("/api/samitis", async (req, res) => {
  try {
    const list = await Samiti.find().sort({ code: 1 });
    res.json(list);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/samitis", async (req, res) => {
  try {
    const { code, name, phone } = req.body;
    const updated = await Samiti.findOneAndUpdate(
      { code },
      { code, name, phone },
      { upsert: true, new: true }
    );
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/samitis/:code", async (req, res) => {
  try {
    await Samiti.deleteOne({ code: req.params.code });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/rates", async (req, res) => {
  try {
    let settings = await RateSetting.findOne({ key: "main_rate" });
    if (!settings) {
      settings = await RateSetting.create({ key: "main_rate", fatRate: 925, bonus: 2.00 });
    }
    res.json(settings);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/rates", async (req, res) => {
  try {
    const { fatRate, bonus } = req.body;
    const updated = await RateSetting.findOneAndUpdate(
      { key: "main_rate" },
      { fatRate, bonus },
      { upsert: true, new: true }
    );
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/entries", async (req, res) => {
  try {
    const { sheetDate } = req.query;
    const filter = sheetDate ? { sheetDate } : {};
    const entries = await MilkEntry.find(filter).sort({ createdAt: 1 });
    res.json(entries);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/entries", async (req, res) => {
  try {
    const { sheetDate, shift, samitiCode } = req.body;
    const entry = await MilkEntry.findOneAndUpdate(
      { sheetDate, shift, samitiCode },
      req.body,
      { upsert: true, new: true }
    );
    res.json(entry);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/entries/:id", async (req, res) => {
  try {
    await MilkEntry.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/bmc-daily/:sheetDate", async (req, res) => {
  try {
    const record = await BmcDaily.findOne({ sheetDate: req.params.sheetDate });
    res.json(record || null);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/bmc-daily", async (req, res) => {
  try {
    const { sheetDate } = req.body;
    const updated = await BmcDaily.findOneAndUpdate(
      { sheetDate },
      req.body,
      { upsert: true, new: true }
    );
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}
module.exports = app;