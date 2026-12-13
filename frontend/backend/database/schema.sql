PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    email TEXT,
    active BOOLEAN DEFAULT 1
);

CREATE TABLE IF NOT EXISTS permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS user_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    permission_id INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(permission_id) REFERENCES permissions(id),
    UNIQUE(user_id, permission_id)
);

CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    client TEXT,
    reference TEXT,
    active BOOLEAN DEFAULT 1
);

CREATE TABLE IF NOT EXISTS user_project_permissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    permission_id INTEGER NOT NULL,
    project_id INTEGER NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(permission_id) REFERENCES permissions(id),
    FOREIGN KEY(project_id) REFERENCES projects(id),
    UNIQUE(user_id, permission_id, project_id)
);

CREATE TABLE IF NOT EXISTS meetings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    client TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    meeting_date TEXT NOT NULL,
    meeting_time TEXT,
    location TEXT,
    has_happened BOOLEAN DEFAULT 0,
    FOREIGN KEY(project_id) REFERENCES projects(id)
);

CREATE TABLE IF NOT EXISTS project_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    version INTEGER NOT NULL,
    schedule_json TEXT NOT NULL,
    input_json TEXT NOT NULL,
    solver_hash TEXT,
    solver_status TEXT,
    created_by INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id),
    FOREIGN KEY (created_by) REFERENCES users(id),
    UNIQUE(project_id, version)
);

INSERT OR IGNORE INTO permissions(name, description)
VALUES
('viewer', 'View project information'),
('meetings', 'View and edit project meetings'),
('editor', 'Edit project information'),
('schedule_upload', 'Upload and generate project schedules'),
('admin', 'Full administrative access');