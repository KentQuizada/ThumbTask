const MemoryRepository = require('./MemoryRepository');

class MemoryActivityRepository extends MemoryRepository {
  async findAll({ limit = 50 } = {}) {
    return (await super.findAll()).slice(0, limit);
  }
}

module.exports = MemoryActivityRepository;
