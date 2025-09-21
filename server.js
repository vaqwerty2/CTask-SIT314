// api.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const weather = require('weather-js');
const Reading = require('./models/Reading');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI="mongodb+srv://user1:TestPass1234@sit314.wd0ybwp.mongodb.net/?retryWrites=true&w=majority";

// --- DB connect ---
mongoose
  .connect(MONGODB_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch((e) => {
    console.error('❌ MongoDB connection error:', e.message);
    process.exit(1);
  });

// --- Middleware ---
app.use(express.json()); // to read JSON bodies

// --- Latest cache (kept in-memory for quick GET /readings/latest) ---
let latestCache = null;
async function refreshLatestCache() {
  const latest = await Reading.findOne().sort({ time: -1, createdAt: -1 }).lean();
  latestCache = latest || null;
}
refreshLatestCache().catch(console.error);

// --- Health check ---
app.get('/health', (req, res) => {
  res.json({ ok: true, time: new Date() });
});

// --- CRUD: READ ALL ---
app.get('/readings', async (req, res) => {
  try {
    const all = await Reading.find({}).sort({ time: -1 }).lean();
    res.json(all);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- Latest: GET /readings/latest ---
app.get('/readings/latest', async (req, res) => {
  try {
    if (!latestCache) {
      await refreshLatestCache();
    }
    if (!latestCache) return res.status(404).json({ error: 'No readings yet' });
    res.json(latestCache);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- CRUD: READ ONE BY ID ---
app.get('/readings/:id', async (req, res) => {
  try {
    const doc = await Reading.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: 'Reading not found' });
    res.json(doc);
  } catch (e) {
    res.status(400).json({ error: 'Invalid ID format' });
  }
});

// --- Create: POST /readings ---
app.post('/readings', async (req, res) => {
  try {
    // body can include: { sensorId, name?, location:{lat,lon}?, temperature, time? }
    const { sensorId, name, location, temperature, time } = req.body;

    if (typeof sensorId !== 'string' || typeof temperature !== 'number') {
      return res.status(400).json({ error: 'sensorId (string) and temperature (number) are required' });
    }

    const doc = await Reading.create({
      sensorId,
      name,
      location,
      temperature,
      time: time ? new Date(time) : Date.now()
    });

    // update latest cache if this is the newest
    if (!latestCache || new Date(doc.time) > new Date(latestCache.time)) {
      latestCache = doc.toObject();
    }

    res.status(201).json(doc);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- Update (full replace): PUT /readings/:id ---
app.put('/readings/:id', async (req, res) => {
  try {
    const { sensorId, name, location, temperature, time } = req.body;
    if (typeof sensorId !== 'string' || typeof temperature !== 'number') {
      return res.status(400).json({ error: 'sensorId (string) and temperature (number) are required' });
    }
    const update = {
      sensorId,
      name,
      location,
      temperature,
      time: time ? new Date(time) : Date.now()
    };

    const doc = await Reading.findByIdAndUpdate(req.params.id, update, {
      new: true,
      runValidators: true,
      overwrite: true
    });

    if (!doc) return res.status(404).json({ error: 'Reading not found' });

    // refresh latest if this update changes chronology
    await refreshLatestCache();
    res.json(doc);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// --- Update (partial): PATCH /readings/:id ---
app.patch('/readings/:id', async (req, res) => {
  try {
    const allowed = ['sensorId', 'name', 'location', 'temperature', 'time'];
    const patch = {};
    for (const k of allowed) {
      if (k in req.body) {
        patch[k] = k === 'time' ? new Date(req.body[k]) : req.body[k];
      }
    }

    const doc = await Reading.findByIdAndUpdate(req.params.id, patch, {
      new: true,
      runValidators: true
    });

    if (!doc) return res.status(404).json({ error: 'Reading not found' });

    await refreshLatestCache();
    res.json(doc);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// --- Delete: DELETE /readings/:id ---
app.delete('/readings/:id', async (req, res) => {
  try {
    const doc = await Reading.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Reading not found' });
    // Safe route: recompute latest (in case we deleted it)
    await refreshLatestCache();
    res.json({ deleted: doc._id.toString() });
  } catch (e) {
    res.status(400).json({ error: 'Invalid ID format' });
  }
});

// --- Weather lookup: GET /weather?location=Melbourne, AU ---
app.get('/weather', (req, res) => {
  const q = req.query.location || 'Melbourne, AU';
  weather.find({ search: q, degreeType: 'C' }, (err, result) => {
    if (err) return res.status(500).json({ error: String(err) });
    if (!result || !result[0]) return res.status(404).json({ error: 'No weather result' });

    const { location, current } = result[0];
    const payload = {
      query: q,
      resolvedLocation: location?.name,
      temperatureC: Number(current?.temperature),
      skytext: current?.skytext,
      humidity: Number(current?.humidity),
      wind: current?.winddisplay,
      observationTime: current?.observationtime
    };
    res.json(payload);
  });
});

// --- Start server ---
app.listen(PORT, () => {
  console.log(`🚀 API listening on http://localhost:${PORT}`);
});
