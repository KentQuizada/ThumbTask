const BaseRepository = require('../BaseRepository');
const Member = require('../../models/Member');
const { toEntity, isValidObjectId } = require('./helpers');

class MongoMemberRepository extends BaseRepository {
  async findAll() {
    const docs = await Member.find().sort({ name: 1 }).lean();
    return docs.map(toEntity);
  }

  async findById(id) {
    if (!isValidObjectId(id)) return null;
    return toEntity(await Member.findById(id).lean());
  }

  /** The member's photo data URL, or null. */
  async getPhoto(id) {
    if (!isValidObjectId(id)) return null;
    const doc = await Member.findById(id).select('+photo').lean();
    return doc ? doc.photo || null : null;
  }

  async findByEmail(email) {
    return toEntity(await Member.findOne({ email: String(email).toLowerCase() }).lean());
  }

  async create(data) {
    const doc = await Member.create(data);
    return this.findById(doc._id);
  }

  async update(id, data) {
    if (!isValidObjectId(id)) return null;
    const doc = await Member.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
    return toEntity(doc);
  }

  async delete(id) {
    if (!isValidObjectId(id)) return false;
    const result = await Member.deleteOne({ _id: id });
    return result.deletedCount > 0;
  }

  async count() {
    return Member.countDocuments();
  }
}

module.exports = MongoMemberRepository;
