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
      res.render('dashboard', { title: 'Dashboard', stats, recentTasks: recentTasks.slice(0, 5), activities, calendar: buildCalendar(recentTasks) });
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

/**
 * The tear-off wall calendar: today's page, the next 7 days, and the open
 * tasks that are due this week (or already overdue).
 */
function buildCalendar(tasks, now = new Date()) {
  const DAY = 86400000;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const base = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const keyOf = (ms) => new Date(ms).toISOString().slice(0, 10);
  const todayKey = keyOf(base);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base + i * DAY);
    return { key: keyOf(d.getTime()), day: d.getUTCDate(), dow: DAYS[d.getUTCDay()].slice(0, 2), count: 0 };
  });
  const due = tasks
    .filter((t) => t.dueDate && t.status !== 'done')
    .map((t) => ({ id: t.id, title: t.title, priority: t.priority, key: keyOf(new Date(t.dueDate).getTime()) }))
    .filter((t) => t.key <= week[6].key)
    .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  week.forEach((w) => { w.count = due.filter((t) => t.key === w.key).length; });
  const today = new Date(base);
  return {
    day: today.getUTCDate(),
    yesterday: new Date(base - DAY).getUTCDate(),
    month: MONTHS[today.getUTCMonth()],
    weekday: DAYS[today.getUTCDay()],
    year: today.getUTCFullYear(),
    week,
    due: due.slice(0, 5).map((t) => ({ ...t, overdue: t.key < todayKey, today: t.key === todayKey, label: t.key < todayKey ? 'overdue' : t.key === todayKey ? 'today' : week.find((w) => w.key === t.key).dow })),
    more: Math.max(0, due.length - 5),
  };
}

module.exports = { createDashboardController, buildCalendar };
