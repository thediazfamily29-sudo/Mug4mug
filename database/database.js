const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// =========================================
// DATABASE CONNECTION
// =========================================

const dbPath = process.env.DB_PATH ||
    path.join(__dirname, '..', 'data', 'mug4mug.sqlite');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

// =========================================
// DATABASE TABLES
// =========================================

db.exec(`
    CREATE TABLE IF NOT EXISTS exchanges (
        id TEXT PRIMARY KEY,
        user1 TEXT NOT NULL,
        user2 TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        approved INTEGER NOT NULL DEFAULT 0,
        published INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS reports (
        id TEXT PRIMARY KEY,
        reporter TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS submissions (
        id TEXT PRIMARY KEY,
        exchange_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        attachment_url TEXT NOT NULL,
        consent_to_publish INTEGER NOT NULL DEFAULT 0,
        moderator_approved INTEGER NOT NULL DEFAULT 0,
        submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (exchange_id)
            REFERENCES exchanges(id)
            ON DELETE CASCADE,

        UNIQUE(exchange_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS tickets (
        id TEXT PRIMARY KEY,
        guild_id TEXT NOT NULL,
        channel_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        closed_at TEXT
    );
`);

// =========================================
// DATABASE MIGRATIONS
// =========================================

function addColumnIfMissing(table, column, definition) {
    const columns = db.prepare(
        `PRAGMA table_info(${table})`
    ).all().map(row => row.name);

    if (!columns.includes(column)) {
        db.exec(
            `ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`
        );
    }
}

addColumnIfMissing(
    'exchanges',
    'published',
    'INTEGER NOT NULL DEFAULT 0'
);

// =========================================
// EXCHANGES
// =========================================

function createExchange(id, user1, user2) {
    if (!id || !user1 || !user2) {
        throw new Error('Missing exchange information.');
    }

    if (user1 === user2) {
        throw new Error('An exchange requires two different users.');
    }

    db.prepare(`
        INSERT INTO exchanges (id, user1, user2, status, approved)
        VALUES (?, ?, ?, 'pending', 0)
    `).run(id, user1, user2);

    return getExchange(id);
}

function getExchange(id) {
    return db.prepare(`
        SELECT * FROM exchanges WHERE id = ?
    `).get(id) || null;
}

function updateExchange(id, status) {
    if (!id || !status) {
        throw new Error('Exchange ID and status are required.');
    }

    db.prepare(`
        UPDATE exchanges
        SET status = ?
        WHERE id = ?
    `).run(status, id);

    return getExchange(id);
}

function approveExchange(id) {
    db.prepare(`
        UPDATE exchanges
        SET approved = 1
        WHERE id = ?
    `).run(id);

    return getExchange(id);
}

function markPublished(id) {
    db.prepare(`
        UPDATE exchanges
        SET published = 1, status = 'published'
        WHERE id = ?
    `).run(id);

    return getExchange(id);
}

function deleteExchange(id) {
    return db.prepare(`
        DELETE FROM exchanges WHERE id = ?
    `).run(id).changes > 0;
}

function getAllExchanges() {
    return db.prepare(`
        SELECT * FROM exchanges
        ORDER BY created_at DESC
    `).all();
}

// =========================================
// SUBMISSIONS
// =========================================

function createSubmission(id, exchangeId, userId, attachmentUrl) {
    if (!id || !exchangeId || !userId || !attachmentUrl) {
        throw new Error('Missing submission information.');
    }

    const exchange = getExchange(exchangeId);

    if (!exchange) {
        throw new Error('Exchange not found.');
    }

    if (
        ['cancelled', 'published', 'closed'].includes(exchange.status) ||
        exchange.published
    ) {
        throw new Error('This exchange is no longer accepting submissions.');
    }

    if (![exchange.user1, exchange.user2].includes(userId)) {
        throw new Error('You are not part of this exchange.');
    }

    db.prepare(`
        INSERT INTO submissions (
            id,
            exchange_id,
            user_id,
            attachment_url
        )
        VALUES (?, ?, ?, ?)
    `).run(id, exchangeId, userId, attachmentUrl);

    return getSubmission(exchangeId, userId);
}

function getSubmission(exchangeId, userId) {
    return db.prepare(`
        SELECT * FROM submissions
        WHERE exchange_id = ? AND user_id = ?
    `).get(exchangeId, userId) || null;
}

function getSubmissionById(id) {
    return db.prepare(`
        SELECT * FROM submissions
        WHERE id = ?
    `).get(id) || null;
}

