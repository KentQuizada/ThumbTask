const { EVENTS } = require('../events/TaskEventBus');

/**
 * Observer: prints a notification line to stdout. Inside Docker these lines
 * show up in `docker compose logs web`, which makes the pattern visible
 * during the demo.
 */
function createConsoleNotifierObserver(logger = console) {
  const notify = (msg) => logger.log(`[notify] ${msg}`);
  return {
    name: 'console-notifier',
    handles: {
      [EVENTS.TASK_CREATED]: ({ task }) =>
        notify(`New task "${task.title}"${task.assignee ? ` assigned to ${task.assignee.name}` : ''}`),
      [EVENTS.TASK_STATUS_CHANGED]: ({ task, to }) => {
        if (to === 'done') notify(`Task "${task.title}" is DONE`);
      },
      [EVENTS.TASK_DELETED]: ({ task }) => notify(`Task "${task.title}" was deleted`),
    },
  };
}

module.exports = { createConsoleNotifierObserver };
