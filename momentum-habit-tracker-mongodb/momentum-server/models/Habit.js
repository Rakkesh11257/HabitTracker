const mongoose = require('mongoose');

/**
 * A habit and its completion history.
 * `completions` is an array of local date keys ("YYYY-MM-DD") on which the
 * habit was marked done — an array plays nicely with MongoDB's $addToSet/$pull
 * and keeps each document compact.
 */
const habitSchema = new mongoose.Schema(
  {
    name:  { type: String, required: true, trim: true, maxlength: 80 },
    emoji: { type: String, default: '🎯' },
    color: { type: String, default: 'amber' },
    freq:  { type: String, enum: ['Daily', 'Weekdays', 'Weekly'], default: 'Daily' },
    completions: { type: [String], default: [] },
    // Single-user demo mode for now. When you add auth, set this to the real
    // user id and every query already filters by it.
    userId: { type: String, default: 'demo', index: true },
  },
  { timestamps: true }
);

// Expose `id` (string) instead of `_id`/`__v` to the client.
habitSchema.set('toJSON', {
  transform(_doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Habit', habitSchema);
