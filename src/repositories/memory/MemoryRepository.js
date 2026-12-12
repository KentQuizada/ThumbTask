const crypto = require('crypto');
const BaseRepository = require('../BaseRepository');

/**
 * Generic in-memory Repository used for automated tests and for running the
 * app without a database (REPOSITORY_DRIVER=memory). It honours the same
 * contract as the MongoDB repositories.
 */
class MemoryRepository extends BaseRepository {
  constructor() {
    super();
    this.items = new Map();
  }

  newId() {
    return crypto.randomBytes(12).toString('hex');
  }

  clone(item) {
    return item ? structuredClone(item) : null;
  }

  matches(item, criteria) {
    return Object.entries(criteria).every(([key, value]) => value === undefined || item[key] === value);
  }

  async findAll(criteria = {}) {
    return [...this.items.values()]
      .filter((item) => this.matches(item, criteria))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((item) => this.clone(item));
  }

  async findById(id) {
    return this.clone(this.items.get(String(id)));
  }

  async create(data) {
    const now = new Date();
    const item = { ...data, id: this.newId(), createdAt: now, updatedAt: now };
    this.items.set(item.id, item);
    return this.findById(item.id);
  }

  async update(id, data) {
    const existing = this.items.get(String(id));
    if (!existing) return null;
    Object.assign(existing, data, { updatedAt: new Date() });
    return this.findById(id);
  }

  async delete(id) {
    return this.items.delete(String(id));
  }

  async count(criteria = {}) {
    return (await this.findAll(criteria)).length;
  }
}

module.exports = MemoryRepository;
