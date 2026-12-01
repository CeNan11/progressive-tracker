var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// api/index.ts
var index_exports = {};
__export(index_exports, {
  default: () => handler
});
module.exports = __toCommonJS(index_exports);

// server/src/app.ts
var import_express8 = __toESM(require("express"));
var import_cors = __toESM(require("cors"));

// server/src/services/authService.ts
var import_crypto = __toESM(require("crypto"));
var SESSION_TTL_DAYS = 30;
function hashPassword(password) {
  const salt = import_crypto.default.randomBytes(16).toString("hex");
  const derived = import_crypto.default.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = import_crypto.default.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return import_crypto.default.timingSafeEqual(keyBuf, derivedBuf);
}
async function createSession(db, userId) {
  const token = import_crypto.default.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1e3).toISOString();
  await db.execute(
    `INSERT INTO user_sessions (token, user_id, expires_at) VALUES (?, ?, ?)`,
    [token, userId, expiresAt]
  );
  return token;
}
function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const queryToken = req.query.token;
  if (typeof queryToken === "string" && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}
async function getUserByToken(db, token) {
  const row = await db.queryOne(
    `SELECT u.id, u.username, u.email, u.created_at, s.expires_at
     FROM user_sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.token = ?`,
    [token]
  );
  if (!row) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() < Date.now()) {
    await db.execute("DELETE FROM user_sessions WHERE token = ?", [token]);
    return null;
  }
  return {
    id: Number(row.id),
    username: row.username,
    email: row.email ?? null,
    created_at: row.created_at
  };
}
async function hasUnclaimedOwner(db) {
  const owner = await db.queryOne(
    "SELECT id, password_hash FROM users WHERE id = 1"
  );
  if (!owner || owner.password_hash) return false;
  const sessions = await db.queryOne(
    "SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = 1"
  );
  const exercises = await db.queryOne(
    "SELECT COUNT(*) as count FROM exercises WHERE user_id = 1"
  );
  return Number(sessions?.count || 0) > 0 || Number(exercises?.count || 0) > 0;
}
function requireAuth(db) {
  return async (req, res, next) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authentication required. Please sign in." });
      }
      const user = await getUserByToken(db, token);
      if (!user) {
        return res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
      }
      req.userId = user.id;
      req.user = user;
      next();
    } catch (err) {
      res.status(500).json({ error: err.message || "Authentication check failed." });
    }
  };
}
function getReqUserId(req) {
  const userId = req.userId;
  if (!userId) {
    throw new Error("Unauthorized: missing authenticated user context.");
  }
  return userId;
}

// server/src/routes/auth.ts
var import_express = require("express");

// server/src/db/seed.ts
var STARTER_TEMPLATES = [
  { key: "arms", name: "Arms", description: "Preacher Curls, Skull Crushers, Front Raise, Lateral Raise" },
  { key: "back", name: "Back", description: "Wide Dumbbell Row, Close Dumbbell Row, Shrugs" },
  { key: "legs", name: "Legs", description: "RDL, Squats" }
];
var STARTER_EXERCISES = [
  { key: "preacher", templateKey: "arms", order: 1, name: "Preacher Curls", muscle_group: "Biceps", weight: 10, min: 8, max: 12, notes: "Arms workout exercise 1" },
  { key: "skull", templateKey: "arms", order: 2, name: "Skull Crushers", muscle_group: "Triceps", weight: 10, min: 8, max: 12, notes: "Arms workout exercise 2" },
  { key: "front_raise", templateKey: "arms", order: 3, name: "Front Raise", muscle_group: "Shoulders", weight: 10, min: 8, max: 12, notes: "Arms workout exercise 3" },
  { key: "lat_raise", templateKey: "arms", order: 4, name: "Lateral Raise", muscle_group: "Shoulders", weight: 10, min: 8, max: 12, notes: "Arms workout exercise 4" },
  { key: "wide_row", templateKey: "back", order: 1, name: "Wide Dumbell Row", muscle_group: "Back", weight: 10, min: 8, max: 12, notes: "Back workout exercise 1" },
  { key: "close_row", templateKey: "back", order: 2, name: "Close Dumbell row", muscle_group: "Back", weight: 10, min: 8, max: 12, notes: "Back workout exercise 2" },
  { key: "shrugs", templateKey: "back", order: 3, name: "Shrugs", muscle_group: "Back", weight: 10, min: 8, max: 12, notes: "Back workout exercise 3" },
  { key: "rdl", templateKey: "legs", order: 1, name: "RDL", muscle_group: "Legs", weight: 10, min: 8, max: 12, notes: "Legs workout exercise 1" },
  { key: "squats", templateKey: "legs", order: 2, name: "Squats", muscle_group: "Legs", weight: 10, min: 8, max: 12, notes: "Legs workout exercise 2" }
];
var STARTER_SCHEDULE = [
  { cycle_order: 1, workout_type: "Arms", templateKey: "arms" },
  { cycle_order: 2, workout_type: "Back", templateKey: "back" },
  { cycle_order: 3, workout_type: "Legs", templateKey: "legs" },
  { cycle_order: 4, workout_type: "Rest", templateKey: null },
  { cycle_order: 5, workout_type: "Arms", templateKey: "arms" },
  { cycle_order: 6, workout_type: "Back", templateKey: "back" }
];
async function seedUserDefaults(db, userId, resetExisting = false) {
  await db.transaction(async (tx) => {
    if (resetExisting) {
      await tx.execute(
        `DELETE FROM set_logs WHERE exercise_log_id IN (
           SELECT el.id FROM exercise_logs el
           JOIN workout_sessions ws ON el.session_id = ws.id
           WHERE ws.user_id = ?
         )`,
        [userId]
      );
      await tx.execute(
        `DELETE FROM exercise_logs WHERE session_id IN (
           SELECT id FROM workout_sessions WHERE user_id = ?
         )`,
        [userId]
      );
      await tx.execute("DELETE FROM workout_sessions WHERE user_id = ?", [userId]);
      await tx.execute(
        `DELETE FROM template_exercises WHERE template_id IN (
           SELECT id FROM workout_templates WHERE user_id = ?
         )`,
        [userId]
      );
      await tx.execute("DELETE FROM scheduled_workouts WHERE user_id = ?", [userId]);
      await tx.execute("DELETE FROM exercises WHERE user_id = ?", [userId]);
      await tx.execute("DELETE FROM workout_templates WHERE user_id = ?", [userId]);
    } else {
      const existing = await tx.queryOne(
        "SELECT COUNT(*) as count FROM workout_templates WHERE user_id = ?",
        [userId]
      );
      if (Number(existing?.count || 0) > 0) {
        return;
      }
    }
    const templateIdByKey = /* @__PURE__ */ new Map();
    for (const tpl of STARTER_TEMPLATES) {
      const inserted = await tx.queryOne(
        `INSERT INTO workout_templates (user_id, name, description)
         VALUES (?, ?, ?)
         RETURNING id`,
        [userId, tpl.name, tpl.description]
      );
      templateIdByKey.set(tpl.key, Number(inserted.id));
    }
    for (const item of STARTER_SCHEDULE) {
      const tplId = item.templateKey ? templateIdByKey.get(item.templateKey) ?? null : null;
      await tx.execute(
        `INSERT INTO scheduled_workouts (user_id, cycle_order, workout_type, template_id)
         VALUES (?, ?, ?, ?)`,
        [userId, item.cycle_order, item.workout_type, tplId]
      );
    }
    for (const ex of STARTER_EXERCISES) {
      const insertedEx = await tx.queryOne(
        `INSERT INTO exercises (user_id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         RETURNING id`,
        [userId, ex.name, ex.muscle_group, ex.weight, ex.min, ex.max, ex.notes]
      );
      const exId = Number(insertedEx.id);
      const tplId = templateIdByKey.get(ex.templateKey);
      if (tplId) {
        await tx.execute(
          `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
           VALUES (?, ?, ?, ?)`,
          [tplId, exId, ex.order, 3]
        );
      }
    }
    if (tx.syncSequences) {
      await tx.syncSequences();
    }
  });
}
async function seedDatabase(db, force = false) {
  if (force) {
    await seedUserDefaults(db, 1, true);
    return;
  }
  const existingUsers = await db.queryOne(
    "SELECT COUNT(*) as count FROM users"
  );
  if (Number(existingUsers?.count || 0) > 0) {
    return;
  }
  await db.execute(
    `INSERT INTO users (id, username) VALUES (1, 'Athlete') ON CONFLICT (id) DO NOTHING`
  );
  await seedUserDefaults(db, 1, false);
  console.log(`Database seeded (${db.dialect}) for initial owner account.`);
}

