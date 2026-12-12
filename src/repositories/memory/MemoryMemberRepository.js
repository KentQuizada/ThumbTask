const MemoryRepository = require('./MemoryRepository');

class MemoryMemberRepository extends MemoryRepository {
  // Like Mongo's select:false, the photo never travels with the member.
  clone(item) {
    if (!item) return null;
    const { photo, ...rest } = item;
    return structuredClone(rest);
  }

  async getPhoto(id) {
    const item = this.items.get(String(id));
    return item ? item.photo || null : null;
  }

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
