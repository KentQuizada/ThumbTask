// Run with: npm test
// Uses REPOSITORY_DRIVER=memory, so no database is needed.
// This works only because of the Repository pattern.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { createRepositories } = require('../src/repositories');
const { TaskEventBus, EVENTS } = require('../src/events/TaskEventBus');
const TaskService = require('../src/services/TaskService');
const ValidationError = require('../src/utils/ValidationError');

const silent = { log() {}, error() {} };
const config = { env: 'test', port: 0, appName: 'ThumbTask', repositoryDriver: 'memory' };
let server, base, ctx;

before(async () => {
  ctx = createApp(config, { logger: silent });
  server = ctx.app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const form = (data) => ({ method: 'POST', body: new URLSearchParams(data), redirect: 'manual' });
const tick = () => new Promise((r) => setImmediate(r));
// Creating a task redirects to /board?new=<id> (the board pins it with an animation).
const createdId = (res) => new URL(res.headers.get('location'), base).searchParams.get('new');

// ---- Repository pattern -------------------------------------------------

test('memory repositories implement the same contract as mongo ones', () => {
  const mongo = createRepositories('mongo');
  const memory = createRepositories('memory');
  for (const key of ['tasks', 'members', 'activities']) {
    for (const method of ['findAll', 'create', 'count']) {
      assert.equal(typeof mongo[key][method], 'function', `mongo.${key}.${method}`);
      assert.equal(typeof memory[key][method], 'function', `memory.${key}.${method}`);
    }
  }
  assert.throws(() => createRepositories('oracle'), /Unknown REPOSITORY_DRIVER/);
});

test('TaskService works with any repository (dependency injection)', async () => {
  const repos = createRepositories('memory');
  const service = new TaskService({ taskRepository: repos.tasks, memberRepository: repos.members, eventBus: new TaskEventBus() });
  const task = await service.create({ title: 'Injected', priority: 'high' });
  assert.equal(task.status, 'todo');
  assert.equal((await service.list({ priority: 'high' })).length, 1);
  await assert.rejects(service.create({ title: '' }), ValidationError);
});

// ---- Observer pattern ---------------------------------------------------

test('status change notifies observers and writes the activity log', async () => {
  const bus = new TaskEventBus();
  const seen = [];
  bus.subscribe({ name: 'spy', handles: { [EVENTS.TASK_STATUS_CHANGED]: (p) => seen.push(`${p.from}->${p.to}`) } });
  const repos = createRepositories('memory');
  const service = new TaskService({ taskRepository: repos.tasks, memberRepository: repos.members, eventBus: bus });
  const t = await service.create({ title: 'Observe me' });
  await service.changeStatus(t.id, 'in_progress');
  await service.changeStatus(t.id, 'done');
  assert.deepEqual(seen, ['todo->in_progress', 'in_progress->done']);
});

// ---- HTTP / MVC ---------------------------------------------------------

test('health endpoint responds', async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'ok');
});

test('full CRUD flow through the web UI', async () => {
  // create member
  let res = await fetch(`${base}/members`, form({ name: 'Dana Lim', email: 'dana@example.com', role: 'Dev' }));
  assert.equal(res.status, 302);
  const member = (await ctx.repositories.members.findAll())[0];

  // create task
  res = await fetch(`${base}/tasks`, form({ title: 'Containerize app', priority: 'high', status: 'todo', assignee: member.id, dueDate: '2026-12-20' }));
  assert.equal(res.status, 302);
  const id = createdId(res);
  assert.ok(id, 'redirects to the board with the new id');

  // read
  res = await fetch(`${base}/tasks/${id}`);
  let html = await res.text();
  assert.match(html, /Containerize app/);
  assert.match(html, /Dana Lim/);

  // list + filter
  html = await (await fetch(`${base}/tasks?priority=high&search=contain`)).text();
  assert.match(html, /Containerize app/);
  html = await (await fetch(`${base}/tasks?priority=low`)).text();
  assert.doesNotMatch(html, /Containerize app/);

  // update via method-override PUT
  res = await fetch(`${base}/tasks/${id}?_method=PUT`, form({ title: 'Containerize the app', priority: 'medium', status: 'in_progress', assignee: member.id }));
  assert.equal(res.status, 302);
  assert.equal((await ctx.repositories.tasks.findById(id)).status, 'in_progress');

  // status PATCH
  res = await fetch(`${base}/tasks/${id}/status?_method=PATCH`, form({ status: 'done' }));
  assert.equal(res.status, 302);

  // board + dashboard + activity + system render
  for (const path of ['/', '/board', '/activity', '/system', '/members', '/tasks/new', `/tasks/${id}/edit`, `/members/${member.id}/edit`]) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200, path);
  }

  await tick();
  html = await (await fetch(`${base}/activity`)).text();
  assert.match(html, /moved from In Progress to Done/);
  assert.match(html, /Dana Lim joined the team/);

  // delete member -> task becomes unassigned
  await fetch(`${base}/members/${member.id}?_method=DELETE`, form({}));
  assert.equal((await ctx.repositories.tasks.findById(id)).assignee, null);

  // delete task
  res = await fetch(`${base}/tasks/${id}?_method=DELETE`, form({}));
  assert.equal(res.status, 302);
  assert.equal(await ctx.repositories.tasks.findById(id), null);
});

