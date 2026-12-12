const { EVENTS } = require('../events/TaskEventBus');

const STATUS_LABELS = { todo: 'To Do', in_progress: 'In Progress', done: 'Done' };

/**
 * Observer: records every change in the Activity log (saved through the
 * activity repository, so it ends up in MongoDB).
 */
function createActivityLogObserver(activityRepository) {
  const log = (type, message, taskId = null) => activityRepository.create({ type, message, taskId });

  return {
    name: 'activity-log',
    handles: {
      [EVENTS.TASK_CREATED]: ({ task }) => log('created', `Task "${task.title}" was created`, task.id),
      [EVENTS.TASK_UPDATED]: ({ task }) => log('updated', `Task "${task.title}" was updated`, task.id),
      [EVENTS.TASK_STATUS_CHANGED]: ({ task, from, to }) =>
        log('status', `Task "${task.title}" moved from ${STATUS_LABELS[from]} to ${STATUS_LABELS[to]}`, task.id),
      [EVENTS.TASK_DELETED]: ({ task }) => log('deleted', `Task "${task.title}" was deleted`, task.id),
      [EVENTS.MEMBER_CREATED]: ({ member }) => log('member', `${member.name} joined the team`),
      [EVENTS.MEMBER_DELETED]: ({ member }) => log('member', `${member.name} was removed from the team`),
    },
  };
}

module.exports = { createActivityLogObserver };