function getExchangeSubmissions(exchangeId) {
    return db.prepare(`
        SELECT * FROM submissions
        WHERE exchange_id = ?
        ORDER BY submitted_at ASC
    `).all(exchangeId);
}

function givePublicationConsent(exchangeId, userId) {
    return db.prepare(`
        UPDATE submissions
        SET consent_to_publish = 1
        WHERE exchange_id = ? AND user_id = ?
    `).run(exchangeId, userId).changes > 0;
}

function removePublicationConsent(exchangeId, userId) {
    return db.prepare(`
        UPDATE submissions
        SET consent_to_publish = 0
        WHERE exchange_id = ? AND user_id = ?
    `).run(exchangeId, userId).changes > 0;
}

function approveSubmission(exchangeId, userId) {
    return db.prepare(`
        UPDATE submissions
        SET moderator_approved = 1
        WHERE exchange_id = ? AND user_id = ?
    `).run(exchangeId, userId).changes > 0;
}

// =========================================
// REPORTS
// =========================================

function createReport(id, reporter, reason) {
    if (!id || !reporter || !reason) {
        throw new Error('Missing report information.');
    }

    db.prepare(`
        INSERT INTO reports (id, reporter, reason)
        VALUES (?, ?, ?)
    `).run(id, reporter, reason);

    return getReport(id);
}

function getReport(id) {
    return db.prepare(`
        SELECT * FROM reports WHERE id = ?
    `).get(id) || null;
}

function getAllReports() {
    return db.prepare(`
        SELECT * FROM reports
        ORDER BY created_at DESC
    `).all();
}

// =========================================
// SUPPORT TICKETS
// =========================================

function createTicket(id, guildId, channelId, userId) {
    if (!id || !guildId || !channelId || !userId) {
        throw new Error('Missing ticket information.');
    }

    const existing = getOpenTicketForUser(guildId, userId);

    if (existing) {
        throw new Error('This user already has an open ticket.');
    }

    db.prepare(`
        INSERT INTO tickets (id, guild_id, channel_id, user_id)
        VALUES (?, ?, ?, ?)
    `).run(id, guildId, channelId, userId);

    return getTicket(id);
}

function getTicket(id) {
    return db.prepare(`
        SELECT * FROM tickets WHERE id = ?
    `).get(id) || null;
}

function getTicketByChannel(channelId) {
    return db.prepare(`
        SELECT * FROM tickets WHERE channel_id = ?
    `).get(channelId) || null;
}

function getOpenTicketForUser(guildId, userId) {
    return db.prepare(`
        SELECT * FROM tickets
        WHERE guild_id = ?
        AND user_id = ?
        AND status = 'open'
        LIMIT 1
    `).get(guildId, userId) || null;
}

function closeTicket(id) {
    return db.prepare(`
        UPDATE tickets
        SET status = 'closed',
            closed_at = CURRENT_TIMESTAMP
        WHERE id = ? AND status = 'open'
    `).run(id).changes > 0;
}

// =========================================
// DATABASE API
// =========================================

const DatabaseAPI = {
    // Exchanges
    createExchange,
    getExchange,
    updateExchange,
    approveExchange,
    markPublished,
    deleteExchange,
    getAllExchanges,

    // Submissions
    createSubmission,
    getSubmission,
    getSubmissionById,
    getExchangeSubmissions,
    givePublicationConsent,
    removePublicationConsent,
    approveSubmission,

    // Reports
    createReport,
    getReport,
    getAllReports,

    // Tickets
    createTicket,
    getTicket,
    getTicketByChannel,
    getOpenTicketForUser,
    closeTicket,

    // Close database connection
    close() {
        if (db.open) {
            db.close();
        }
    }
};

// =========================================
// NESTED COMPATIBILITY API
// =========================================

DatabaseAPI.exchanges = {
    createExchange,
    getExchange,
    updateExchange,
    approveExchange,
    markPublished,
    deleteExchange,
    getAllExchanges
};

DatabaseAPI.submissions = {
    createSubmission,
    getSubmission,
    getSubmissionById,
    getExchangeSubmissions,
    givePublicationConsent,
    removePublicationConsent,
    approveSubmission
};

DatabaseAPI.reports = {
    createReport,
    getReport,
    getAllReports
};

DatabaseAPI.tickets = {
    createTicket,
    getTicket,
    getTicketByChannel,
    getOpenTicketForUser,
    closeTicket
};

module.exports = DatabaseAPI;
