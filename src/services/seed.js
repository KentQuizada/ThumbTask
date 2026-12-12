/**
 * Inserts a few sample members and tasks the first time the app starts
 * against an empty database, so the demo has data to show.
 */
async function seedIfEmpty({ repositories, taskService, memberService }) {
  if ((await repositories.members.count()) > 0 || (await repositories.tasks.count()) > 0) return false;

  const ana = await memberService.create({ name: 'Ana Reyes', email: 'ana@taskflow.local', role: 'Project Lead' });
  const ben = await memberService.create({ name: 'Ben Cruz', email: 'ben@taskflow.local', role: 'Developer' });
  const carla = await memberService.create({ name: 'Carla Santos', email: 'carla@taskflow.local', role: 'QA Tester' });

  const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

  await taskService.create({ title: 'Write the Dockerfile', description: 'Use node:20-alpine, run as non-root user.', status: 'done', priority: 'high', assignee: ben.id, dueDate: inDays(-2), tag: 'docker', paper: 'index', pin: 'blue' });
  await taskService.create({ title: 'Set up Docker Compose with MongoDB', description: 'web + mongo services, named volume for data.', status: 'in_progress', priority: 'high', assignee: ben.id, dueDate: inDays(1), tag: 'docker', paper: 'yellow', pin: 'red' });
  await taskService.create({ title: 'Document the Repository pattern', description: 'Diagram, code snippets, benefits and limitations.', status: 'in_progress', priority: 'medium', assignee: ana.id, dueDate: inDays(3), tag: 'docs', paper: 'notebook', pin: 'tape' });
  await taskService.create({ title: 'Test README steps on a clean machine', description: 'Follow README from scratch and note any missing steps.', status: 'todo', priority: 'medium', assignee: carla.id, dueDate: inDays(5), tag: 'testing', paper: 'mint', pin: 'green' });
  await taskService.create({ title: 'Record demonstration video', description: 'Upload to YouTube as Unlisted.', status: 'todo', priority: 'low', assignee: null, dueDate: inDays(8), tag: 'video', paper: 'kraft', pin: 'yellow' });

  console.log('[seed] Inserted sample members and tasks');
  return true;
}

module.exports = { seedIfEmpty };
