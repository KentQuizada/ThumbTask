const MemoryRepository = require('./MemoryRepository');

class MemoryTaskRepository extends MemoryRepository {
  /** @param {MemoryRepository} memberRepository used to "populate" assignees */
  constructor(memberRepository) {
    super();
    this.memberRepository = memberRepository;
  }

  /** Applies the same criteria the Mongo repository understands. */
  filter(items, { status, priority, assignee, search } = {}) {
    return items.filter((t) =>
      (!status || t.status === status) &&
      (!priority || t.priority === priority) &&
      (!assignee || (assignee === 'unassigned' ? !t.assignee : t.assignee === assignee)) &&
      (!search || [t.title, t.tag || ''].some((v) => v.toLowerCase().includes(String(search).toLowerCase())))
    );
  }

  async populate(task) {
    if (!task) return null;
    if (task.assignee) task.assignee = await this.memberRepository.findById(task.assignee);
    return task;
  }

  async findAll(criteria = {}) {
    const all = await super.findAll();
    return Promise.all(this.filter(all, criteria).map((t) => this.populate(t)));
  }

  async findById(id) {
    return this.populate(await super.findById(id));
  }

  async count(criteria = {}) {
    return this.filter([...this.items.values()], criteria).length;
  }

  async clearBlocker(taskId) {
    let changed = 0;
    for (const task of this.items.values()) {
      if (task.blockedBy === taskId) { task.blockedBy = null; changed++; }
    }
    return changed;
  }

  async unassignMember(memberId) {
    let changed = 0;
    for (const task of this.items.values()) {
      if (task.assignee === memberId) { task.assignee = null; changed++; }
    }
    return changed;
  }
}

module.exports = MemoryTaskRepository;
