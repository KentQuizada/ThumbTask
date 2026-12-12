const os = require('os');
const { databaseStatus } = require('../config/database');

function createDashboardController({ taskService, repositories, config }) {
  return {
    async index(req, res) {
      const [stats, recentTasks, activities] = await Promise.all([
        taskService.stats(),
        taskService.list(),
        repositories.activities.findAll({ limit: 8 }),
      ]);
      res.render('dashboard', { title: 'Dashboard', stats, recentTasks: recentTasks.slice(0, 5), activities });
    },

    async activity(req, res) {
      res.render('activity', { title: 'Activity Log', activities: await repositories.activities.findAll({ limit: 100 }) });
    },

    /** Shows which container served the request — useful in the Docker demo. */
    system(req, res) {
      res.render('system', {
        title: 'System Info',
        info: {
          hostname: os.hostname(),
          node: process.version,
          env: config.env,
          port: config.port,
          driver: config.repositoryDriver,
          database: config.repositoryDriver === 'mongo' ? databaseStatus() : 'n/a (memory driver)',
          uptime: Math.round(process.uptime()),
        },
      });
    },

    health(req, res) {
      const db = config.repositoryDriver === 'mongo' ? databaseStatus() : 'memory';
      const ok = db === 'connected' || db === 'memory';
      res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', database: db, uptime: process.uptime() });
    },
  };
}

module.exports = { createDashboardController };
