const Database = require('better-sqlite3');

class DatabaseService {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
  }

  initialize() {
    if (this.db) return;

    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        path TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_path ON projects(path);
    `);

    this.stmtGetAllProjects = this.db.prepare(
      'SELECT id, name, path, created_at FROM projects ORDER BY datetime(created_at) DESC, id DESC'
    );
    this.stmtAddProject = this.db.prepare(
      'INSERT INTO projects (name, path) VALUES (@name, @path)'
    );
    this.stmtRemoveProject = this.db.prepare('DELETE FROM projects WHERE id = ?');
  }

  getAllProjects() {
    this._ensureReady();
    return this.stmtGetAllProjects.all();
  }

  addProject(projectData) {
    this._ensureReady();

    const name = (projectData?.name || '').trim();
    const path = (projectData?.path || '').trim();

    if (!name) throw new Error('El nombre del proyecto es requerido');
    if (!path) throw new Error('La ruta del proyecto es requerida');

    try {
      const info = this.stmtAddProject.run({ name, path });
      return { id: info.lastInsertRowid, name, path };
    } catch (error) {
      if (String(error?.message || '').includes('UNIQUE')) {
        throw new Error('Ya existe un proyecto con esa ruta');
      }
      throw error;
    }
  }

  removeProject(projectId) {
    this._ensureReady();
    const id = Number(projectId);
    if (!Number.isFinite(id)) throw new Error('ID de proyecto inválido');

    const info = this.stmtRemoveProject.run(id);
    if (info.changes === 0) throw new Error('Proyecto no encontrado');
  }

  close() {
    if (!this.db) return;
    this.db.close();
    this.db = null;
  }

  _ensureReady() {
    if (!this.db) {
      throw new Error('La base de datos no está inicializada');
    }
  }
}

module.exports = DatabaseService;
