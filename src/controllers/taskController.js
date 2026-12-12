const { STATUSES, PRIORITIES, PAPERS, PINS } = require('../models/Task');
const ValidationError = require('../utils/ValidationError');

/** CONTROLLER (MVC): turns HTTP requests into service calls and picks a view. */
function createTaskController({ taskService, memberService }) {
  const formOptions = async () => ({ statuses: STATUSES, priorities: PRIORITIES, papers: PAPERS, pins: PINS, members: await memberService.list() });

  return {
    async index(req, res) {
      const filters = {
        status: req.query.status || '',
        priority: req.query.priority || '',
        assignee: req.query.assignee || '',
        search: req.query.search || '',
      };
      const tasks = await taskService.list(filters);
      res.render('tasks/index', { title: 'Tasks', tasks, filters, ...(await formOptions()) });
    },

    async show(req, res, next) {
      const task = await taskService.get(req.params.id);
      if (!task) return next();
      res.render('tasks/show', { title: task.title, task, statuses: STATUSES });
    },

    async newForm(req, res) {
      res.render('tasks/form', { title: 'New Task', task: { status: 'todo', priority: 'medium', paper: req.query.paper || 'yellow', pin: 'red' }, errors: {}, action: '/tasks', method: 'POST', ...(await formOptions()) });
    },

    async create(req, res) {
      try {
        const task = await taskService.create(req.body);
        res.redirect(`/tasks/${task.id}?msg=created`);
      } catch (err) {
        if (!(err instanceof ValidationError)) throw err;
        res.status(422).render('tasks/form', { title: 'New Task', task: req.body, errors: err.errors, action: '/tasks', method: 'POST', ...(await formOptions()) });
      }
    },

    async editForm(req, res, next) {
      const task = await taskService.get(req.params.id);
      if (!task) return next();
      res.render('tasks/form', { title: 'Edit Task', task, errors: {}, action: `/tasks/${task.id}`, method: 'PUT', ...(await formOptions()) });
    },

    async update(req, res, next) {
      try {
        const task = await taskService.update(req.params.id, req.body);
        if (!task) return next();
        res.redirect(`/tasks/${task.id}?msg=updated`);
      } catch (err) {
        if (!(err instanceof ValidationError)) throw err;
        const task = { ...req.body, id: req.params.id };
        res.status(422).render('tasks/form', { title: 'Edit Task', task, errors: err.errors, action: `/tasks/${req.params.id}`, method: 'PUT', ...(await formOptions()) });
      }
    },

    async changeStatus(req, res, next) {
      const task = await taskService.changeStatus(req.params.id, req.body.status);
      if (!task) return next();
      res.redirect(req.body.redirect === 'board' ? '/board' : `/tasks/${task.id}?msg=status`);
    },

    async destroy(req, res) {
      await taskService.remove(req.params.id);
      res.redirect('/tasks?msg=deleted');
    },

    async board(req, res) {
      const tasks = await taskService.list();
      const columns = STATUSES.map((status) => ({ status, tasks: tasks.filter((t) => t.status === status) }));
      res.render('board', { title: 'Board', columns });
    },
  };
}

module.exports = { createTaskController };
