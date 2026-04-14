const Database = require('better-sqlite3');
const fs = require('fs');

class DatabaseService {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.db = null;
    this.stmtGetAllProjects = null;
    this.stmtAddProject = null;
    this.stmtRemoveProject = null;
    this.stmtGetSetting = null;
    this.stmtSetSetting = null;
    this.ioRetryDone = false;
  }

  initialize() {
    if (this.db) return;
    try {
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

        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);

      this.stmtGetAllProjects = this.db.prepare(
        'SELECT id, name, path, created_at FROM projects ORDER BY datetime(created_at) DESC, id DESC'
      );
      this.stmtAddProject = this.db.prepare(
        'INSERT INTO projects (name, path) VALUES (@name, @path)'
      );
      this.stmtRemoveProject = this.db.prepare('DELETE FROM projects WHERE id = ?');

      this.stmtGetSetting = this.db.prepare('SELECT value FROM settings WHERE key = ?');
      this.stmtSetSetting = this.db.prepare(`
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
      `);
    } catch (error) {
      try {
        this.db?.close();
      } catch {
      }
      this.db = null;
      this.stmtGetAllProjects = null;
      this.stmtAddProject = null;
      this.stmtRemoveProject = null;
      this.stmtGetSetting = null;
      this.stmtSetSetting = null;

      const code = String(error?.code || '');
      const msg = String(error?.message || '');
      const isIoError = code.startsWith('SQLITE_IOERR') || msg.toLowerCase().includes('disk i/o');
      const canMove = this.dbPath && this.dbPath !== ':memory:' && typeof this.dbPath === 'string';

      if (!this.ioRetryDone && isIoError && canMove && fs.existsSync(this.dbPath)) {
        this.ioRetryDone = true;
        const suffix = `.corrupt-${Date.now()}`;
        const tryMove = (p) => {
          try {
            if (fs.existsSync(p)) fs.renameSync(p, `${p}${suffix}`);
          } catch {
          }
        };
        tryMove(this.dbPath);
        tryMove(`${this.dbPath}-wal`);
        tryMove(`${this.dbPath}-shm`);
        this.initialize();
        return;
      }

      throw error;
    }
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

  getSetting(key) {
    this._ensureReady();
    const k = (key || '').toString();
    if (!k) throw new Error('Key inválida');
    const row = this.stmtGetSetting.get(k);
    return row?.value ?? null;
  }

  setSetting(key, value) {
    this._ensureReady();
    const k = (key || '').toString();
    if (!k) throw new Error('Key inválida');
    const v = (value ?? '').toString();
    this.stmtSetSetting.run(k, v);
    return { success: true };
  }

  close() {
    if (!this.db) return;
    this.db.close();
    this.db = null;
  }

  _ensureReady() {
    if (!this.db) throw new Error('La base de datos no está inicializada');
    if (!this.stmtGetAllProjects || !this.stmtAddProject || !this.stmtRemoveProject || !this.stmtGetSetting || !this.stmtSetSetting) {
      throw new Error('La base de datos no está lista');
    }
  }
}

module.exports = DatabaseService;
