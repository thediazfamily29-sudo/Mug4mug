
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// Render persistent disk path or local database folder
const dbPath = process.env.DB_PATH ||
    path.join(__dirname, '..', 'data', 'mug4mug.sqlite');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

// Enable safer database settings
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create permanent tables
db.exec(`
    CREATE TABLE IF NOT EXISTS exchanges (
        id TEXT PRIMARY KEY,
        user1 TEXT NOT NULL,
        user2 TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        approved INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        reporter TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
`);

const createExchangeStatement = db.prepare(`
    INSERT INTO exchanges (id, user1, user2, status, approved)
    VALUES (?, ?, ?, ?, ?)
`);

const createReportStatement = db.prepare(`
    INSERT INTO reports (id, reporter, reason)
    VALUES (?, ?, ?)
`);

const DatabaseAPI = {
    createExchange(id, user1, user2) {
        createExchangeStatement.run(id, user1, user2, 'pending', 0);
        return this.getExchange(id);
    },

    getExchange(id) {
        return db.prepare(
            'SELECT * FROM exchanges WHERE id = ?'
        ).get(id) || null;
    },

    updateExchange(id, status) {
        db.prepare(
            'UPDATE exchanges SET status = ? WHERE id = ?'
        ).run(status, id);

        return this.getExchange(id);
    },

    approveExchange(id) {
        db.prepare(
            'UPDATE exchanges SET approved = 1 WHERE id = ?'
        ).run(id);

        return this.getExchange(id);
    },

    deleteExchange(id) {
        return db.prepare(
            'DELETE FROM exchanges WHERE id = ?'
        ).run(id).changes > 0;
    },

    getAllExchanges() {
        return db.prepare(
            'SELECT * FROM exchanges ORDER BY created_at DESC'
        ).all();
    },

    createReport(id, reporter, reason) {
        createReportStatement.run(id, reporter, reason);
        return this.getReport(id);
    },

    getReport(id) {
        return db.prepare(
            'SELECT * FROM reports WHERE id = ?'
        ).get(id) || null;
    },

    getAllReports() {
        return db.prepare(
            'SELECT * FROM reports ORDER BY created_at DESC'
        ).all();
    },

    close() {
        db.close();
    }
};

module.exports = DatabaseAPI;
