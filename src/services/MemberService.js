const { EVENTS } = require('../events/TaskEventBus');
const ValidationError = require('../utils/ValidationError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The browser crops and shrinks the photo to a 480 px JPEG (about 60 KB) before upload.
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const PHOTO_MAX = 600000; // characters of base64, about 440 KB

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

  /** The member's photo as { type, data: Buffer }, or null. */
  async photo(id) {
    const url = await this.members.getPhoto(id);
    const match = url && /^data:(image\/[a-z]+);base64,(.+)$/.exec(url);
    return match ? { type: match[1], data: Buffer.from(match[2], 'base64') } : null;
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
    const data = { name, email, role };
    const photo = String(input.photo || '').trim();
    if (photo) {
      if (photo.length > PHOTO_MAX || !PHOTO_RE.test(photo)) errors.photo = 'The photo must be a JPEG, PNG or WebP image under 400 KB';
      else Object.assign(data, { photo, photoAt: new Date() });
    } else if (input.removePhoto) {
      Object.assign(data, { photo: null, photoAt: null });
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return data;
  }
}

module.exports = MemberService;
