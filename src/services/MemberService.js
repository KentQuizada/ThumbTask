const { EVENTS } = require('../events/TaskEventBus');
const ValidationError = require('../utils/ValidationError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class MemberService {
  constructor({ memberRepository, taskRepository, eventBus }) {
    this.members = memberRepository;
    this.tasks = taskRepository;
    this.events = eventBus;
  }

  async list() {
    const members = await this.members.findAll();
    return Promise.all(
      members.map(async (m) => ({ ...m, openTasks: (await this.tasks.findAll({ assignee: m.id })).filter((t) => t.status !== 'done').length }))
    );
  }

  get(id) {
    return this.members.findById(id);
  }

  async create(input) {
    const data = await this.validate(input);
    const member = await this.members.create(data);
    this.events.publish(EVENTS.MEMBER_CREATED, { member });
    return member;
  }

  async update(id, input) {
    if (!(await this.members.findById(id))) return null;
    const data = await this.validate(input, id);
    return this.members.update(id, data);
  }

  async remove(id) {
    const member = await this.members.findById(id);
    if (!member) return false;
    await this.tasks.unassignMember(id);
    await this.members.delete(id);
    this.events.publish(EVENTS.MEMBER_DELETED, { member });
    return true;
  }

  async validate(input = {}, currentId = null) {
    const errors = {};
    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const role = String(input.role || '').trim() || 'Member';
    if (!name) errors.name = 'Name is required';
    if (!EMAIL_RE.test(email)) errors.email = 'A valid email is required';
    else {
      const existing = await this.members.findByEmail(email);
      if (existing && existing.id !== currentId) errors.email = 'Email is already used by another member';
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return { name, email, role };
  }
}

module.exports = MemberService;
