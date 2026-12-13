const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Yahan apna MongoDB Atlas Connection String dalein
const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://umeshmeena2571_db_user:0GTaBugbKlWHha6D@bmc.fwxeg1r.mongodb.net/bmc_dairy?retryWrites=true&w=majority";
mongoose.connect(MONGO_URI)
  .then(() => console.log("✅ MongoDB se safaltapoorvak connect ho gaya!"))
  .catch((err) => console.error("❌ MongoDB Connection Error:", err));

const SamitiSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  phone: { type: String, required: true }
});
const Samiti = mongoose.model("Samiti", SamitiSchema);

const RateSettingSchema = new mongoose.Schema({
  key: { type: String, default: "main_rate" },
  fatRate: { type: Number, default: 925 },
  bonus: { type: Number, default: 2.00 }
});
const RateSetting = mongoose.model("RateSetting", RateSettingSchema);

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
const MilkEntry = mongoose.model("MilkEntry", MilkEntrySchema);

const BmcDailySchema = new mongoose.Schema({
  sheetDate: { type: String, required: true, unique: true },
  ownEveLtr: Number, ownEveFat: Number, ownEveSnf: Number, ownEveClr: Number,
  ownMornLtr: Number, ownMornFat: Number, ownMornSnf: Number, ownMornClr: Number,
  tankLtr: Number, tankClr: Number, tankFat: Number, tankSnf: Number
});
const BmcDaily = mongoose.model("BmcDaily", BmcDailySchema);

app.get("/api/samitis", async (req, res) => {
  const list = await Samiti.find().sort({ code: 1 });
  res.json(list);
});

app.post("/api/samitis", async (req, res) => {
  const { code, name, phone } = req.body;
  const updated = await Samiti.findOneAndUpdate(
    { code },
    { code, name, phone },
    { upsert: true, new: true }
  );
  res.json(updated);
});

app.delete("/api/samitis/:code", async (req, res) => {
  await Samiti.deleteOne({ code: req.params.code });
  res.json({ success: true });
});

app.get("/api/rates", async (req, res) => {
  let settings = await RateSetting.findOne({ key: "main_rate" });
  if (!settings) {
    settings = await RateSetting.create({ key: "main_rate", fatRate: 925, bonus: 2.00 });
  }
  res.json(settings);
});

app.post("/api/rates", async (req, res) => {
  const { fatRate, bonus } = req.body;
  const updated = await RateSetting.findOneAndUpdate(
    { key: "main_rate" },
    { fatRate, bonus },
    { upsert: true, new: true }
  );
  res.json(updated);
});

app.get("/api/entries", async (req, res) => {
  const { sheetDate } = req.query;
  const filter = sheetDate ? { sheetDate } : {};
  const entries = await MilkEntry.find(filter).sort({ createdAt: 1 });
  res.json(entries);
});

app.post("/api/entries", async (req, res) => {
  const entry = await MilkEntry.create(req.body);
  res.json(entry);
});

app.delete("/api/entries/:id", async (req, res) => {
  await MilkEntry.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

app.get("/api/bmc-daily/:sheetDate", async (req, res) => {
  const record = await BmcDaily.findOne({ sheetDate: req.params.sheetDate });
  res.json(record || null);
});

app.post("/api/bmc-daily", async (req, res) => {
  const { sheetDate } = req.body;
  const updated = await BmcDaily.findOneAndUpdate(
    { sheetDate },
    req.body,
    { upsert: true, new: true }
  );
  res.json(updated);
});

const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => console.log(`🚀 Server chal raha hai: http://localhost:${PORT}`));
}
module.exports = app;

