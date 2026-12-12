const { EventEmitter } = require('events');

/**
 * OBSERVER PATTERN — the Subject.
 *
 * Services publish events here ("a task was created", "a status changed")
 * without knowing who is listening. Observers subscribe to the events they
 * care about. New reactions (email, Slack, websockets…) can be added later
 * by registering another observer — the services do not change.
 */
const EVENTS = Object.freeze({
  TASK_CREATED: 'task.created',
  TASK_UPDATED: 'task.updated',
  TASK_STATUS_CHANGED: 'task.statusChanged',
  TASK_DELETED: 'task.deleted',
  MEMBER_CREATED: 'member.created',
  MEMBER_DELETED: 'member.deleted',
});

class TaskEventBus extends EventEmitter {
  /** Registers an observer object: { name, handles: { [event]: fn } } */
  subscribe(observer) {
    for (const [event, handler] of Object.entries(observer.handles)) {
      this.on(event, async (payload) => {
        try {
          await handler(payload);
        } catch (err) {
          console.error(`[observer:${observer.name}] failed on ${event}: ${err.message}`);
        }
      });
    }
    return this;
  }

  publish(event, payload) {
    this.emit(event, payload);
  }
}

module.exports = { TaskEventBus, EVENTS };
