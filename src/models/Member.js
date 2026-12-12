const { Schema, model } = require('mongoose');

const memberSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    role: { type: String, trim: true, default: 'Member' },
    // The photo is a small JPEG/PNG/WebP data URL (resized in the browser before upload).
    // select:false keeps it out of every list and populate; GET /members/:id/photo serves it.
    photo: { type: String, select: false, default: null },
    photoAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = model('Member', memberSchema);
