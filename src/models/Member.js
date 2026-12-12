const { Schema, model } = require('mongoose');

const memberSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    role: { type: String, trim: true, default: 'Member' },
  },
  { timestamps: true }
);

module.exports = model('Member', memberSchema);
