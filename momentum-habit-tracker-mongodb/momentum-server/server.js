require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Habit = require('./models/Habit');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/momentum';

// Single-user mode. Replace with the authenticated user's id once you add auth.
const USER_ID = process.env.USER_ID || 'demo';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---- helper: wrap async handlers so thrown errors hit the error middleware ----
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---- routes ----------------------------------------------------------------

// List all habits (oldest first, matches the UI order)
app.get(
  '/api/habits',
  wrap(async (req, res) => {
    const habits = await Habit.find({ userId: USER_ID }).sort({ createdAt: 1 });
    res.json(habits);
  })
);

// Create a habit
app.post(
  '/api/habits',
  wrap(async (req, res) => {
    const { name, emoji, color, freq } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const habit = await Habit.create({
      name: name.trim(),
      emoji,
      color,
      freq,
      userId: USER_ID,
    });
    res.status(201).json(habit);
  })
);

// Update a habit's details
app.put(
  '/api/habits/:id',
  wrap(async (req, res) => {
    const { name, emoji, color, freq } = req.body;
    const update = {};
    if (name !== undefined) update.name = String(name).trim();
    if (emoji !== undefined) update.emoji = emoji;
    if (color !== undefined) update.color = color;
    if (freq !== undefined) update.freq = freq;

    const habit = await Habit.findOneAndUpdate(
      { _id: req.params.id, userId: USER_ID },
      update,
      { new: true, runValidators: true }
    );
    if (!habit) return res.status(404).json({ error: 'Habit not found' });
    res.json(habit);
  })
);

// Delete a habit (and its history)
app.delete(
  '/api/habits/:id',
  wrap(async (req, res) => {
    const result = await Habit.findOneAndDelete({
      _id: req.params.id,
      userId: USER_ID,
    });
    if (!result) return res.status(404).json({ error: 'Habit not found' });
    res.status(204).end();
  })
);

// Toggle completion for a single date
app.post(
  '/api/habits/:id/toggle',
  wrap(async (req, res) => {
    const { date } = req.body;
    if (!DATE_RE.test(date || '')) {
      return res.status(400).json({ error: 'date must be in YYYY-MM-DD format' });
    }
    const habit = await Habit.findOne({ _id: req.params.id, userId: USER_ID });
    if (!habit) return res.status(404).json({ error: 'Habit not found' });

    const idx = habit.completions.indexOf(date);
    if (idx >= 0) habit.completions.splice(idx, 1);
    else habit.completions.push(date);

    await habit.save();
    res.json(habit);
  })
);

// Serve the app for any non-API route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ---- error handling --------------------------------------------------------
app.use((err, req, res, _next) => {
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid habit id' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

// ---- first-run seeding -----------------------------------------------------
function dateKey(d) {
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

// Offsets are days within a rolling 35-day window where 34 === today.
function offsetsToKeys(offsets) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return offsets.map((o) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (34 - o));
    return dateKey(d);
  });
}

async function seedIfEmpty() {
  const count = await Habit.countDocuments({ userId: USER_ID });
  if (count > 0) return;

  const samples = [
    { name: 'Read 20 minutes', emoji: '📚', color: 'amber',
      offsets: [2, 3, 6, 7, 9, 12, 13, 16, 17, 20, 23, 24, 26, 27, 30, 31, 32, 33, 34] },
    { name: 'Morning run', emoji: '🏃', color: 'coral',
      offsets: [1, 4, 5, 8, 11, 14, 15, 18, 21, 25, 29, 30, 31, 32, 33] },
    { name: 'Drink 2L water', emoji: '💧', color: 'teal',
      offsets: Array.from({ length: 35 }, (_, i) => i) },
    { name: 'Meditate', emoji: '🧘', color: 'violet',
      offsets: [3, 6, 10, 13, 17, 22, 26, 28, 32, 33] },
  ];

  await Habit.insertMany(
    samples.map((s) => ({
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      freq: 'Daily',
      userId: USER_ID,
      completions: offsetsToKeys(s.offsets),
    }))
  );
  console.log('✓ Seeded sample habits');
}

// ---- start -----------------------------------------------------------------
async function start() {
  await mongoose.connect(MONGODB_URI);
  console.log('✓ MongoDB connected');
  await seedIfEmpty();
  app.listen(PORT, () =>
    console.log(`✓ Momentum running → http://localhost:${PORT}`)
  );
}

// Export the app for testing; only auto-start when run directly.
if (require.main === module) {
  start().catch((err) => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
}

module.exports = { app, start, seedIfEmpty };
