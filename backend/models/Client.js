const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, default: '' },
    imageUrl: { type: String, default: '' },   // ← new, optional profile photo
    roosterName: { type: String, default: '' },
    quantity: { type: Number, default: 1, min: 0 },
    amount: { type: Number, default: 0, min: 0 },
    dateDone: { type: Date },
    estimatedDeparture: { type: Date },
    estimatedArrival: { type: Date },
    notes: { type: String, default: '' },
    source: { type: String, enum: ['manual', 'booking'], default: 'manual' },
  },
  { timestamps: true }
);

clientSchema.index({ email: 1 });

module.exports = mongoose.model('Client', clientSchema);