const express = require('express');

/** Wraps async handlers so rejected promises reach the error middleware. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function createRouter({ dashboard, tasks, members }) {
  const router = express.Router();

  router.get('/', wrap(dashboard.index));
  router.get('/activity', wrap(dashboard.activity));
  router.get('/system', dashboard.system);
  router.get('/health', dashboard.health);

  router.get('/board', wrap(tasks.board));
  router.get('/tasks', wrap(tasks.index));
  router.get('/tasks/new', wrap(tasks.newForm));
  router.post('/tasks', wrap(tasks.create));
  router.get('/tasks/:id', wrap(tasks.show));
  router.get('/tasks/:id/edit', wrap(tasks.editForm));
  router.put('/tasks/:id', wrap(tasks.update));
  router.patch('/tasks/:id/status', wrap(tasks.changeStatus));
  router.delete('/tasks/:id', wrap(tasks.destroy));

  router.get('/members', wrap(members.index));
  router.get('/members/new', members.newForm);
  router.post('/members', wrap(members.create));
  router.get('/members/:id/photo', wrap(members.photo));
  router.get('/members/:id/edit', wrap(members.editForm));
  router.put('/members/:id', wrap(members.update));
  router.delete('/members/:id', wrap(members.destroy));

  return router;
}

module.exports = { createRouter };
