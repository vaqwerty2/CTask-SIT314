const mongoose = require('mongoose');

const ReadingSchema = new mongoose.Schema(
  {
    sensorId: { type: String, required: true },
    name:     { type: String, default: 'temperature-sensor' },
    location: {
      lat: { type: Number },
      lon: { type: Number }
    },
    temperature: { type: Number, required: true },
    time:        { type: Date,   default: Date.now }
  },
  { timestamps: true }
);

ReadingSchema.index({ time: -1 });

module.exports = mongoose.model('Reading', ReadingSchema);

