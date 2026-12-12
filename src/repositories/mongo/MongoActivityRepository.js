const BaseRepository = require('../BaseRepository');
const Activity = require('../../models/Activity');
const { toEntity } = require('./helpers');

class MongoActivityRepository extends BaseRepository {
  async findAll({ limit = 50 } = {}) {
    const docs = await Activity.find().sort({ createdAt: -1 }).limit(limit).lean();
    return docs.map(toEntity);
  }

  async create(data) {
    const doc = await Activity.create(data);
    return toEntity(doc.toObject());
  }

  async count() {
    return Activity.countDocuments();
  }
}

module.exports = MongoActivityRepository;
