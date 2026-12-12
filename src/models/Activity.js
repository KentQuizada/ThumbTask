const { Schema, model } = require('mongoose');

const activitySchema = new Schema(
  {
    type: { type: String, required: true },
    message: { type: String, required: true },
    taskId: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = model('Activity', activitySchema);
