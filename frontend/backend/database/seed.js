
const db = require('./database');
const bcrypt = require('bcryptjs');

// --------------------------------------------------
// 1. CREATE ADMIN USER
// --------------------------------------------------

const password = bcrypt.hashSync('Admin123!', 12);

const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users
    (username, password, email)
    VALUES (?, ?, ?)
`);

insertUser.run(
    'admin',
    password,
    'admin@company.com'
);

const admin = db.prepare(`
    SELECT id FROM users WHERE username = ?
`).get('admin');

// --------------------------------------------------
// 2. GET PERMISSIONS
// --------------------------------------------------

const getPermission = db.prepare(`
    SELECT id FROM permissions WHERE name = ?
`);

const viewer = getPermission.get('viewer');
const meetings = getPermission.get('meetings');
const editor = getPermission.get('editor');
const adminPermission = getPermission.get('admin');
const scheduleUpload = getPermission.get('schedule_upload');

const permissions = {
    viewer,
    meetings,
    editor,
    admin: adminPermission,
    schedule_upload: scheduleUpload
};

// Check that all permissions exist.
for (const [name, permission] of Object.entries(permissions)) {
    if (!permission) {
        throw new Error(
            `Permission "${name}" does not exist in the permissions table.`
        );
    }
}

// --------------------------------------------------
// 3. CREATE OR GET EXAMPLE PROJECT
// --------------------------------------------------

const existingProject = db.prepare(`
    SELECT id FROM projects WHERE reference = ?
`).get('PRJ-001');

let projectId;

if (existingProject) {
    projectId = existingProject.id;
} else {
    const project = db.prepare(`
        INSERT INTO projects
        (name, description, client, reference)
        VALUES (?, ?, ?, ?)
    `).run(
        'Example Project',
        'First test project',
        'Example Client',
        'PRJ-001'
    );

    projectId = Number(project.lastInsertRowid);
}

// --------------------------------------------------
// 4. ASSIGN PERMISSIONS TO USER
// --------------------------------------------------

const assignPermission = db.prepare(`
    INSERT OR IGNORE INTO user_permissions
    (user_id, permission_id)
    VALUES (?, ?)
`);

const assignProject = db.prepare(`
    INSERT OR IGNORE INTO user_project_permissions
    (user_id, permission_id, project_id)
    VALUES (?, ?, ?)
`);

// User-level permissions
for (const permission of Object.values(permissions)) {
    assignPermission.run(admin.id, permission.id);
}

// Project-level permissions
// Admin gets all these permissions for the example project.
for (const permission of Object.values(permissions)) {
    assignProject.run(
        admin.id,
        permission.id,
        projectId
    );
}

// --------------------------------------------------
// 5. CREATE EXAMPLE MEETING IF IT DOES NOT EXIST
// --------------------------------------------------

const existingMeeting = db.prepare(`
    SELECT id FROM meetings
    WHERE project_id = ?
      AND title = ?
`).get(projectId, 'Initial meeting');

if (!existingMeeting) {
    db.prepare(`
        INSERT INTO meetings
        (project_id, client, title, description, meeting_date,
         meeting_time, location, has_happened)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        projectId,
        'Example Client',
        'Initial meeting',
        'Initial project meeting',
        new Date().toISOString().slice(0, 10),
        '10:00',
        'Office',
        0
    );
}

// --------------------------------------------------
// 6. FINISHED
// --------------------------------------------------

console.log('Database initialized.');
console.log('Test username: admin');
console.log('Test password: Admin123!');
console.log('Example project ID:', projectId);
console.log('Assigned permissions:');
console.log(Object.keys(permissions).join(', '));
console.log('Schedule Builder permission: enabled');
