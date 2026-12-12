const BaseRepository = require('../BaseRepository');
const Task = require('../../models/Task');
const { toEntity, isValidObjectId } = require('./helpers');

/**
 * Concrete Repository: stores tasks in MongoDB through Mongoose.
 * All Mongoose-specific code for tasks lives here and nowhere else.
 */
class MongoTaskRepository extends BaseRepository {
  /** Translates the app's generic criteria into a MongoDB query. */
  buildQuery({ status, priority, assignee, search } = {}) {
    const query = {};
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (assignee === 'unassigned') query.assignee = null;
    else if (assignee && isValidObjectId(assignee)) query.assignee = assignee;
    if (search) {
      const re = { $regex: escapeRegex(search), $options: 'i' };
      query.$or = [{ title: re }, { tag: re }];
    }
    return query;
  }

  async findAll(criteria = {}) {
    const docs = await Task.find(this.buildQuery(criteria))
      .populate('assignee')
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(toEntity);
  }

  async findById(id) {
    if (!isValidObjectId(id)) return null;
    return toEntity(await Task.findById(id).populate('assignee').lean());
  }

  async create(data) {
    const doc = await Task.create(data);
    return this.findById(doc._id);
  }

  async update(id, data) {
    if (!isValidObjectId(id)) return null;
    const doc = await Task.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    return doc ? this.findById(id) : null;
  }

  async delete(id) {
    if (!isValidObjectId(id)) return false;
    const result = await Task.deleteOne({ _id: id });
    return result.deletedCount > 0;
  }

  async count(criteria = {}) {
    return Task.countDocuments(this.buildQuery(criteria));
  }

  /** Cuts the red string on every task that waited for a deleted task. */
  async clearBlocker(taskId) {
    if (!isValidObjectId(taskId)) return 0;
    const result = await Task.updateMany({ blockedBy: taskId }, { blockedBy: null });
    return result.modifiedCount;
  }

  /** Clears the assignee on every task assigned to a deleted member. */
  async unassignMember(memberId) {
    if (!isValidObjectId(memberId)) return 0;
    const result = await Task.updateMany({ assignee: memberId }, { assignee: null });
    return result.modifiedCount;
  }
}

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = MongoTaskRepository;
