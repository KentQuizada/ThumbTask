const { STATUSES, PRIORITIES, PAPERS, PINS } = require('../models/Task');
const { EVENTS } = require('../events/TaskEventBus');
const ValidationError = require('../utils/ValidationError');

/**
 * Business logic for tasks.
 *
 * Note what is NOT here: no Mongoose, no queries, no database code.
 * The service receives repositories through its constructor (dependency
 * injection) and talks to them only through the repository contract.
 */
class TaskService {
  constructor({ taskRepository, memberRepository, eventBus }) {
    this.tasks = taskRepository;
    this.members = memberRepository;
    this.events = eventBus;
  }

  async list(filters = {}) {
    const criteria = {
      status: STATUSES.includes(filters.status) ? filters.status : undefined,
      priority: PRIORITIES.includes(filters.priority) ? filters.priority : undefined,
      assignee: filters.assignee || undefined,
      search: filters.search ? String(filters.search).trim() : undefined,
    };
    return this.tasks.findAll(criteria);
  }

  async get(id) {
    return this.tasks.findById(id);
  }

  async create(input) {
    const data = await this.validate(input);
    const task = await this.tasks.create(data);
    this.events.publish(EVENTS.TASK_CREATED, { task });
    return task;
  }

  async update(id, input) {
    const before = await this.tasks.findById(id);
    if (!before) return null;
    const data = await this.validate(input);
    const task = await this.tasks.update(id, data);
    this.events.publish(EVENTS.TASK_UPDATED, { task });
    if (before.status !== task.status) {
      this.events.publish(EVENTS.TASK_STATUS_CHANGED, { task, from: before.status, to: task.status });
    }
    return task;
  }

  async changeStatus(id, status) {
    if (!STATUSES.includes(status)) throw new ValidationError({ status: 'Invalid status' });
    const before = await this.tasks.findById(id);
    if (!before) return null;
    if (before.status === status) return before;
    const task = await this.tasks.update(id, { status });
    this.events.publish(EVENTS.TASK_STATUS_CHANGED, { task, from: before.status, to: status });
    return task;
  }

  async remove(id) {
    const task = await this.tasks.findById(id);
    if (!task) return false;
    await this.tasks.delete(id);
    this.events.publish(EVENTS.TASK_DELETED, { task });
    return true;
  }

  async stats() {
    const [total, todo, inProgress, done, high] = await Promise.all([
      this.tasks.count(),
      this.tasks.count({ status: 'todo' }),
      this.tasks.count({ status: 'in_progress' }),
      this.tasks.count({ status: 'done' }),
      this.tasks.count({ priority: 'high' }),
    ]);
    const completion = total ? Math.round((done / total) * 100) : 0;
    return { total, todo, inProgress, done, high, completion };
  }

  /** Validates and normalises form input. Same rules for every storage driver. */
  async validate(input = {}) {
    const errors = {};
    const title = String(input.title || '').trim();
    if (!title) errors.title = 'Title is required';
    else if (title.length > 120) errors.title = 'Title must be 120 characters or fewer';

    const status = input.status || 'todo';
    if (!STATUSES.includes(status)) errors.status = 'Invalid status';

    const priority = input.priority || 'medium';
    if (!PRIORITIES.includes(priority)) errors.priority = 'Invalid priority';

    let dueDate = null;
    if (input.dueDate) {
      dueDate = new Date(input.dueDate);
      if (Number.isNaN(dueDate.getTime())) errors.dueDate = 'Invalid date';
    }

    const tag = String(input.tag || '').trim();
    if (tag.length > 24) errors.tag = 'Tag must be 24 characters or fewer';

    const paper = input.paper || 'yellow';
    if (!PAPERS.includes(paper)) errors.paper = 'Invalid paper';

    const pin = input.pin || 'red';
    if (!PINS.includes(pin)) errors.pin = 'Invalid pin';

    let assignee = null;
    if (input.assignee) {
      const member = await this.members.findById(input.assignee);
      if (!member) errors.assignee = 'Selected member does not exist';
      else assignee = member.id;
    }

    if (Object.keys(errors).length) throw new ValidationError(errors);
    return { title, description: String(input.description || '').trim(), status, priority, dueDate, assignee, tag, paper, pin };
  }
}

module.exports = TaskService;
