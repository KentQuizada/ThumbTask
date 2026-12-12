const { Schema, model } = require('mongoose');

const STATUSES = ['todo', 'in_progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];
// How a task looks on the cork board.
const PAPERS = ['yellow', 'pink', 'mint', 'index', 'notebook', 'kraft'];
const PINS = ['red', 'blue', 'green', 'yellow', 'tape'];

const taskSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, default: '' },
    status: { type: String, enum: STATUSES, default: 'todo' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    dueDate: { type: Date, default: null },
    assignee: { type: Schema.Types.ObjectId, ref: 'Member', default: null },
    tag: { type: String, trim: true, maxlength: 24, default: '' },
    paper: { type: String, enum: PAPERS, default: 'yellow' },
    pin: { type: String, enum: PINS, default: 'red' },
    // Red string on the board: this task waits for another task to be done.
    blockedBy: { type: Schema.Types.ObjectId, ref: 'Task', default: null },
  },
  { timestamps: true }
);

module.exports = model('Task', taskSchema);
module.exports.STATUSES = STATUSES;
module.exports.PRIORITIES = PRIORITIES;
module.exports.PAPERS = PAPERS;
module.exports.PINS = PINS;
