
const db = require('./database/database');

const admin = db.prepare(
  'SELECT id FROM users WHERE username = ?'
).get('admin');

if (!admin) {
  throw new Error('Admin user not found');
}

const permissions = db.prepare(`
  SELECT id
  FROM permissions
  WHERE name IN (
    'admin',
    'viewer',
    'meetings',
    'editor',
    'schedule_upload'
  )
`).all();

const projects = db.prepare(`
  SELECT id
  FROM projects
  WHERE active = 1
`).all();

const insert = db.prepare(`
  INSERT OR IGNORE INTO user_project_permissions
  (user_id, permission_id, project_id)
  VALUES (?, ?, ?)
`);

const update = db.transaction(() => {
  for (const project of projects) {
    for (const permission of permissions) {
      insert.run(admin.id, permission.id, project.id);
    }
  }
});

update();

console.log(
  `Access updated for ${projects.length} projects and ${permissions.length} permissions.`
);
