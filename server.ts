import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("nutriquest.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE,
    name TEXT,
    school TEXT,
    swipes_per_week INTEGER,
    dietary_restrictions TEXT,
    goals TEXT,
    points INTEGER DEFAULT 0,
    level INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS meal_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    date TEXT,
    meal_type TEXT,
    food_item TEXT,
    calories INTEGER,
    points_earned INTEGER,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // API Routes
  app.get("/api/user/:email", (req, res) => {
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(req.params.email);
    res.json(user || null);
  });

  app.post("/api/user", (req, res) => {
    const { email, name, school, swipes, restrictions, goals } = req.body;
    const info = db.prepare(`
      INSERT INTO users (email, name, school, swipes_per_week, dietary_restrictions, goals)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        name=excluded.name,
        school=excluded.school,
        swipes_per_week=excluded.swipes_per_week,
        dietary_restrictions=excluded.dietary_restrictions,
        goals=excluded.goals
    `).run(email, name, school, swipes, JSON.stringify(restrictions), goals);
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/meals/:email", (req, res) => {
    const user = db.prepare("SELECT id FROM users WHERE email = ?").get(req.params.email);
    if (!user) return res.status(404).json({ error: "User not found" });
    const meals = db.prepare("SELECT * FROM meal_plans WHERE user_id = ? ORDER BY date DESC").all(user.id);
    res.json(meals);
  });

  app.post("/api/meals", (req, res) => {
    const { email, date, meal_type, food_item, calories, points } = req.body;
    const user = db.prepare("SELECT id, points, level FROM users WHERE email = ?").get(email);
    if (!user) return res.status(404).json({ error: "User not found" });

    db.transaction(() => {
      db.prepare(`
        INSERT INTO meal_plans (user_id, date, meal_type, food_item, calories, points_earned)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(user.id, date, meal_type, food_item, calories, points);

      const newPoints = user.points + points;
      const newLevel = Math.floor(newPoints / 100) + 1;
      db.prepare("UPDATE users SET points = ?, level = ? WHERE id = ?").run(newPoints, newLevel, user.id);
    })();

    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
