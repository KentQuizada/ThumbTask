const MemoryRepository = require('./MemoryRepository');

class MemoryMemberRepository extends MemoryRepository {
  async findAll() {
    const all = await super.findAll();
    return all.sort((a, b) => a.name.localeCompare(b.name));
  }

  async findByEmail(email) {
    const found = [...this.items.values()].find((m) => m.email === String(email).toLowerCase());
    return this.clone(found);
  }
}

module.exports = MemoryMemberRepository;
