const path = require('path');
const express = require('express');
const methodOverride = require('method-override');

const { createRepositories } = require('./repositories');
const { TaskEventBus } = require('./events/TaskEventBus');
const { createActivityLogObserver } = require('./observers/activityLogObserver');
const { createConsoleNotifierObserver } = require('./observers/consoleNotifierObserver');
const TaskService = require('./services/TaskService');
const MemberService = require('./services/MemberService');
const { createTaskController } = require('./controllers/taskController');
const { createMemberController } = require('./controllers/memberController');
const { createDashboardController } = require('./controllers/dashboardController');
const { createRouter } = require('./routes');

/**
 * Composition root: wires repositories -> services -> controllers -> routes.
 * Returns the Express app plus the pieces tests and server.js need.
 */
function createApp(config, { logger = console } = {}) {
  // 1. Repository layer (the only place that knows about storage)
  const repositories = createRepositories(config.repositoryDriver);

  // 2. Observer pattern: event bus + observers
  const eventBus = new TaskEventBus();
  eventBus.subscribe(createActivityLogObserver(repositories.activities));
  eventBus.subscribe(createConsoleNotifierObserver(logger));

  // 3. Services receive repositories by injection
  const taskService = new TaskService({ taskRepository: repositories.tasks, memberRepository: repositories.members, eventBus });
  const memberService = new MemberService({ memberRepository: repositories.members, taskRepository: repositories.tasks, eventBus });

  // 4. Controllers + routes
  const controllers = {
    dashboard: createDashboardController({ taskService, repositories, config }),
    tasks: createTaskController({ taskService, memberService }),
    members: createMemberController({ memberService }),
  };

  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.disable('x-powered-by');

  // Member photos arrive as base64 in the form body, so allow more than the 100 KB default.
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(express.json());
  app.use(methodOverride('_method'));
  app.use(express.static(path.join(__dirname, 'public')));
  // Handwriting fonts are bundled from npm packages, so the app works offline in Docker.
  for (const font of ['caveat', 'permanent-marker', 'special-elite']) {
    app.use(`/fonts/${font}`, express.static(path.join(path.dirname(require.resolve(`@fontsource/${font}/package.json`)), 'files'), { maxAge: '30d' }));
  }

  app.locals.appName = config.appName;
  // The team that built ThumbTask (shown in the footer and on the System page).
  app.locals.developers = [
    // Add a surname or a role (e.g. role: 'Backend') and it shows up on the System page.
    { name: 'Kent', role: '', photo: '/img/team/kent.jpg' },
    { name: 'Cedric', role: '', photo: '/img/team/cedric.jpg' },
    { name: 'Melykris', role: '', photo: '/img/team/melykris.jpg' },
  ];
  // Changes on every start, so browsers fetch fresh CSS/JS after a rebuild.
  app.locals.assetVersion = Date.now().toString(36);
  app.locals.labels = {
    status: { todo: 'To Do', in_progress: 'In Progress', done: 'Done' },
    priority: { low: 'Low', medium: 'Medium', high: 'High' },
  };
  app.locals.fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
  app.locals.fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }) : '');
  // UI helpers: avatar initials, a stable colour per name, and overdue detection.
  app.locals.initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  app.locals.hue = (name = '') => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  // A member's photo URL changes whenever the photo does, so browsers can cache it forever.
  app.locals.photoUrl = (m) => (m && m.id && m.photoAt ? `/members/${m.id}/photo?v=${new Date(m.photoAt).getTime().toString(36)}` : null);
  // How a note looks on the cork board. Tasks saved before these fields existed
  // get a paper, pin and tilt derived from their id, so they stay the same on every load.
  const { PAPERS, PINS } = require('./models/Task');
  app.locals.paperLabels = { yellow: 'Yellow sticky', pink: 'Pink sticky', mint: 'Mint sticky', index: 'Index card', notebook: 'Notebook page', kraft: 'Kraft tag' };
  app.locals.pinLabels = { red: 'Red pin', blue: 'Blue pin', green: 'Green pin', yellow: 'Yellow pin', tape: 'Tape' };
  app.locals.noteLook = (task) => {
    const seed = [...String(task.id || task.title || '')].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381);
    return {
      paper: PAPERS.includes(task.paper) ? task.paper : PAPERS[seed % PAPERS.length],
      pin: PINS.includes(task.pin) ? task.pin : PINS[(seed >>> 3) % PINS.length],
      tilt: ((seed >>> 6) % 70) / 10 - 3.5, // -3.5deg .. +3.4deg
    };
  };
  app.locals.isOverdue = (task) => Boolean(task.dueDate && task.status !== 'done' && new Date(task.dueDate) < new Date(new Date().toDateString()));

  app.use((req, res, next) => {
    res.locals.currentPath = req.path;
    res.locals.msg = req.query.msg || '';
    next();
  });

  app.use(createRouter(controllers));

  app.use((req, res) => res.status(404).render('error', { title: 'Not Found', status: 404, message: 'The page or record you requested was not found.' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    logger.error(`[error] ${err.stack || err.message}`);
    res.status(500).render('error', { title: 'Server Error', status: 500, message: 'Something went wrong. Check the container logs.' });
  });

  return { app, repositories, taskService, memberService, eventBus };
}

module.exports = { createApp };