// server/src/routes/auth.ts
function isUniqueError(err) {
  return err?.code === "23505" || typeof err?.message === "string" && (err.message.includes("UNIQUE constraint failed") || err.message.includes("duplicate key value violates unique constraint"));
}
function createAuthRouter(db) {
  const router = (0, import_express.Router)();
  router.get("/status", async (req, res) => {
    try {
      const token = extractToken(req);
      const user = token ? await getUserByToken(db, token) : null;
      const unclaimed = await hasUnclaimedOwner(db);
      let ownerWorkoutCount = 0;
      if (unclaimed) {
        const row = await db.queryOne(
          "SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = 1"
        );
        ownerWorkoutCount = Number(row?.count || 0);
      }
      res.json({
        authenticated: Boolean(user),
        user,
        has_unclaimed_owner: unclaimed,
        owner_workout_count: ownerWorkoutCount
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/claim-owner", async (req, res) => {
    try {
      const unclaimed = await hasUnclaimedOwner(db);
      if (!unclaimed) {
        return res.status(403).json({
          error: "The owner account has already been claimed. Please sign in or create a new account."
        });
      }
      const username = String(req.body?.username || "").trim();
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
      const password = String(req.body?.password || "");
      if (username.length < 2 || username.length > 32) {
        return res.status(400).json({ error: "Username must be between 2 and 32 characters." });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
      }
      const passwordHash = hashPassword(password);
      const updated = await db.queryOne(
        `UPDATE users
         SET username = ?, email = ?, password_hash = ?
         WHERE id = 1 AND password_hash IS NULL
         RETURNING id, username, email, created_at`,
        [username, email || null, passwordHash]
      );
      if (!updated) {
        return res.status(403).json({ error: "Owner account was already claimed." });
      }
      const token = await createSession(db, Number(updated.id));
      res.json({
        token,
        user: {
          id: Number(updated.id),
          username: updated.username,
          email: updated.email ?? null,
          created_at: updated.created_at
        },
        message: "Your existing workout progress is now locked to your account!"
      });
    } catch (err) {
      if (isUniqueError(err)) {
        return res.status(400).json({ error: "That username or email is already taken." });
      }
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/register", async (req, res) => {
    try {
      const username = String(req.body?.username || "").trim();
      const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : null;
      const password = String(req.body?.password || "");
      if (username.length < 2 || username.length > 32) {
        return res.status(400).json({ error: "Username must be between 2 and 32 characters." });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
      }
      const existing = await db.queryOne(
        `SELECT id FROM users WHERE LOWER(username) = LOWER(?) ${email ? "OR LOWER(email) = LOWER(?)" : ""}`,
        email ? [username, email] : [username]
      );
      if (existing) {
        return res.status(400).json({ error: "That username or email is already registered." });
      }
      const passwordHash = hashPassword(password);
      const created = await db.queryOne(
        `INSERT INTO users (username, email, password_hash)
         VALUES (?, ?, ?)
         RETURNING id, username, email, created_at`,
        [username, email || null, passwordHash]
      );
      const newUserId = Number(created.id);
      await seedUserDefaults(db, newUserId, false);
      const token = await createSession(db, newUserId);
      res.status(201).json({
        token,
        user: {
          id: newUserId,
          username: created.username,
          email: created.email ?? null,
          created_at: created.created_at
        }
      });
    } catch (err) {
      if (isUniqueError(err)) {
        return res.status(400).json({ error: "That username or email is already registered." });
      }
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/login", async (req, res) => {
    try {
      const identifier = String(req.body?.identifier || req.body?.username || req.body?.email || "").trim();
      const password = String(req.body?.password || "");
      if (!identifier || !password) {
        return res.status(400).json({ error: "Username/email and password are required." });
      }
      const user = await db.queryOne(
        `SELECT id, username, email, password_hash, created_at
         FROM users
         WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)
         LIMIT 1`,
        [identifier, identifier]
      );
      if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: "Invalid username/email or password." });
      }
      const token = await createSession(db, Number(user.id));
      res.json({
        token,
        user: {
          id: Number(user.id),
          username: user.username,
          email: user.email ?? null,
          created_at: user.created_at
        }
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/logout", async (req, res) => {
    try {
      const token = extractToken(req);
      if (token) {
        await db.execute("DELETE FROM user_sessions WHERE token = ?", [token]);
      }
      res.json({ message: "Signed out successfully." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/me", requireAuth(db), async (req, res) => {
    res.json({ user: req.user });
  });
  router.put("/profile", requireAuth(db), async (req, res) => {
    try {
      const userId = req.userId;
      const username = req.body?.username ? String(req.body.username).trim() : void 0;
      const email = req.body?.email !== void 0 ? String(req.body.email || "").trim().toLowerCase() || null : void 0;
      const currentPassword = req.body?.currentPassword ? String(req.body.currentPassword) : "";
      const newPassword = req.body?.newPassword ? String(req.body.newPassword) : "";
      const current = await db.queryOne("SELECT id, username, email, password_hash FROM users WHERE id = ?", [userId]);
      if (!current) {
        return res.status(404).json({ error: "User not found." });
      }
      let nextPasswordHash = current.password_hash;
      if (newPassword) {
        if (newPassword.length < 6) {
          return res.status(400).json({ error: "New password must be at least 6 characters." });
        }
        if (current.password_hash && !verifyPassword(currentPassword, current.password_hash)) {
          return res.status(401).json({ error: "Current password is incorrect." });
        }
        nextPasswordHash = hashPassword(newPassword);
      }
      const nextUsername = username ?? current.username;
      if (nextUsername.length < 2 || nextUsername.length > 32) {
        return res.status(400).json({ error: "Username must be between 2 and 32 characters." });
      }
      const nextEmail = email !== void 0 ? email : current.email;
      const updated = await db.queryOne(
        `UPDATE users
         SET username = ?, email = ?, password_hash = ?
         WHERE id = ?
         RETURNING id, username, email, created_at`,
        [nextUsername, nextEmail, nextPasswordHash, userId]
      );
      res.json({
        user: {
          id: Number(updated.id),
          username: updated.username,
          email: updated.email ?? null,
          created_at: updated.created_at
        },
        message: "Account updated successfully."
      });
    } catch (err) {
      if (isUniqueError(err)) {
        return res.status(400).json({ error: "That username or email is already taken." });
      }
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// server/src/routes/exercises.ts
var import_express2 = require("express");

// server/src/utils/date.ts
function getLocalDateString(date = /* @__PURE__ */ new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function getDateStringDaysAgo(days) {
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() - days);
  return getLocalDateString(d);
}
function getDateStringMonthsAgo(months) {
  const d = /* @__PURE__ */ new Date();
  d.setMonth(d.getMonth() - months);
  return getLocalDateString(d);
}
function getDaysSince(dateStr) {
  if (!dateStr) return null;
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = /* @__PURE__ */ new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - target.getTime();
  return Math.max(0, Math.round(diffMs / (1e3 * 60 * 60 * 24)));
}
function getNextCycleIndex(schedule, recentSessionsDesc) {
  if (schedule.length === 0) return 0;
  if (recentSessionsDesc.length === 0) return 0;
  const recentAsc = [...recentSessionsDesc].reverse().map((s) => s.workout_type.toLowerCase());
  const cycleTypes = schedule.map((s) => s.workout_type.toLowerCase());
  const n = cycleTypes.length;
  const maxLen = Math.min(recentAsc.length, n);
  for (let len = maxLen; len >= 1; len--) {
    const suffix = recentAsc.slice(recentAsc.length - len);
    for (let endIdx = 0; endIdx < n; endIdx++) {
      let matches = true;
      for (let k = 0; k < len; k++) {
        const cycleIdx = ((endIdx - (len - 1 - k)) % n + n) % n;
        if (cycleTypes[cycleIdx] !== suffix[k]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        return (endIdx + 1) % n;
      }
    }
  }
  return 0;
}

// server/src/services/overloadService.ts
var OverloadService = class {
  static async getSessionBoundary(db, userId, sessionId) {
    if (!sessionId) return null;
    const row = await db.queryOne(
      "SELECT id, workout_date FROM workout_sessions WHERE id = ? AND user_id = ?",
      [sessionId, userId]
    );
    return row || null;
  }
  static async getPreviousPerformance(db, userId, exerciseId, beforeSessionId) {
    const boundary = await this.getSessionBoundary(db, userId, beforeSessionId);
    let query = `
      SELECT 
        ws.id as session_id,
        ws.workout_date,
        el.id as exercise_log_id,
        el.weight_used
      FROM exercise_logs el
      JOIN workout_sessions ws ON el.session_id = ws.id
      WHERE el.exercise_id = ?
        AND ws.user_id = ?
        AND ws.status = 'completed'
    `;
    const params = [exerciseId, userId];
    if (boundary) {
      query += ` AND (ws.workout_date < ? OR (ws.workout_date = ? AND ws.id < ?))`;
      params.push(boundary.workout_date, boundary.workout_date, boundary.id);
    }
    query += ` ORDER BY ws.workout_date DESC, ws.id DESC LIMIT 1`;
    const latestLog = await db.queryOne(query, params);
    if (!latestLog) return null;
    const sets = await db.queryAll(
      `SELECT set_number, repetitions 
       FROM set_logs 
       WHERE exercise_log_id = ? 
       ORDER BY set_number ASC`,
      [latestLog.exercise_log_id]
    );
    const normalizedSets = sets.map((s) => ({
      set_number: Number(s.set_number),
      repetitions: Number(s.repetitions)
    }));
    const totalReps = normalizedSets.reduce((sum, s) => sum + s.repetitions, 0);
    const lastSetReps = normalizedSets.length > 0 ? normalizedSets[normalizedSets.length - 1].repetitions : null;
    return {
      session_id: Number(latestLog.session_id),
      workout_date: latestLog.workout_date,
      weight_used: Number(latestLog.weight_used),
      sets: normalizedSets,
      total_reps: totalReps,
      last_set_reps: lastSetReps
    };
  }
  static async getPersonalRecord(db, userId, exerciseId, beforeSessionId) {
    const boundary = await this.getSessionBoundary(db, userId, beforeSessionId);
    let query = `
      SELECT el.id as exercise_log_id, SUM(sl.repetitions) as total_reps
      FROM exercise_logs el
      JOIN workout_sessions ws ON el.session_id = ws.id
      JOIN set_logs sl ON sl.exercise_log_id = el.id
      WHERE el.exercise_id = ? AND ws.user_id = ? AND ws.status = 'completed'
    `;
    const params = [exerciseId, userId];
    if (boundary) {
      query += ` AND (ws.workout_date < ? OR (ws.workout_date = ? AND ws.id < ?))`;
      params.push(boundary.workout_date, boundary.workout_date, boundary.id);
    }
    query += ` GROUP BY el.id ORDER BY total_reps DESC LIMIT 1`;
    const record = await db.queryOne(query, params);
    return Number(record?.total_reps || 0);
  }
  static async analyzeExercisePerformance(db, userId, exerciseId, currentWeight, currentSets, currentSessionId) {
    const exercise = await db.queryOne(
      `SELECT id, name, muscle_group, target_min_reps, target_max_reps 
       FROM exercises 
       WHERE id = ? AND user_id = ?`,
      [exerciseId, userId]
    );
    if (!exercise) {
      throw new Error(`Exercise with ID ${exerciseId} not found`);
    }
    const currentTotalReps = currentSets.reduce((sum, s) => sum + (Number(s.repetitions) || 0), 0);
    const previous = await this.getPreviousPerformance(db, userId, exerciseId, currentSessionId);
    const previousBestReps = await this.getPersonalRecord(db, userId, exerciseId, currentSessionId);
    let performanceState = "first_time";
    let repDiff = void 0;
    let weightDiff = void 0;
    let percentageChange = void 0;
    if (previous) {
      repDiff = currentTotalReps - previous.total_reps;
      weightDiff = Math.round((currentWeight - previous.weight_used) * 100) / 100;
      if (previous.total_reps > 0) {
        percentageChange = Math.round(repDiff / previous.total_reps * 100 * 10) / 10;
      } else {
        percentageChange = 0;
      }
      if (weightDiff > 0 && currentTotalReps > 0) {
        performanceState = repDiff >= 0 ? "improved" : currentTotalReps * currentWeight >= previous.total_reps * previous.weight_used ? "improved" : "decreased";
      } else if (repDiff > 0) {
        performanceState = "improved";
      } else if (repDiff === 0) {
        performanceState = "maintained";
      } else {
        performanceState = "decreased";
      }
    }
    const numSets = currentSets.length || 1;
    const avgRepsPerSet = currentTotalReps / numSets;
    const minReps = Number(exercise.target_min_reps);
    const maxReps = Number(exercise.target_max_reps);
    let targetState = "progressing";
    if (avgRepsPerSet >= maxReps) {
      targetState = avgRepsPerSet > maxReps ? "exceeded" : "target_achieved";
    } else if (avgRepsPerSet >= minReps + (maxReps - minReps) * 0.5) {
      targetState = "approaching";
    } else {
      targetState = "progressing";
    }
    const isPr = currentTotalReps > previousBestReps && currentTotalReps > 0;
    const prReps = Math.max(previousBestReps, currentTotalReps);
    return {
      exercise_id: Number(exercise.id),
      exercise_name: exercise.name,
      muscle_group: exercise.muscle_group,
      target_min_reps: minReps,
      target_max_reps: maxReps,
      current_weight: currentWeight,
      current_sets: currentSets,
      current_total_reps: currentTotalReps,
      previous_weight: previous?.weight_used,
      previous_date: previous?.workout_date,
      previous_sets: previous?.sets,
      previous_total_reps: previous?.total_reps,
      previous_last_set_reps: previous?.last_set_reps ?? void 0,
      weight_difference: weightDiff,
      rep_difference: repDiff,
      rep_percentage_change: percentageChange,
      performance_state: performanceState,
      target_state: targetState,
      is_personal_record: isPr,
      personal_record_reps: prReps
    };
  }
  static async getExerciseStats(db, userId, exerciseId, rangeDays) {
    const exercise = await db.queryOne(
      "SELECT * FROM exercises WHERE id = ? AND user_id = ?",
      [exerciseId, userId]
    );
    if (!exercise) {
      throw new Error("Exercise not found");
    }
    let query = `
      SELECT 
        ws.id as session_id,
        ws.workout_date,
        el.id as exercise_log_id,
        el.weight_used
      FROM exercise_logs el
      JOIN workout_sessions ws ON el.session_id = ws.id
      WHERE el.exercise_id = ? AND ws.user_id = ? AND ws.status = 'completed'
    `;
    const params = [exerciseId, userId];
    if (rangeDays && rangeDays > 0) {
      query += ` AND ws.workout_date >= ?`;
      params.push(getDateStringDaysAgo(rangeDays));
    }
    query += ` ORDER BY ws.workout_date ASC, ws.id ASC`;
    const logs = await db.queryAll(query, params);
    const history = await Promise.all(
      logs.map(async (log) => {
        const sets = await db.queryAll(
          `SELECT set_number, repetitions 
           FROM set_logs 
           WHERE exercise_log_id = ? 
           ORDER BY set_number ASC`,
          [log.exercise_log_id]
        );
        const normalizedSets = sets.map((s) => ({
          set_number: Number(s.set_number),
          repetitions: Number(s.repetitions)
        }));
        const totalReps = normalizedSets.reduce((sum, s) => sum + s.repetitions, 0);
        return {
          session_id: Number(log.session_id),
          date: log.workout_date,
          weight_used: Number(log.weight_used),
          sets: normalizedSets,
          total_reps: totalReps
        };
      })
    );
    const prTotalReps = await this.getPersonalRecord(db, userId, exerciseId);
    const totalSessions = history.length;
    const latest = totalSessions > 0 ? history[totalSessions - 1] : void 0;
    const previous = totalSessions > 1 ? history[totalSessions - 2] : void 0;
    return {
      exercise: {
        ...exercise,
        id: Number(exercise.id),
        default_weight: Number(exercise.default_weight),
        target_min_reps: Number(exercise.target_min_reps),
        target_max_reps: Number(exercise.target_max_reps)
      },
      total_sessions_performed: totalSessions,
      personal_record_total_reps: prTotalReps,
      latest_performance: latest ? {
        date: latest.date,
        weight: latest.weight_used,
        total_reps: latest.total_reps,
        sets: latest.sets
      } : void 0,
      previous_performance: previous ? {
        date: previous.date,
        weight: previous.weight_used,
        total_reps: previous.total_reps,
        sets: previous.sets
      } : void 0,
      history
    };
  }
};

// server/src/routes/exercises.ts
function isUniqueConstraintError(err) {
  return err?.code === "23505" || typeof err?.message === "string" && (err.message.includes("UNIQUE constraint failed") || err.message.includes("duplicate key value violates unique constraint"));
}
function createExercisesRouter(db) {
  const router = (0, import_express2.Router)();
  router.get("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const { muscle_group } = req.query;
      let query = `
        SELECT 
          e.*,
          COUNT(DISTINCT el.id) as times_performed,
          MAX(ws.workout_date) as last_performed_date
        FROM exercises e
        LEFT JOIN exercise_logs el ON el.exercise_id = e.id
        LEFT JOIN workout_sessions ws ON el.session_id = ws.id AND ws.status = 'completed' AND ws.user_id = ?
        WHERE e.user_id = ?
      `;
      const params = [userId, userId];
      if (muscle_group && typeof muscle_group === "string" && muscle_group !== "All") {
        query += ` AND e.muscle_group = ?`;
        params.push(muscle_group);
      }
      query += ` GROUP BY e.id ORDER BY e.muscle_group ASC, e.name ASC`;
      const exercises = await db.queryAll(query, params);
      const result = await Promise.all(
        exercises.map(async (ex) => {
          const exId = Number(ex.id);
          const [pr, previous] = await Promise.all([
            OverloadService.getPersonalRecord(db, userId, exId),
            OverloadService.getPreviousPerformance(db, userId, exId)
          ]);
          return {
            ...ex,
            id: exId,
            default_weight: Number(ex.default_weight),
            target_min_reps: Number(ex.target_min_reps),
            target_max_reps: Number(ex.target_max_reps),
            times_performed: Number(ex.times_performed || 0),
            personal_record_reps: pr,
            last_performance: previous ? {
              session_id: previous.session_id,
              workout_date: previous.workout_date,
              weight_used: previous.weight_used,
              sets: previous.sets,
              total_reps: previous.total_reps,
              last_set_reps: previous.last_set_reps
            } : null
          };
        })
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const range = req.query.range ? parseInt(req.query.range, 10) : void 0;
      const stats = await OverloadService.getExerciseStats(db, userId, id, range);
      res.json(stats);
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });
  router.get("/:id/previous", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const beforeSessionId = req.query.beforeSessionId ? parseInt(req.query.beforeSessionId, 10) : void 0;
      const owned = await db.queryOne(
        "SELECT id FROM exercises WHERE id = ? AND user_id = ?",
        [id, userId]
      );
      if (!owned) {
        return res.status(404).json({ error: "Exercise not found." });
      }
      const [previous, pr] = await Promise.all([
        OverloadService.getPreviousPerformance(db, userId, id, beforeSessionId),
        OverloadService.getPersonalRecord(db, userId, id, beforeSessionId)
      ]);
      res.json({ previous, personal_record: pr });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const { name, muscle_group, default_weight, target_min_reps, target_max_reps, notes } = req.body;
      if (!name || !muscle_group) {
        return res.status(400).json({ error: "Exercise name and muscle group are required." });
      }
      const minReps = parseInt(target_min_reps, 10) || 8;
      const maxReps = parseInt(target_max_reps, 10) || 12;
      const weight = parseFloat(default_weight) || 10;
      if (minReps <= 0 || maxReps < minReps) {
        return res.status(400).json({ error: "Target max reps must be greater than or equal to min reps." });
      }
      const created = await db.queryOne(
        `INSERT INTO exercises (user_id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         RETURNING *`,
        [userId, name.trim(), muscle_group, weight, minReps, maxReps, notes ? notes.trim() : null]
      );
      res.status(201).json(created);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(400).json({ error: "An exercise with this name already exists." });
      }
      res.status(500).json({ error: err.message });
    }
  });
  router.put("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const { name, muscle_group, default_weight, target_min_reps, target_max_reps, notes } = req.body;
      if (!name || !muscle_group) {
        return res.status(400).json({ error: "Exercise name and muscle group are required." });
      }
      const minReps = parseInt(target_min_reps, 10) || 8;
      const maxReps = parseInt(target_max_reps, 10) || 12;
      const weight = parseFloat(default_weight) || 10;
      const updated = await db.queryOne(
        `UPDATE exercises
         SET name = ?, muscle_group = ?, default_weight = ?, target_min_reps = ?, target_max_reps = ?, notes = ?
         WHERE id = ? AND user_id = ?
         RETURNING *`,
        [name.trim(), muscle_group, weight, minReps, maxReps, notes ? notes.trim() : null, id, userId]
      );
      if (!updated) {
        return res.status(404).json({ error: "Exercise not found." });
      }
      res.json(updated);
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return res.status(400).json({ error: "An exercise with this name already exists." });
      }
      res.status(500).json({ error: err.message });
    }
  });
  router.delete("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const owned = await db.queryOne(
        "SELECT id FROM exercises WHERE id = ? AND user_id = ?",
        [id, userId]
      );
      if (!owned) {
        return res.status(404).json({ error: "Exercise not found." });
      }
      const usage = await db.queryOne(
        "SELECT COUNT(*) as count FROM exercise_logs WHERE exercise_id = ?",
        [id]
      );
      if (Number(usage?.count || 0) > 0) {
        return res.status(400).json({
          error: `Cannot delete this exercise because it has ${usage?.count} logged workout entries. Preserving your historical data is important!`
        });
      }
      await db.transaction(async (tx) => {
        await tx.execute("DELETE FROM template_exercises WHERE exercise_id = ?", [id]);
        await tx.execute("DELETE FROM exercises WHERE id = ? AND user_id = ?", [id, userId]);
      });
      res.json({ message: "Exercise deleted successfully" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// server/src/routes/templates.ts
var import_express3 = require("express");
function createTemplatesRouter(db) {
  const router = (0, import_express3.Router)();
  router.get("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const templates = await db.queryAll(
        "SELECT * FROM workout_templates WHERE user_id = ? ORDER BY name ASC",
        [userId]
      );
      const result = await Promise.all(
        templates.map(async (t) => {
          const exercises = await db.queryAll(
            `SELECT 
              e.*,
              te.exercise_order,
              te.default_sets
             FROM template_exercises te
             JOIN exercises e ON te.exercise_id = e.id
             WHERE te.template_id = ? AND e.user_id = ?
             ORDER BY te.exercise_order ASC`,
            [t.id, userId]
          );
          return {
            ...t,
            id: Number(t.id),
            exercises
          };
        })
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const template = await db.queryOne(
        "SELECT * FROM workout_templates WHERE id = ? AND user_id = ?",
        [id, userId]
      );
      if (!template) {
        return res.status(404).json({ error: "Workout template not found." });
      }
      const exercises = await db.queryAll(
        `SELECT 
          e.*,
          te.exercise_order,
          te.default_sets
         FROM template_exercises te
         JOIN exercises e ON te.exercise_id = e.id
         WHERE te.template_id = ? AND e.user_id = ?
         ORDER BY te.exercise_order ASC`,
        [template.id, userId]
      );
      res.json({
        ...template,
        id: Number(template.id),
        exercises
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const { name, description, exercises } = req.body;
      if (!name || typeof name !== "string") {
        return res.status(400).json({ error: "Template name is required." });
      }
      const created = await db.transaction(async (tx) => {
        const inserted = await tx.queryOne(
          "INSERT INTO workout_templates (user_id, name, description) VALUES (?, ?, ?) RETURNING *",
          [userId, name.trim(), description ? description.trim() : null]
        );
        const templateId = Number(inserted.id);
        if (Array.isArray(exercises)) {
          for (let idx = 0; idx < exercises.length; idx++) {
            const ex = exercises[idx];
            await tx.execute(
              `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
               VALUES (?, ?, ?, ?)`,
              [templateId, ex.exercise_id || ex.id, ex.exercise_order || idx + 1, ex.default_sets || 3]
            );
          }
        }
        return inserted;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.put("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const { name, description, exercises } = req.body;
      if (!name || typeof name !== "string") {
        return res.status(400).json({ error: "Template name is required." });
      }
      const updated = await db.transaction(async (tx) => {
        const row = await tx.queryOne(
          `UPDATE workout_templates
           SET name = ?, description = ?
           WHERE id = ? AND user_id = ?
           RETURNING *`,
          [name.trim(), description ? description.trim() : null, id, userId]
        );
        if (row && Array.isArray(exercises)) {
          await tx.execute("DELETE FROM template_exercises WHERE template_id = ?", [id]);
          for (let idx = 0; idx < exercises.length; idx++) {
            const ex = exercises[idx];
            await tx.execute(
              `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
               VALUES (?, ?, ?, ?)`,
              [id, ex.exercise_id || ex.id, ex.exercise_order || idx + 1, ex.default_sets || 3]
            );
          }
        }
        return row;
      });
      if (!updated) {
        return res.status(404).json({ error: "Template not found." });
      }
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.delete("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const info = await db.execute(
        "DELETE FROM workout_templates WHERE id = ? AND user_id = ?",
        [id, userId]
      );
      if (info.rowCount === 0) {
        return res.status(404).json({ error: "Template not found." });
      }
      res.json({ message: "Template deleted successfully." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// server/src/routes/schedule.ts
var import_express4 = require("express");
function createScheduleRouter(db) {
  const router = (0, import_express4.Router)();
  router.get("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const schedule = await db.queryAll(
        `SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name,
          wt.description as template_description
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        WHERE sw.user_id = ?
        ORDER BY sw.cycle_order ASC`,
        [userId]
      );
      res.json(schedule);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/today", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const schedule = await db.queryAll(
        `SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        WHERE sw.user_id = ?
        ORDER BY sw.cycle_order ASC`,
        [userId]
      );
      if (schedule.length === 0) {
        return res.json(null);
      }
      const todayDate = getLocalDateString();
      const todaySession = await db.queryOne(
        `SELECT * FROM workout_sessions 
         WHERE user_id = ? AND workout_date = ? 
         ORDER BY id DESC LIMIT 1`,
        [userId, todayDate]
      );
      const recentSessions = await db.queryAll(
        `SELECT workout_type FROM workout_sessions 
         WHERE user_id = ? AND status IN ('completed', 'rest')
         ORDER BY workout_date DESC, id DESC LIMIT ?`,
        [userId, Math.max(schedule.length, 6)]
      );
      const targetIndex = getNextCycleIndex(schedule, recentSessions);
      const scheduledItem = schedule[targetIndex];
      res.json({
        scheduled_item: scheduledItem,
        cycle_order: Number(scheduledItem.cycle_order),
        workout_type: scheduledItem.workout_type,
        template_id: scheduledItem.template_id !== null ? Number(scheduledItem.template_id) : null,
        template_name: scheduledItem.template_name,
        is_rest: scheduledItem.workout_type.toLowerCase() === "rest",
        completed_today: !!todaySession,
        today_session: todaySession || null
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.put("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const { items } = req.body;
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Valid schedule cycle items array is required." });
      }
      await db.transaction(async (tx) => {
        await tx.execute("DELETE FROM scheduled_workouts WHERE user_id = ?", [userId]);
        for (let idx = 0; idx < items.length; idx++) {
          const item = items[idx];
          const cycleOrder = item.cycle_order || idx + 1;
          const templateId = item.template_id || null;
          const workoutType = item.workout_type || (templateId ? "Workout" : "Rest");
          await tx.execute(
            `INSERT INTO scheduled_workouts (user_id, cycle_order, workout_type, template_id)
             VALUES (?, ?, ?, ?)`,
            [userId, cycleOrder, workoutType, templateId]
          );
        }
      });
      const updated = await db.queryAll(
        `SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        WHERE sw.user_id = ?
        ORDER BY sw.cycle_order ASC`,
        [userId]
      );
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// server/src/routes/workouts.ts
var import_express5 = require("express");
function createWorkoutsRouter(db) {
  const router = (0, import_express5.Router)();
  router.get("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const { type, status, limit, offset } = req.query;
      let query = `
        SELECT 
          ws.*,
          wt.name as template_name,
          COALESCE(SUM(sl.repetitions), 0) as total_reps,
          COUNT(DISTINCT el.id) as total_exercises,
          COUNT(sl.id) as total_sets
        FROM workout_sessions ws
        LEFT JOIN workout_templates wt ON ws.template_id = wt.id
        LEFT JOIN exercise_logs el ON el.session_id = ws.id
        LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
        WHERE ws.user_id = ?
      `;
      const params = [userId];
      if (type && typeof type === "string" && type !== "All") {
        query += ` AND ws.workout_type = ?`;
        params.push(type);
      }
      if (status && typeof status === "string" && status !== "All") {
        query += ` AND ws.status = ?`;
        params.push(status);
      }
      query += ` GROUP BY ws.id, wt.name ORDER BY ws.workout_date DESC, ws.id DESC`;
      if (limit) {
        query += ` LIMIT ?`;
        params.push(parseInt(limit, 10));
        if (offset) {
          query += ` OFFSET ?`;
          params.push(parseInt(offset, 10));
        }
      }
      const sessions = await db.queryAll(query, params);
      const normalized = sessions.map((s) => ({
        ...s,
        id: Number(s.id),
        template_id: s.template_id !== null ? Number(s.template_id) : null,
        duration_minutes: Number(s.duration_minutes || 0),
        total_reps: Number(s.total_reps || 0),
        total_exercises: Number(s.total_exercises || 0),
        total_sets: Number(s.total_sets || 0)
      }));
      res.json(normalized);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const session = await db.queryOne(
        `SELECT ws.*, wt.name as template_name
         FROM workout_sessions ws
         LEFT JOIN workout_templates wt ON ws.template_id = wt.id
         WHERE ws.id = ? AND ws.user_id = ?`,
        [id, userId]
      );
      if (!session) {
        return res.status(404).json({ error: "Workout session not found." });
      }
      const exerciseLogs = await db.queryAll(
        `SELECT 
          el.*,
          e.name as exercise_name,
          e.muscle_group,
          e.target_min_reps,
          e.target_max_reps
         FROM exercise_logs el
         JOIN exercises e ON el.exercise_id = e.id
         WHERE el.session_id = ?
         ORDER BY el.exercise_order ASC`,
        [id]
      );
      let sessionTotalReps = 0;
      let sessionTotalSets = 0;
      let improvedCount = 0;
      let maintainedCount = 0;
      let decreasedCount = 0;
      let prCount = 0;
      const enrichedLogs = [];
      for (const log of exerciseLogs) {
        const setsRaw = await db.queryAll(
          `SELECT set_number, repetitions 
           FROM set_logs 
           WHERE exercise_log_id = ? 
           ORDER BY set_number ASC`,
          [log.id]
        );
        const sets = setsRaw.map((s) => ({
          set_number: Number(s.set_number),
          repetitions: Number(s.repetitions)
        }));
        sessionTotalSets += sets.length;
        const totalReps = sets.reduce((sum, s) => sum + s.repetitions, 0);
        sessionTotalReps += totalReps;
        const comparison = await OverloadService.analyzeExercisePerformance(
          db,
          userId,
          Number(log.exercise_id),
          Number(log.weight_used),
          sets,
          Number(session.id)
        );
        if (comparison.performance_state === "improved") improvedCount++;
        else if (comparison.performance_state === "maintained") maintainedCount++;
        else if (comparison.performance_state === "decreased") decreasedCount++;
        if (comparison.is_personal_record) prCount++;
        enrichedLogs.push({
          ...log,
          id: Number(log.id),
          session_id: Number(log.session_id),
          exercise_id: Number(log.exercise_id),
          weight_used: Number(log.weight_used),
          exercise_order: Number(log.exercise_order),
          sets,
          total_reps: totalReps,
          comparison
        });
      }
      res.json({
        ...session,
        id: Number(session.id),
        template_id: session.template_id !== null ? Number(session.template_id) : null,
        duration_minutes: Number(session.duration_minutes || 0),
        total_reps: sessionTotalReps,
        total_sets: sessionTotalSets,
        total_exercises: enrichedLogs.length,
        improvements: {
          improved_count: improvedCount,
          maintained_count: maintainedCount,
          decreased_count: decreasedCount,
          pr_count: prCount
        },
        exercise_logs: enrichedLogs
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/compare", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const { exercise_id, weight_used, sets, session_id } = req.body;
      if (!exercise_id) {
        return res.status(400).json({ error: "exercise_id is required" });
      }
      const comparison = await OverloadService.analyzeExercisePerformance(
        db,
        userId,
        Number(exercise_id),
        parseFloat(weight_used) || 10,
        sets || [],
        session_id ? Number(session_id) : void 0
      );
      res.json(comparison);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const {
        template_id,
        workout_type,
        workout_date,
        started_at,
        completed_at,
        duration_minutes,
        status,
        notes,
        exercise_logs
      } = req.body;
      if (!workout_type || !workout_date) {
        return res.status(400).json({ error: "workout_type and workout_date are required." });
      }
      const sessionStatus = status || "completed";
      const newSessionId = await db.transaction(async (tx) => {
        const insertedSession = await tx.queryOne(
          `INSERT INTO workout_sessions (
             user_id, template_id, workout_type, workout_date, started_at, completed_at, duration_minutes, status, notes
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           RETURNING id`,
          [
            userId,
            template_id || null,
            workout_type,
            workout_date,
            started_at || null,
            completed_at || (/* @__PURE__ */ new Date()).toISOString(),
            duration_minutes || 0,
            sessionStatus,
            notes || null
          ]
        );
        const sessionId = Number(insertedSession.id);
        if (sessionStatus !== "rest" && Array.isArray(exercise_logs)) {
          for (let idx = 0; idx < exercise_logs.length; idx++) {
            const elog = exercise_logs[idx];
            const insertedExLog = await tx.queryOne(
              `INSERT INTO exercise_logs (session_id, exercise_id, weight_used, exercise_order, notes)
               VALUES (?, ?, ?, ?, ?)
               RETURNING id`,
              [
                sessionId,
                elog.exercise_id,
                parseFloat(elog.weight_used) || 10,
                elog.exercise_order || idx + 1,
                elog.notes || null
              ]
            );
            const exLogId = Number(insertedExLog.id);
            if (Array.isArray(elog.sets)) {
              for (let sIdx = 0; sIdx < elog.sets.length; sIdx++) {
                const set = elog.sets[sIdx];
                const reps = parseInt(set.repetitions, 10);
                await tx.execute(
                  `INSERT INTO set_logs (exercise_log_id, set_number, repetitions)
                   VALUES (?, ?, ?)`,
                  [exLogId, set.set_number || sIdx + 1, isNaN(reps) ? 0 : Math.max(0, reps)]
                );
              }
            }
          }
        }
        return sessionId;
      });
      res.status(201).json({ id: newSessionId, message: "Workout logged successfully" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.put("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const {
        template_id,
        workout_type,
        workout_date,
        started_at,
        completed_at,
        duration_minutes,
        status,
        notes,
        exercise_logs
      } = req.body;
      const owned = await db.queryOne(
        "SELECT id FROM workout_sessions WHERE id = ? AND user_id = ?",
        [id, userId]
      );
      if (!owned) {
        return res.status(404).json({ error: "Workout session not found." });
      }
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE workout_sessions
           SET template_id = ?, workout_type = ?, workout_date = ?, started_at = ?, completed_at = ?, duration_minutes = ?, status = ?, notes = ?
           WHERE id = ? AND user_id = ?`,
          [
            template_id || null,
            workout_type,
            workout_date,
            started_at || null,
            completed_at || null,
            duration_minutes || 0,
            status || "completed",
            notes || null,
            id,
            userId
          ]
        );
        if (Array.isArray(exercise_logs)) {
          await tx.execute("DELETE FROM exercise_logs WHERE session_id = ?", [id]);
          for (let idx = 0; idx < exercise_logs.length; idx++) {
            const elog = exercise_logs[idx];
            const insertedExLog = await tx.queryOne(
              `INSERT INTO exercise_logs (session_id, exercise_id, weight_used, exercise_order, notes)
               VALUES (?, ?, ?, ?, ?)
               RETURNING id`,
              [
                id,
                elog.exercise_id,
                parseFloat(elog.weight_used) || 10,
                elog.exercise_order || idx + 1,
                elog.notes || null
              ]
            );
            const exLogId = Number(insertedExLog.id);
            if (Array.isArray(elog.sets)) {
              for (let sIdx = 0; sIdx < elog.sets.length; sIdx++) {
                const set = elog.sets[sIdx];
                const reps = parseInt(set.repetitions, 10);
                await tx.execute(
                  `INSERT INTO set_logs (exercise_log_id, set_number, repetitions)
                   VALUES (?, ?, ?)`,
                  [exLogId, set.set_number || sIdx + 1, isNaN(reps) ? 0 : Math.max(0, reps)]
                );
              }
            }
          }
        }
      });
      res.json({ id, message: "Workout updated successfully" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.delete("/:id", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const id = parseInt(String(req.params.id), 10);
      const info = await db.execute(
        "DELETE FROM workout_sessions WHERE id = ? AND user_id = ?",
        [id, userId]
      );
      if (info.rowCount === 0) {
        return res.status(404).json({ error: "Workout session not found." });
      }
      res.json({ message: "Workout session deleted successfully." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// server/src/routes/stats.ts
var import_express6 = require("express");
function createStatsRouter(db) {
  const router = (0, import_express6.Router)();
  router.get("/dashboard", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const today = /* @__PURE__ */ new Date();
      const todayStr = getLocalDateString(today);
      const currentMonthPrefix = todayStr.substring(0, 7);
      const user = await db.queryOne("SELECT username FROM users WHERE id = ?", [userId]) || {
        username: "Athlete"
      };
      const schedule = await db.queryAll(
        `SELECT 
          sw.id,
          sw.cycle_order,
          sw.workout_type,
          sw.template_id,
          wt.name as template_name
        FROM scheduled_workouts sw
        LEFT JOIN workout_templates wt ON sw.template_id = wt.id
        WHERE sw.user_id = ?
        ORDER BY sw.cycle_order ASC`,
        [userId]
      );
      const todaySession = await db.queryOne(
        `SELECT * FROM workout_sessions 
         WHERE user_id = ? AND workout_date = ? 
         ORDER BY id DESC LIMIT 1`,
        [userId, todayStr]
      );
      const recentCycleSessions = await db.queryAll(
        `SELECT workout_type, workout_date, status FROM workout_sessions 
         WHERE user_id = ? AND status IN ('completed', 'rest')
         ORDER BY workout_date DESC, id DESC LIMIT ?`,
        [userId, Math.max(schedule.length, 6)]
      );
      const targetIndex = getNextCycleIndex(schedule, recentCycleSessions);
      const currentCycleItem = schedule.length > 0 ? schedule[targetIndex] : null;
      const scheduleWithState = schedule.map((item, idx) => ({
        ...item,
        id: Number(item.id),
        cycle_order: Number(item.cycle_order),
        template_id: item.template_id !== null ? Number(item.template_id) : null,
        is_current_day: idx === targetIndex,
        is_completed_today: todaySession ? todaySession.workout_type.toLowerCase() === item.workout_type.toLowerCase() : false
      }));
      const [totalWorkoutsRow, monthWorkoutsRow, totalRepsRow, distinctDates, lastTrainingSession] = await Promise.all([
        db.queryOne(
          `SELECT COUNT(*) as count FROM workout_sessions WHERE user_id = ? AND status IN ('completed', 'rest')`,
          [userId]
        ),
        db.queryOne(
          `SELECT COUNT(*) as count FROM workout_sessions 
             WHERE user_id = ? AND status IN ('completed', 'rest') AND workout_date LIKE ?`,
          [userId, `${currentMonthPrefix}%`]
        ),
        db.queryOne(
          `SELECT COALESCE(SUM(sl.repetitions), 0) as total
             FROM set_logs sl
             JOIN exercise_logs el ON sl.exercise_log_id = el.id
             JOIN workout_sessions ws ON el.session_id = ws.id
             WHERE ws.user_id = ? AND ws.status = 'completed'`,
          [userId]
        ),
        db.queryAll(
          `SELECT DISTINCT workout_date 
             FROM workout_sessions 
             WHERE user_id = ? AND status IN ('completed', 'rest')
             ORDER BY workout_date DESC`,
          [userId]
        ),
        db.queryOne(
          `SELECT id, workout_type, workout_date
             FROM workout_sessions
             WHERE user_id = ? AND status = 'completed'
             ORDER BY workout_date DESC, id DESC
             LIMIT 1`,
          [userId]
        )
      ]);
      const totalWorkouts = Number(totalWorkoutsRow?.count || 0);
      const monthWorkouts = Number(monthWorkoutsRow?.count || 0);
      const totalRepsAllTime = Number(totalRepsRow?.total || 0);
      let currentStreak = 0;
      if (distinctDates.length > 0) {
        const datesSet = new Set(distinctDates.map((d) => d.workout_date));
        const checkDate = new Date(today);
        const checkStr = getLocalDateString(checkDate);
        if (!datesSet.has(checkStr)) {
          checkDate.setDate(checkDate.getDate() - 1);
        }
        while (true) {
          const dStr = getLocalDateString(checkDate);
          if (datesSet.has(dStr)) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1);
          } else {
            break;
          }
        }
      }
      const exercisesAll = await db.queryAll(
        `SELECT e.*, COUNT(DISTINCT el.id) as times_performed
         FROM exercises e
         LEFT JOIN exercise_logs el ON el.exercise_id = e.id
         LEFT JOIN workout_sessions ws ON el.session_id = ws.id AND ws.status = 'completed' AND ws.user_id = ?
         WHERE e.user_id = ?
         GROUP BY e.id
         ORDER BY e.id ASC`,
        [userId, userId]
      );
      let totalPersonalRecords = 0;
      const exerciseSnapshots = await Promise.all(
        exercisesAll.map(async (ex) => {
          const exId = Number(ex.id);
          const [pr, prev] = await Promise.all([
            OverloadService.getPersonalRecord(db, userId, exId),
            OverloadService.getPreviousPerformance(db, userId, exId)
          ]);
          if (pr > 0) {
            totalPersonalRecords++;
          }
          return {
            ...ex,
            id: exId,
            default_weight: Number(ex.default_weight),
            target_min_reps: Number(ex.target_min_reps),
            target_max_reps: Number(ex.target_max_reps),
            times_performed: Number(ex.times_performed || 0),
            personal_record_reps: pr,
            last_performance: prev ? {
              session_id: prev.session_id,
              workout_date: prev.workout_date,
              days_ago: getDaysSince(prev.workout_date),
              weight_used: prev.weight_used,
              sets: prev.sets,
              total_reps: prev.total_reps,
              last_set_reps: prev.last_set_reps
            } : null
          };
        })
      );
      const templatesRaw = await db.queryAll(
        "SELECT * FROM workout_templates WHERE user_id = ? ORDER BY id ASC",
        [userId]
      );
      const templates = await Promise.all(
        templatesRaw.map(async (t) => {
          const tId = Number(t.id);
          const [tplExercises, lastSplitSession, splitCountRow] = await Promise.all([
            db.queryAll(
              `SELECT e.id, e.name, e.muscle_group, te.exercise_order, te.default_sets
               FROM template_exercises te
               JOIN exercises e ON te.exercise_id = e.id
               WHERE te.template_id = ? AND e.user_id = ?
               ORDER BY te.exercise_order ASC`,
              [tId, userId]
            ),
            db.queryOne(
              `SELECT ws.workout_date, ws.id, COALESCE(SUM(sl.repetitions), 0) as total_reps
               FROM workout_sessions ws
               LEFT JOIN exercise_logs el ON el.session_id = ws.id
               LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
               WHERE ws.user_id = ? AND ws.status = 'completed' AND (ws.template_id = ? OR LOWER(ws.workout_type) = LOWER(?))
               GROUP BY ws.id, ws.workout_date
               ORDER BY ws.workout_date DESC, ws.id DESC
               LIMIT 1`,
              [userId, tId, t.name]
            ),
            db.queryOne(
              `SELECT COUNT(*) as count FROM workout_sessions
               WHERE user_id = ? AND status = 'completed' AND (template_id = ? OR LOWER(workout_type) = LOWER(?))`,
              [userId, tId, t.name]
            )
          ]);
          return {
            ...t,
            id: tId,
            exercises: tplExercises,
            last_performed_date: lastSplitSession?.workout_date || null,
            days_since_last: lastSplitSession ? getDaysSince(lastSplitSession.workout_date) : null,
            last_total_reps: lastSplitSession?.total_reps !== void 0 && lastSplitSession?.total_reps !== null ? Number(lastSplitSession.total_reps) : null,
            sessions_count: Number(splitCountRow?.count || 0)
          };
        })
      );
      const recentSessionsRaw = await db.queryAll(
        `SELECT 
          ws.*,
          wt.name as template_name,
          COALESCE(SUM(sl.repetitions), 0) as total_reps,
          COUNT(DISTINCT el.id) as total_exercises,
          COUNT(sl.id) as total_sets
        FROM workout_sessions ws
        LEFT JOIN workout_templates wt ON ws.template_id = wt.id
        LEFT JOIN exercise_logs el ON el.session_id = ws.id
        LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
        WHERE ws.user_id = ?
        GROUP BY ws.id, wt.name
        ORDER BY ws.workout_date DESC, ws.id DESC
        LIMIT 14`,
        [userId]
      );
      const recentSessions = recentSessionsRaw.map((s) => ({
        ...s,
        id: Number(s.id),
        template_id: s.template_id !== null ? Number(s.template_id) : null,
        duration_minutes: Number(s.duration_minutes || 0),
        total_reps: Number(s.total_reps || 0),
        total_exercises: Number(s.total_exercises || 0),
        total_sets: Number(s.total_sets || 0)
      }));
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const past14Dates = [];
      for (let i = 13; i >= 0; i--) {
        const d = /* @__PURE__ */ new Date();
        d.setDate(d.getDate() - i);
        past14Dates.push({ day: dayNames[d.getDay()], date: getLocalDateString(d) });
      }
      const ninetyDaysSessions = await db.queryAll(
        `SELECT workout_date, workout_type, status
         FROM workout_sessions
         WHERE user_id = ? AND status IN ('completed', 'rest')
         ORDER BY workout_date DESC, id DESC
         LIMIT 120`,
        [userId]
      );
      const sessionByDate = /* @__PURE__ */ new Map();
      for (const s of ninetyDaysSessions) {
        if (!sessionByDate.has(s.workout_date)) {
          sessionByDate.set(s.workout_date, { workout_type: s.workout_type, status: s.status });
        }
      }
      const consistencyList = past14Dates.map(({ day, date }) => {
        const match = sessionByDate.get(date);
        return {
          day,
          date,
          has_workout: Boolean(match),
          workout_type: match?.workout_type,
          status: match?.status
        };
      });
      for (const [date, info] of sessionByDate.entries()) {
        if (!past14Dates.some((d) => d.date === date)) {
          consistencyList.push({
            day: "",
            date,
            has_workout: true,
            workout_type: info.workout_type,
            status: info.status
          });
        }
      }
      const sixMonthsAgo = getDateStringMonthsAgo(6);
      const monthlyVolumeRaw = await db.queryAll(
        `SELECT 
          substr(ws.workout_date, 1, 7) as month,
          COUNT(DISTINCT ws.id) as workouts_count,
          COALESCE(SUM(sl.repetitions), 0) as total_reps
         FROM workout_sessions ws
         LEFT JOIN exercise_logs el ON el.session_id = ws.id
         LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
         WHERE ws.user_id = ? AND ws.status = 'completed' AND ws.workout_date >= ?
         GROUP BY substr(ws.workout_date, 1, 7)
         ORDER BY month ASC`,
        [userId, sixMonthsAgo]
      );
      const monthlyVolume = monthlyVolumeRaw.map((m) => ({
        month: m.month,
        workouts_count: Number(m.workouts_count || 0),
        total_reps: Number(m.total_reps || 0)
      }));
      const recentRepTrendsRaw = await db.queryAll(
        `SELECT * FROM (
          SELECT 
            ws.id,
            ws.workout_date,
            ws.workout_type,
            COALESCE(SUM(sl.repetitions), 0) as total_reps
          FROM workout_sessions ws
          JOIN exercise_logs el ON el.session_id = ws.id
          JOIN set_logs sl ON sl.exercise_log_id = el.id
          WHERE ws.user_id = ? AND ws.status = 'completed'
          GROUP BY ws.id, ws.workout_date, ws.workout_type
          ORDER BY ws.workout_date DESC, ws.id DESC
          LIMIT 15
        ) sub
        ORDER BY sub.workout_date ASC, sub.id ASC`,
        [userId]
      );
      const recentRepTrends = recentRepTrendsRaw.map((r) => ({
        id: Number(r.id),
        date: r.workout_date,
        workout_date: r.workout_date,
        workout_type: r.workout_type,
        total_reps: Number(r.total_reps || 0)
      }));
      res.json({
        user,
        today_schedule: currentCycleItem ? {
          cycle_order: Number(currentCycleItem.cycle_order),
          workout_type: currentCycleItem.workout_type,
          template_id: currentCycleItem.template_id !== null ? Number(currentCycleItem.template_id) : null,
          template_name: currentCycleItem.template_name,
          is_rest: currentCycleItem.workout_type.toLowerCase() === "rest",
          is_completed_today: !!todaySession
        } : {
          cycle_order: 1,
          workout_type: templates[0]?.name || "Arms",
          template_id: templates[0]?.id || null,
          template_name: templates[0]?.name || "Arms",
          is_rest: false,
          is_completed_today: false
        },
        schedule_cycle: scheduleWithState,
        stats: {
          total_workouts: totalWorkouts,
          workouts_this_month: monthWorkouts,
          current_streak: currentStreak,
          total_repetitions: totalRepsAllTime,
          total_personal_records: totalPersonalRecords,
          last_workout: lastTrainingSession ? {
            id: Number(lastTrainingSession.id),
            workout_type: lastTrainingSession.workout_type,
            workout_date: lastTrainingSession.workout_date,
            days_ago: getDaysSince(lastTrainingSession.workout_date)
          } : null
        },
        templates,
        exercise_snapshots: exerciseSnapshots,
        recent_sessions: recentSessions,
        weekly_consistency: consistencyList,
        monthly_volume: monthlyVolume,
        recent_rep_trends: recentRepTrends
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// server/src/routes/settings.ts
var import_express7 = require("express");
function createSettingsRouter(db) {
  const router = (0, import_express7.Router)();
  router.get("/export", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const [
        users,
        templates,
        scheduledWorkouts,
        exercises,
        templateExercises,
        sessions,
        exerciseLogs,
        setLogs
      ] = await Promise.all([
        db.queryAll("SELECT id, username, created_at FROM users WHERE id = ?", [userId]),
        db.queryAll("SELECT id, name, description, created_at FROM workout_templates WHERE user_id = ?", [userId]),
        db.queryAll("SELECT id, template_id, cycle_order, workout_type FROM scheduled_workouts WHERE user_id = ?", [userId]),
        db.queryAll("SELECT id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes, created_at FROM exercises WHERE user_id = ?", [userId]),
        db.queryAll(
          `SELECT te.id, te.template_id, te.exercise_id, te.exercise_order, te.default_sets
           FROM template_exercises te
           JOIN workout_templates wt ON te.template_id = wt.id
           WHERE wt.user_id = ?`,
          [userId]
        ),
        db.queryAll("SELECT id, template_id, workout_type, workout_date, started_at, completed_at, duration_minutes, status, notes, created_at FROM workout_sessions WHERE user_id = ?", [userId]),
        db.queryAll(
          `SELECT el.id, el.session_id, el.exercise_id, el.weight_used, el.exercise_order, el.notes
           FROM exercise_logs el
           JOIN workout_sessions ws ON el.session_id = ws.id
           WHERE ws.user_id = ?`,
          [userId]
        ),
        db.queryAll(
          `SELECT sl.id, sl.exercise_log_id, sl.set_number, sl.repetitions
           FROM set_logs sl
           JOIN exercise_logs el ON sl.exercise_log_id = el.id
           JOIN workout_sessions ws ON el.session_id = ws.id
           WHERE ws.user_id = ?`,
          [userId]
        )
      ]);
      const exportData = {
        version: "2.0",
        exported_at: (/* @__PURE__ */ new Date()).toISOString(),
        data: {
          users,
          templates,
          scheduled_workouts: scheduledWorkouts,
          exercises,
          template_exercises: templateExercises,
          workout_sessions: sessions,
          exercise_logs: exerciseLogs,
          set_logs: setLogs
        }
      };
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=progressive_tracker_export_${getLocalDateString()}.json`
      );
      res.json(exportData);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/import", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const data = req.body?.data;
      const requiredArrays = [
        "templates",
        "scheduled_workouts",
        "exercises",
        "template_exercises",
        "workout_sessions",
        "exercise_logs",
        "set_logs"
      ];
      if (!data || requiredArrays.some((key) => !Array.isArray(data[key]))) {
        return res.status(400).json({
          error: "Invalid backup file format. Please select a JSON export from Progressive Overload Tracker."
        });
      }
      await db.transaction(async (tx) => {
        await tx.execute(
          `DELETE FROM set_logs WHERE exercise_log_id IN (
             SELECT el.id FROM exercise_logs el
             JOIN workout_sessions ws ON el.session_id = ws.id
             WHERE ws.user_id = ?
           )`,
          [userId]
        );
        await tx.execute(
          `DELETE FROM exercise_logs WHERE session_id IN (
             SELECT id FROM workout_sessions WHERE user_id = ?
           )`,
          [userId]
        );
        await tx.execute("DELETE FROM workout_sessions WHERE user_id = ?", [userId]);
        await tx.execute(
          `DELETE FROM template_exercises WHERE template_id IN (
             SELECT id FROM workout_templates WHERE user_id = ?
           )`,
          [userId]
        );
        await tx.execute("DELETE FROM scheduled_workouts WHERE user_id = ?", [userId]);
        await tx.execute("DELETE FROM exercises WHERE user_id = ?", [userId]);
        await tx.execute("DELETE FROM workout_templates WHERE user_id = ?", [userId]);
        const templateIdMap = /* @__PURE__ */ new Map();
        for (const t of data.templates) {
          const inserted = await tx.queryOne(
            `INSERT INTO workout_templates (user_id, name, description, created_at)
             VALUES (?, ?, ?, ?)
             RETURNING id`,
            [userId, t.name, t.description ?? null, t.created_at || (/* @__PURE__ */ new Date()).toISOString()]
          );
          if (t.id !== void 0 && t.id !== null) {
            templateIdMap.set(Number(t.id), Number(inserted.id));
          }
        }
        const exerciseIdMap = /* @__PURE__ */ new Map();
        for (const e of data.exercises) {
          const inserted = await tx.queryOne(
            `INSERT INTO exercises (user_id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [
              userId,
              e.name,
              e.muscle_group,
              e.default_weight ?? 10,
              e.target_min_reps ?? 8,
              e.target_max_reps ?? 12,
              e.notes ?? null,
              e.created_at || (/* @__PURE__ */ new Date()).toISOString()
            ]
          );
          if (e.id !== void 0 && e.id !== null) {
            exerciseIdMap.set(Number(e.id), Number(inserted.id));
          }
        }
        for (const s of data.scheduled_workouts) {
          const mappedTemplateId = s.template_id !== null && s.template_id !== void 0 ? templateIdMap.get(Number(s.template_id)) ?? null : null;
          await tx.execute(
            `INSERT INTO scheduled_workouts (user_id, template_id, cycle_order, workout_type)
             VALUES (?, ?, ?, ?)`,
            [userId, mappedTemplateId, s.cycle_order, s.workout_type]
          );
        }
        for (const te of data.template_exercises) {
          const mappedTemplateId = templateIdMap.get(Number(te.template_id));
          const mappedExerciseId = exerciseIdMap.get(Number(te.exercise_id));
          if (mappedTemplateId && mappedExerciseId) {
            await tx.execute(
              `INSERT INTO template_exercises (template_id, exercise_id, exercise_order, default_sets)
               VALUES (?, ?, ?, ?)`,
              [mappedTemplateId, mappedExerciseId, te.exercise_order, te.default_sets ?? 3]
            );
          }
        }
        const sessionIdMap = /* @__PURE__ */ new Map();
        for (const ws of data.workout_sessions) {
          const mappedTemplateId = ws.template_id !== null && ws.template_id !== void 0 ? templateIdMap.get(Number(ws.template_id)) ?? null : null;
          const inserted = await tx.queryOne(
            `INSERT INTO workout_sessions (user_id, template_id, workout_type, workout_date, started_at, completed_at, duration_minutes, status, notes, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [
              userId,
              mappedTemplateId,
              ws.workout_type,
              ws.workout_date,
              ws.started_at ?? null,
              ws.completed_at ?? null,
              ws.duration_minutes ?? 0,
              ws.status,
              ws.notes ?? null,
              ws.created_at || (/* @__PURE__ */ new Date()).toISOString()
            ]
          );
          if (ws.id !== void 0 && ws.id !== null) {
            sessionIdMap.set(Number(ws.id), Number(inserted.id));
          }
        }
        const exerciseLogIdMap = /* @__PURE__ */ new Map();
        for (const el of data.exercise_logs) {
          const mappedSessionId = sessionIdMap.get(Number(el.session_id));
          const mappedExerciseId = exerciseIdMap.get(Number(el.exercise_id));
          if (mappedSessionId && mappedExerciseId) {
            const inserted = await tx.queryOne(
              `INSERT INTO exercise_logs (session_id, exercise_id, weight_used, exercise_order, notes)
               VALUES (?, ?, ?, ?, ?)
               RETURNING id`,
              [
                mappedSessionId,
                mappedExerciseId,
                el.weight_used,
                el.exercise_order,
                el.notes ?? null
              ]
            );
            if (el.id !== void 0 && el.id !== null) {
              exerciseLogIdMap.set(Number(el.id), Number(inserted.id));
            }
          }
        }
        for (const sl of data.set_logs) {
          const mappedLogId = exerciseLogIdMap.get(Number(sl.exercise_log_id));
          if (mappedLogId) {
            await tx.execute(
              `INSERT INTO set_logs (exercise_log_id, set_number, repetitions)
               VALUES (?, ?, ?)`,
              [mappedLogId, sl.set_number, sl.repetitions]
            );
          }
        }
        if (tx.syncSequences) {
          await tx.syncSequences();
        }
      });
      res.json({
        message: `Imported ${data.workout_sessions.length} workout session(s) and ${data.exercises.length} exercise(s) into your account!`
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.get("/export-csv", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const rows = await db.queryAll(
        `SELECT 
          ws.workout_date,
          ws.workout_type,
          ws.duration_minutes,
          ws.status,
          e.name as exercise_name,
          e.muscle_group,
          el.weight_used,
          sl.set_number,
          sl.repetitions
        FROM workout_sessions ws
        LEFT JOIN exercise_logs el ON el.session_id = ws.id
        LEFT JOIN exercises e ON el.exercise_id = e.id
        LEFT JOIN set_logs sl ON sl.exercise_log_id = el.id
        WHERE ws.user_id = ?
        ORDER BY ws.workout_date DESC, ws.id DESC, el.exercise_order ASC, sl.set_number ASC`,
        [userId]
      );
      const headers = [
        "Date",
        "Workout Type",
        "Duration (min)",
        "Status",
        "Exercise",
        "Muscle Group",
        "Weight (kg)",
        "Set",
        "Reps"
      ];
      const csvLines = [headers.join(",")];
      rows.forEach((r) => {
        const line = [
          `"${r.workout_date || ""}"`,
          `"${r.workout_type || ""}"`,
          r.duration_minutes || 0,
          `"${r.status || ""}"`,
          `"${(r.exercise_name || "").replace(/"/g, '""')}"`,
          `"${r.muscle_group || ""}"`,
          r.weight_used || "",
          r.set_number || "",
          r.repetitions !== null && r.repetitions !== void 0 ? r.repetitions : ""
        ];
        csvLines.push(line.join(","));
      });
      const csvContent = csvLines.join("\n");
      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=workout_history_${getLocalDateString()}.csv`
      );
      res.send(csvContent);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/reset", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const { mode } = req.body;
      if (mode === "history_only") {
        await db.transaction(async (tx) => {
          await tx.execute(
            `DELETE FROM set_logs WHERE exercise_log_id IN (
               SELECT el.id FROM exercise_logs el
               JOIN workout_sessions ws ON el.session_id = ws.id
               WHERE ws.user_id = ?
             )`,
            [userId]
          );
          await tx.execute(
            `DELETE FROM exercise_logs WHERE session_id IN (
               SELECT id FROM workout_sessions WHERE user_id = ?
             )`,
            [userId]
          );
          await tx.execute("DELETE FROM workout_sessions WHERE user_id = ?", [userId]);
        });
        return res.json({ message: "Your workout session history has been cleared." });
      }
      if (mode === "factory_reset") {
        await seedUserDefaults(db, userId, true);
        return res.json({ message: "Your account has been reset to default templates and exercises." });
      }
      res.status(400).json({ error: "Invalid reset mode. Must be 'history_only' or 'factory_reset'." });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  router.post("/seed-demo", async (req, res) => {
    try {
      const userId = getReqUserId(req);
      const userTemplates = await db.queryAll(
        "SELECT id, name FROM workout_templates WHERE user_id = ?",
        [userId]
      );
      const userExercises = await db.queryAll(
        "SELECT id, name FROM exercises WHERE user_id = ?",
        [userId]
      );
      const tplByName = new Map(userTemplates.map((t) => [t.name.toLowerCase(), Number(t.id)]));
      const exByName = new Map(userExercises.map((e) => [e.name.toLowerCase(), Number(e.id)]));
      const sampleWorkouts = [
        {
          offsetDays: 14,
          type: "Arms",
          exercises: [
            { name: "Preacher Curls", weight: 10, sets: [10, 8, 7] },
            { name: "Skull Crushers", weight: 10, sets: [10, 9, 8] },
            { name: "Front Raise", weight: 10, sets: [10, 8, 8] },
            { name: "Lateral Raise", weight: 10, sets: [8, 8, 7] }
          ]
        },
        {
          offsetDays: 12,
          type: "Back",
          exercises: [
            { name: "Wide Dumbell Row", weight: 10, sets: [10, 9, 8] },
            { name: "Close Dumbell row", weight: 10, sets: [9, 8, 8] },
            { name: "Shrugs", weight: 10, sets: [12, 12, 12] }
          ]
        },
        {
          offsetDays: 10,
          type: "Legs",
          exercises: [
            { name: "RDL", weight: 10, sets: [10, 9, 9] },
            { name: "Squats", weight: 10, sets: [10, 10, 9] }
          ]
        },
        { offsetDays: 8, type: "Rest", exercises: [] },
        {
          offsetDays: 6,
          type: "Arms",
          exercises: [
            { name: "Preacher Curls", weight: 10, sets: [12, 10, 9] },
            { name: "Skull Crushers", weight: 10, sets: [11, 10, 9] },
            { name: "Front Raise", weight: 10, sets: [11, 9, 9] },
            { name: "Lateral Raise", weight: 10, sets: [9, 9, 8] }
          ]
        },
        {
          offsetDays: 4,
          type: "Back",
          exercises: [
            { name: "Wide Dumbell Row", weight: 10, sets: [11, 10, 9] },
            { name: "Close Dumbell row", weight: 10, sets: [10, 9, 8] },
            { name: "Shrugs", weight: 10, sets: [14, 13, 12] }
          ]
        },
        {
          offsetDays: 1,
          type: "Legs",
          exercises: [
            { name: "RDL", weight: 10, sets: [11, 10, 10] },
            { name: "Squats", weight: 10, sets: [11, 11, 10] }
          ]
        }
      ];
      await db.transaction(async (tx) => {
        await tx.execute(
          `DELETE FROM set_logs WHERE exercise_log_id IN (
             SELECT el.id FROM exercise_logs el
             JOIN workout_sessions ws ON el.session_id = ws.id
             WHERE ws.user_id = ?
           )`,
          [userId]
        );
        await tx.execute(
          `DELETE FROM exercise_logs WHERE session_id IN (
             SELECT id FROM workout_sessions WHERE user_id = ?
           )`,
          [userId]
        );
        await tx.execute("DELETE FROM workout_sessions WHERE user_id = ?", [userId]);
        for (const sw of sampleWorkouts) {
          const d = /* @__PURE__ */ new Date();
          d.setDate(d.getDate() - sw.offsetDays);
          const dateStr = getLocalDateString(d);
          const tplId = sw.type === "Rest" ? null : tplByName.get(sw.type.toLowerCase()) ?? null;
          const insertedSession = await tx.queryOne(
            `INSERT INTO workout_sessions (user_id, template_id, workout_type, workout_date, duration_minutes, status)
             VALUES (?, ?, ?, ?, ?, ?)
             RETURNING id`,
            [
              userId,
              tplId,
              sw.type,
              dateStr,
              sw.type === "Rest" ? 0 : 42,
              sw.type === "Rest" ? "rest" : "completed"
            ]
          );
          const sessionId = Number(insertedSession.id);
          for (let exIdx = 0; exIdx < sw.exercises.length; exIdx++) {
            const ex = sw.exercises[exIdx];
            const exId = exByName.get(ex.name.toLowerCase());
            if (!exId) continue;
            const insertedEx = await tx.queryOne(
              `INSERT INTO exercise_logs (session_id, exercise_id, weight_used, exercise_order)
               VALUES (?, ?, ?, ?)
               RETURNING id`,
              [sessionId, exId, ex.weight, exIdx + 1]
            );
            const exLogId = Number(insertedEx.id);
            for (let sIdx = 0; sIdx < ex.sets.length; sIdx++) {
              await tx.execute(
                `INSERT INTO set_logs (exercise_log_id, set_number, repetitions)
                 VALUES (?, ?, ?)`,
                [exLogId, sIdx + 1, ex.sets[sIdx]]
              );
            }
          }
        }
      });
      res.json({
        message: "Sample workout data generated for your account!"
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  return router;
}

// server/src/app.ts
function createApp(db) {
  const app = (0, import_express8.default)();
  app.use((0, import_cors.default)());
  app.use(import_express8.default.json({ limit: "5mb" }));
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  });
  app.get("/api/health", async (_req, res) => {
    try {
      await db.queryOne("SELECT 1 as ok");
      res.json({
        status: "ok",
        database: db.dialect,
        storage: db.dialect === "postgres" ? "cloud_postgres" : "local_sqlite",
        auth: true,
        time: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch (err) {
      res.status(503).json({
        status: "error",
        database: db.dialect,
        error: err.message
      });
    }
  });
  app.use("/api/auth", createAuthRouter(db));
  const authGuard = requireAuth(db);
  app.use("/api/exercises", authGuard, createExercisesRouter(db));
  app.use("/api/templates", authGuard, createTemplatesRouter(db));
  app.use("/api/schedule", authGuard, createScheduleRouter(db));
  app.use("/api/workouts", authGuard, createWorkoutsRouter(db));
  app.use("/api/stats", authGuard, createStatsRouter(db));
  app.use("/api/settings", authGuard, createSettingsRouter(db));
  return app;
}

// server/src/db/postgresAdapter.ts
var import_pg = require("pg");
import_pg.types.setTypeParser(20, (val) => parseInt(val, 10));
import_pg.types.setTypeParser(1700, (val) => parseFloat(val));
var SEQUENCE_TABLES = [
  "users",
  "workout_templates",
  "scheduled_workouts",
  "exercises",
  "template_exercises",
  "workout_sessions",
  "exercise_logs",
  "set_logs"
];
function getPostgresConnectionString() {
  const candidates = [
    process.env.NETLIFY_DATABASE_URL,
    process.env.NETLIFY_DATABASE_URL_UNPOOLED,
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.SUPABASE_DB_URL
  ];
  const found = candidates.find((v) => typeof v === "string" && v.trim().length > 0);
  return found ? found.trim() : null;
}
function convertPlaceholdersToPg(sql) {
  let result = "";
  let paramIndex = 1;
  let inSingleQuote = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      result += ch;
      if (inSingleQuote && sql[i + 1] === "'") {
        result += sql[++i];
      } else {
        inSingleQuote = !inSingleQuote;
      }
    } else if (ch === "?" && !inSingleQuote) {
      result += `$${paramIndex++}`;
    } else {
      result += ch;
    }
  }
  return result;
}
function shouldUseSsl(connectionString) {
  const lower = connectionString.toLowerCase();
  if (lower.includes("sslmode=disable")) {
    return false;
  }
  if (lower.includes("localhost") || lower.includes("127.0.0.1")) {
    return false;
  }
  return { rejectUnauthorized: false };
}
var PostgresClientWrapper = class _PostgresClientWrapper {
  constructor(executor, pool) {
    this.executor = executor;
    this.pool = pool;
  }
  dialect = "postgres";
  async queryAll(sql, params = []) {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await this.executor.query(pgSql, params);
    return res.rows;
  }
  async queryOne(sql, params = []) {
    const rows = await this.queryAll(sql, params);
    return rows[0];
  }
  async execute(sql, params = []) {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await this.executor.query(pgSql, params);
    return { rowCount: res.rowCount ?? 0 };
  }
  async execRaw(sql) {
    await this.executor.query(sql);
  }
  async transaction(fn) {
    if (this.executor !== this.pool) {
      return fn(this);
    }
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const txWrapper = new _PostgresClientWrapper(client, this.pool);
      const result = await fn(txWrapper);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {
      });
      throw err;
    } finally {
      client.release();
    }
  }
  async syncSequences() {
    for (const table of SEQUENCE_TABLES) {
      await this.executor.query(
        `SELECT setval(
          pg_get_serial_sequence($1, 'id'),
          COALESCE((SELECT MAX(id) FROM ${table}), 1),
          (SELECT COUNT(*) > 0 FROM ${table})
        )`,
        [table]
      );
    }
  }
  async close() {
    await this.pool.end();
  }
};
var cachedPool = null;
var cachedConnStr = null;
function createPostgresDb(connectionString) {
  const connStr = connectionString || getPostgresConnectionString();
  if (!connStr) {
    throw new Error(
      "Missing PostgreSQL connection string (DATABASE_URL or POSTGRES_URL)."
    );
  }
  if (!cachedPool || cachedConnStr !== connStr) {
    cachedConnStr = connStr;
    cachedPool = new import_pg.Pool({
      connectionString: connStr,
      ssl: shouldUseSsl(connStr),
      max: 5,
      idleTimeoutMillis: 1e4,
      connectionTimeoutMillis: 1e4
    });
  }
  return new PostgresClientWrapper(cachedPool, cachedPool);
}

// server/src/db/schema.ts
var SQLITE_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workout_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(user_id, name)
);

CREATE TABLE IF NOT EXISTS scheduled_workouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  cycle_order INTEGER NOT NULL,
  workout_type TEXT NOT NULL,
  UNIQUE(user_id, cycle_order)
);

CREATE TABLE IF NOT EXISTS exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  default_weight REAL NOT NULL DEFAULT 10.0,
  target_min_reps INTEGER NOT NULL DEFAULT 8,
  target_max_reps INTEGER NOT NULL DEFAULT 12,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE(user_id, name)
);

CREATE TABLE IF NOT EXISTS template_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  exercise_order INTEGER NOT NULL,
  default_sets INTEGER NOT NULL DEFAULT 3,
  UNIQUE(template_id, exercise_id),
  UNIQUE(template_id, exercise_order)
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  workout_type TEXT NOT NULL,
  workout_date TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  duration_minutes INTEGER DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('in_progress', 'completed', 'skipped', 'rest')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS exercise_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  weight_used REAL NOT NULL,
  exercise_order INTEGER NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS set_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exercise_log_id INTEGER NOT NULL REFERENCES exercise_logs(id) ON DELETE CASCADE,
  set_number INTEGER NOT NULL,
  repetitions INTEGER NOT NULL CHECK(repetitions >= 0),
  UNIQUE(exercise_log_id, set_number)
);
`;
var POSTGRES_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workout_templates (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'),
  UNIQUE(user_id, name)
);

CREATE TABLE IF NOT EXISTS scheduled_workouts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  cycle_order INTEGER NOT NULL,
  workout_type TEXT NOT NULL,
  UNIQUE(user_id, cycle_order)
);

CREATE TABLE IF NOT EXISTS exercises (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  default_weight DOUBLE PRECISION NOT NULL DEFAULT 10.0,
  target_min_reps INTEGER NOT NULL DEFAULT 8,
  target_max_reps INTEGER NOT NULL DEFAULT 12,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS'),
  UNIQUE(user_id, name)
);

CREATE TABLE IF NOT EXISTS template_exercises (
  id SERIAL PRIMARY KEY,
  template_id INTEGER NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  exercise_order INTEGER NOT NULL,
  default_sets INTEGER NOT NULL DEFAULT 3,
  UNIQUE(template_id, exercise_id),
  UNIQUE(template_id, exercise_order)
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
  template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
  workout_type TEXT NOT NULL,
  workout_date TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  duration_minutes INTEGER DEFAULT 0,
  status TEXT NOT NULL CHECK(status IN ('in_progress', 'completed', 'skipped', 'rest')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT to_char(NOW(), 'YYYY-MM-DD HH24:MI:SS')
);

CREATE TABLE IF NOT EXISTS exercise_logs (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  weight_used DOUBLE PRECISION NOT NULL,
  exercise_order INTEGER NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS set_logs (
  id SERIAL PRIMARY KEY,
  exercise_log_id INTEGER NOT NULL REFERENCES exercise_logs(id) ON DELETE CASCADE,
  set_number INTEGER NOT NULL,
  repetitions INTEGER NOT NULL CHECK(repetitions >= 0),
  UNIQUE(exercise_log_id, set_number)
);
`;
async function migrateSqliteToMultiUser(db) {
  const userCols = await db.queryAll("PRAGMA table_info(users)");
  const userColNames = new Set(userCols.map((c) => c.name));
  if (!userColNames.has("email")) {
    await db.execRaw("ALTER TABLE users ADD COLUMN email TEXT;");
  }
  if (!userColNames.has("password_hash")) {
    await db.execRaw("ALTER TABLE users ADD COLUMN password_hash TEXT;");
  }
  await db.execRaw("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);");
  const tplCols = await db.queryAll("PRAGMA table_info(workout_templates)");
  const tplColNames = new Set(tplCols.map((c) => c.name));
  if (!tplColNames.has("user_id")) {
    await db.execute(
      `INSERT INTO users (id, username) VALUES (1, 'Athlete') ON CONFLICT (id) DO NOTHING`
    );
    await db.execRaw(`
      PRAGMA foreign_keys = OFF;
      BEGIN TRANSACTION;

      CREATE TABLE workout_templates_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        description TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        UNIQUE(user_id, name)
      );
      INSERT INTO workout_templates_new (id, user_id, name, description, created_at)
      SELECT id, 1, name, description, created_at FROM workout_templates;
      DROP TABLE workout_templates;
      ALTER TABLE workout_templates_new RENAME TO workout_templates;

      CREATE TABLE scheduled_workouts_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
        template_id INTEGER REFERENCES workout_templates(id) ON DELETE SET NULL,
        cycle_order INTEGER NOT NULL,
        workout_type TEXT NOT NULL,
        UNIQUE(user_id, cycle_order)
      );
      INSERT INTO scheduled_workouts_new (id, user_id, template_id, cycle_order, workout_type)
      SELECT id, 1, template_id, cycle_order, workout_type FROM scheduled_workouts;
      DROP TABLE scheduled_workouts;
      ALTER TABLE scheduled_workouts_new RENAME TO scheduled_workouts;

      CREATE TABLE exercises_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        muscle_group TEXT NOT NULL,
        default_weight REAL NOT NULL DEFAULT 10.0,
        target_min_reps INTEGER NOT NULL DEFAULT 8,
        target_max_reps INTEGER NOT NULL DEFAULT 12,
        notes TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
        UNIQUE(user_id, name)
      );
      INSERT INTO exercises_new (id, user_id, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes, created_at)
      SELECT id, 1, name, muscle_group, default_weight, target_min_reps, target_max_reps, notes, created_at FROM exercises;
      DROP TABLE exercises;
      ALTER TABLE exercises_new RENAME TO exercises;

      COMMIT;
      PRAGMA foreign_keys = ON;
    `);
  }
  const sessCols = await db.queryAll("PRAGMA table_info(workout_sessions)");
  const sessColNames = new Set(sessCols.map((c) => c.name));
  if (!sessColNames.has("user_id")) {
    await db.execRaw(
      "ALTER TABLE workout_sessions ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1;"
    );
  }
  await db.execRaw(`
    CREATE INDEX IF NOT EXISTS idx_sessions_date ON workout_sessions(workout_date);
    CREATE INDEX IF NOT EXISTS idx_sessions_status ON workout_sessions(status);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON workout_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_templates_user ON workout_templates(user_id);
    CREATE INDEX IF NOT EXISTS idx_schedule_user ON scheduled_workouts(user_id);
    CREATE INDEX IF NOT EXISTS idx_exercises_user ON exercises(user_id);
    CREATE INDEX IF NOT EXISTS idx_exercise_logs_session ON exercise_logs(session_id);
    CREATE INDEX IF NOT EXISTS idx_exercise_logs_exercise ON exercise_logs(exercise_id);
    CREATE INDEX IF NOT EXISTS idx_set_logs_exercise_log ON set_logs(exercise_log_id);
    CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
  `);
}
async function migratePostgresToMultiUser(db) {
  const tplCount = await db.queryOne(
    "SELECT COUNT(*) as count FROM workout_templates"
  );
  if (Number(tplCount?.count || 0) > 0) {
    await db.execute(
      `INSERT INTO users (id, username) VALUES (1, 'Athlete') ON CONFLICT (id) DO NOTHING`
    );
  }
  await db.execRaw(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);

    ALTER TABLE workout_templates ADD COLUMN IF NOT EXISTS user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;
    ALTER TABLE scheduled_workouts ADD COLUMN IF NOT EXISTS user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;
    ALTER TABLE exercises ADD COLUMN IF NOT EXISTS user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;
    ALTER TABLE workout_sessions ADD COLUMN IF NOT EXISTS user_id INTEGER NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE;

    ALTER TABLE workout_templates DROP CONSTRAINT IF EXISTS workout_templates_name_key;
    ALTER TABLE scheduled_workouts DROP CONSTRAINT IF EXISTS scheduled_workouts_cycle_order_key;
    ALTER TABLE exercises DROP CONSTRAINT IF EXISTS exercises_name_key;

    CREATE UNIQUE INDEX IF NOT EXISTS idx_workout_templates_user_name ON workout_templates(user_id, name);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_scheduled_workouts_user_order ON scheduled_workouts(user_id, cycle_order);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_exercises_user_name ON exercises(user_id, name);

    CREATE INDEX IF NOT EXISTS idx_sessions_date ON workout_sessions(workout_date);
    CREATE INDEX IF NOT EXISTS idx_sessions_status ON workout_sessions(status);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON workout_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_templates_user ON workout_templates(user_id);
    CREATE INDEX IF NOT EXISTS idx_schedule_user ON scheduled_workouts(user_id);
    CREATE INDEX IF NOT EXISTS idx_exercises_user ON exercises(user_id);
    CREATE INDEX IF NOT EXISTS idx_exercise_logs_session ON exercise_logs(session_id);
    CREATE INDEX IF NOT EXISTS idx_exercise_logs_exercise ON exercise_logs(exercise_id);
    CREATE INDEX IF NOT EXISTS idx_set_logs_exercise_log ON set_logs(exercise_log_id);
    CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
  `);
}
async function initSchema(db) {
  const sql = db.dialect === "postgres" ? POSTGRES_SCHEMA_SQL : SQLITE_SCHEMA_SQL;
  await db.execRaw(sql);
  if (db.dialect === "postgres") {
    await migratePostgresToMultiUser(db);
  } else {
    await migrateSqliteToMultiUser(db);
  }
}

// api/index.ts
var cachedApp = null;
var initPromise = null;
async function getInitializedApp() {
  if (cachedApp) {
    return cachedApp;
  }
  if (!initPromise) {
    initPromise = (async () => {
      const db = createPostgresDb();
      await initSchema(db);
      await seedDatabase(db);
      const app = createApp(db);
      cachedApp = app;
      return app;
    })().catch((err) => {
      initPromise = null;
      cachedApp = null;
      throw err;
    });
  }
  return initPromise;
}
function sendJson(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
async function handler(req, res) {
  const connStr = getPostgresConnectionString();
  if (!connStr) {
    sendJson(res, 503, {
      status: "unconfigured",
      database: "none",
      storage: "unconfigured",
      error: "PostgreSQL database is not connected yet. Add Neon or Supabase Postgres in your Vercel project Storage tab (which sets DATABASE_URL / POSTGRES_URL) and redeploy."
    });
    return;
  }
  try {
    const app = await getInitializedApp();
    app(req, res);
  } catch (err) {
    console.error("Vercel API initialization error:", err);
    sendJson(res, 503, {
      status: "error",
      database: "postgres",
      error: err?.message || "Failed to connect to PostgreSQL database."
    });
  }
}
if (module.exports && module.exports.default) module.exports = module.exports.default;