test('notes keep their paper, pin and tag; bad values are rejected', async () => {
  let res = await fetch(`${base}/tasks`, form({ title: 'Kraft note', paper: 'kraft', pin: 'tape', tag: 'docs' }));
  assert.equal(res.status, 302);
  const id = createdId(res);
  const saved = await ctx.repositories.tasks.findById(id);
  assert.deepEqual([saved.paper, saved.pin, saved.tag], ['kraft', 'tape', 'docs']);

  const html = await (await fetch(`${base}/board`)).text();
  assert.match(html, /paper-kraft/);
  assert.match(html, /Kraft note/);
  assert.match(await (await fetch(`${base}/tasks?search=docs`)).text(), /Kraft note/); // search covers tags

  res = await fetch(`${base}/tasks`, form({ title: 'Bad paper', paper: 'glass' }));
  assert.equal(res.status, 422);
  res = await fetch(`${base}/tasks`, form({ title: 'Bad pin', pin: 'purple' }));
  assert.equal(res.status, 422);
});

test('red strings: a task can wait for another, without loops', async () => {
  const make = async (data) => createdId(await fetch(`${base}/tasks`, form(data)));
  const a = await make({ title: 'String A' });
  const b = await make({ title: 'String B', blockedBy: a });
  assert.equal((await ctx.repositories.tasks.findById(b)).blockedBy, a);

  const html = await (await fetch(`${base}/board`)).text();
  assert.match(html, new RegExp(`data-blocked-by="${a}"`));
  assert.match(html, /Waiting on/);

  // unknown task, itself, and a loop (A waits for B while B waits for A) are rejected
  assert.equal((await fetch(`${base}/tasks`, form({ title: 'Ghost', blockedBy: 'doesnotexist' }))).status, 422);
  assert.equal((await fetch(`${base}/tasks/${a}?_method=PUT`, form({ title: 'String A', blockedBy: a }))).status, 422);
  const loop = await fetch(`${base}/tasks/${a}?_method=PUT`, form({ title: 'String A', blockedBy: b }));
  assert.equal(loop.status, 422);
  assert.match(await loop.text(), /loop/);

  // deleting A cuts the string on B
  await fetch(`${base}/tasks/${a}?_method=DELETE`, form({}));
  assert.equal((await ctx.repositories.tasks.findById(b)).blockedBy, null);
});

test('wall calendar lists open tasks due this week', () => {
  const { buildCalendar } = require('../src/controllers/dashboardController');
  const now = new Date(2026, 11, 12);
  const due = (d) => new Date(Date.UTC(2026, 11, d));
  const cal = buildCalendar([
    { id: '1', title: 'Late', status: 'todo', dueDate: due(10) },
    { id: '2', title: 'Today', status: 'in_progress', dueDate: due(12) },
    { id: '3', title: 'Friday', status: 'todo', dueDate: due(18) },
    { id: '4', title: 'Next month', status: 'todo', dueDate: due(30) },
    { id: '5', title: 'Finished', status: 'done', dueDate: due(13) },
  ], now);
  assert.equal(cal.day, 12);
  assert.equal(cal.week.length, 7);
  assert.deepEqual(cal.due.map((t) => [t.title, t.label]), [['Late', 'overdue'], ['Today', 'today'], ['Friday', 'Fr']]);
  assert.equal(cal.week[0].count, 1);
});

test('validation errors re-render the form with 422', async () => {
  let res = await fetch(`${base}/tasks`, form({ title: '' }));
  assert.equal(res.status, 422);
  assert.match(await res.text(), /Title is required/);
  res = await fetch(`${base}/members`, form({ name: 'X', email: 'not-an-email' }));
  assert.equal(res.status, 422);
});

test('unknown pages and ids return 404', async () => {
  assert.equal((await fetch(`${base}/nope`)).status, 404);
  assert.equal((await fetch(`${base}/tasks/doesnotexist`)).status, 404);
});

test('member photos: upload, serve, reject bad files, remove', async () => {
  // A 1x1 PNG, as the browser would send it after cropping.
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const res = await fetch(`${base}/members`, form({ name: 'Photo Person', email: 'photo@thumbtask.local', photo: `data:image/png;base64,${png}` }));
  assert.equal(res.status, 302);
  const member = await ctx.repositories.members.findByEmail('photo@thumbtask.local');
  assert.ok(member.photoAt, 'photoAt is set');
  assert.equal(member.photo, undefined, 'the photo never travels with the member');

  const photo = await fetch(`${base}/members/${member.id}/photo`);
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), Buffer.from(png, 'base64'));
  assert.match(await (await fetch(`${base}/members`)).text(), new RegExp(`/members/${member.id}/photo\\?v=`));

  // Only images are accepted.
  const bad = await fetch(`${base}/members/${member.id}?_method=PUT`, form({ name: 'Photo Person', email: 'photo@thumbtask.local', photo: 'data:text/html;base64,PHNjcmlwdD4=' }));
  assert.equal(bad.status, 422);
  assert.match(await bad.text(), /JPEG, PNG or WebP/);

  // Editing without a new photo keeps it; "Remove photo" takes it down.
  await fetch(`${base}/members/${member.id}?_method=PUT`, form({ name: 'Photo Person', email: 'photo@thumbtask.local', role: 'Tester' }));
  assert.equal((await fetch(`${base}/members/${member.id}/photo`)).status, 200);
  await fetch(`${base}/members/${member.id}?_method=PUT`, form({ name: 'Photo Person', email: 'photo@thumbtask.local', removePhoto: '1' }));
  assert.equal((await fetch(`${base}/members/${member.id}/photo`)).status, 404);
});
