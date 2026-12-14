import os, sqlite3, hmac
from flask import Flask, request, jsonify, session, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash

DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dist")
USE_SQLITE = os.environ.get("USE_SQLITE") == "1"  # laptop testing only

def setting(name, local_default):
    # On AWS (no USE_SQLITE) these must be set, otherwise the app will not start
    return os.environ.get(name, local_default) if USE_SQLITE else os.environ[name]

app = Flask(__name__, static_folder=None)
app.secret_key = setting("SECRET_KEY", "local-test-key")  # same on every EC2
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
ADMIN_USER = setting("ADMIN_USER", "admin")
ADMIN_PASSWORD = setting("ADMIN_PASSWORD", "admin123")

_migrated = False

def query(sql, params=(), write=False):
    global _migrated
    if USE_SQLITE:
        conn = sqlite3.connect("local.db")
        conn.execute("CREATE TABLE IF NOT EXISTS students (id INTEGER PRIMARY KEY AUTOINCREMENT, "
                     "name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL)")
        conn.executescript("""CREATE TABLE IF NOT EXISTS pending (student_id INT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS profiles (
  student_id INT PRIMARY KEY, roll_no VARCHAR(30), course VARCHAR(50), semester VARCHAR(20), phone VARCHAR(20));
CREATE TABLE IF NOT EXISTS marks (
  student_id INT, subject VARCHAR(80), marks INT, max_marks INT, PRIMARY KEY (student_id, subject));
CREATE TABLE IF NOT EXISTS attendance (
  student_id INT, subject VARCHAR(80), attended INT, total INT, PRIMARY KEY (student_id, subject));
CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);""")
        try:  # older databases do not have this column yet
            conn.execute("ALTER TABLE students ADD COLUMN password_plain TEXT")
        except sqlite3.OperationalError:
            pass
    else:
        import mysql.connector
        conn = mysql.connector.connect(
            host=os.environ["DB_HOST"], user=os.environ["DB_USER"],
            password=os.environ["DB_PASSWORD"], database=os.environ.get("DB_NAME", "studentdb"))
        sql = sql.replace("?", "%s")
        if not _migrated:  # add the column once on older databases
            try:
                conn.cursor().execute("ALTER TABLE students ADD COLUMN password_plain VARCHAR(100) NULL")
                conn.commit()
            except mysql.connector.Error:
                pass
            _migrated = True
    try:
        cur = conn.cursor()
        cur.execute(sql, params)
        if write:
            conn.commit()
            return cur.lastrowid
        return cur.fetchall()
    finally:
        conn.close()

def body():
    data = request.get_json(silent=True) or {}
    return lambda key: str(data.get(key, "")).strip()

@app.post("/api/login")
def login():
    field = body()
    role, username, password = field("role"), field("username"), field("password")
    user = None
    if role == "admin":
        if username == ADMIN_USER and hmac.compare_digest(password.encode(), ADMIN_PASSWORD.encode()):
            user = {"role": "admin", "name": "Admin"}
    else:
        rows = query("SELECT id, name, email, password_hash FROM students WHERE email = ?", (username.lower(),))
        if rows and check_password_hash(rows[0][3], password):
            user = {"role": "student", "id": rows[0][0], "name": rows[0][1], "email": rows[0][2]}
    if user and role != "admin" and query("SELECT 1 FROM pending WHERE student_id = ?", (user["id"],)):
        return jsonify(error="Your account is waiting for admin approval"), 403
    if not user:
        return jsonify(error="Wrong username or password"), 401
    session.clear()
    session["user"] = user
    return jsonify(user)

@app.post("/api/logout")
def logout():
    session.clear()
    return jsonify(ok=True)

@app.get("/api/me")
def me():
    return jsonify(user=session.get("user"))

def is_admin():
    return session.get("user", {}).get("role") == "admin"

@app.get("/api/students")
def list_students():
    if not is_admin():
        return jsonify(error="Admin login required"), 403
    rows = query("SELECT id, name, email, password_plain FROM students "
                 "WHERE id NOT IN (SELECT student_id FROM pending) ORDER BY id DESC")
    return jsonify([{"id": r[0], "name": r[1], "email": r[2], "password": r[3] or ""} for r in rows])

@app.post("/api/students")
def add_student():
    if not is_admin():
        return jsonify(error="Admin login required"), 403
    field = body()
    name, email, password = field("name"), field("email").lower(), field("password")
    if not name or "@" not in email or len(name) > 100 or len(email) > 150 or len(password) < 6:
        return jsonify(error="Enter a name, a valid email and a password of 6+ characters"), 400
    if query("SELECT id FROM students WHERE email = ?", (email,)):
        return jsonify(error="This email is already registered"), 400
    new_id = query("INSERT INTO students (name, email, password_hash, password_plain) VALUES (?, ?, ?, ?)",
                   (name, email, generate_password_hash(password), password), write=True)
    return jsonify(id=new_id, name=name, email=email), 201

def fail(message, code=400):
    return jsonify(error=message), code

@app.get("/api/students/<int:sid>/details")
def details(sid):
    if not is_admin() and session.get("user", {}).get("id") != sid:
        return fail("Not allowed", 403)
    p = query("SELECT roll_no, course, semester, phone FROM profiles WHERE student_id = ?", (sid,))
    marks = query("SELECT subject, marks, max_marks FROM marks WHERE student_id = ? ORDER BY subject", (sid,))
    att = query("SELECT subject, attended, total FROM attendance WHERE student_id = ? ORDER BY subject", (sid,))
    return jsonify(
        profile=dict(zip(("roll_no", "course", "semester", "phone"), p[0] if p else ("", "", "", ""))),
        marks=[{"subject": r[0], "got": r[1], "max": r[2]} for r in marks],
        attendance=[{"subject": r[0], "got": r[1], "max": r[2]} for r in att])

@app.post("/api/students/<int:sid>/<kind>")
def save_record(sid, kind):
    if not is_admin():
        return fail("Admin login required", 403)
    if not query("SELECT id FROM students WHERE id = ?", (sid,)):
        return fail("Student not found", 404)
    field = body()
    if kind == "account":
        name, password = field("name"), field("password")
        if not name or len(name) > 100 or (password and not 6 <= len(password) <= 100):
            return fail("Enter a name; a new password needs 6+ characters")
        query("UPDATE students SET name = ? WHERE id = ?", (name, sid), write=True)
        if password:
            query("UPDATE students SET password_hash = ?, password_plain = ? WHERE id = ?",
                  (generate_password_hash(password), password, sid), write=True)
    elif kind == "profile":
        values = [field(k) for k in ("roll_no", "course", "semester", "phone")]
        if any(len(v) > n for v, n in zip(values, (30, 50, 20, 20))):
            return fail("A profile value is too long")
        query("REPLACE INTO profiles VALUES (?, ?, ?, ?, ?)", (sid, *values), write=True)
    elif kind in ("marks", "attendance"):
        subject = field("subject")
        try:
            got, top = int(field("got")), int(field("max"))
        except ValueError:
            return fail("Enter whole numbers")
        if not subject or len(subject) > 80 or not 0 <= got <= top or not 0 < top <= 1000:
            return fail("Check the subject and numbers (first number cannot exceed the second)")
        query(f"REPLACE INTO {kind} VALUES (?, ?, ?, ?)", (sid, subject, got, top), write=True)
    else:
        return fail("Not found", 404)
    return jsonify(ok=True)

@app.delete("/api/students/<int:sid>")
def delete_student(sid):
    if not is_admin():
        return fail("Admin login required", 403)
    if not query("SELECT id FROM students WHERE id = ?", (sid,)):
        return fail("Student not found", 404)
    for table in ("marks", "attendance", "profiles", "pending"):
        query(f"DELETE FROM {table} WHERE student_id = ?", (sid,), write=True)
    query("DELETE FROM students WHERE id = ?", (sid,), write=True)
    return jsonify(ok=True)

@app.get("/api/notices")
def list_notices():
    if not session.get("user"):
        return fail("Login required", 401)
    rows = query("SELECT id, title, message, created_at FROM notices ORDER BY id DESC")
    return jsonify([{"id": r[0], "title": r[1], "message": r[2], "date": str(r[3])[:10]} for r in rows])

@app.post("/api/notices")
def add_notice():
    if not is_admin():
        return fail("Admin login required", 403)
    field = body()
    title, message = field("title"), field("message")
    if not title or not message or len(title) > 150 or len(message) > 1000:
        return fail("Enter a title and message")
    query("INSERT INTO notices (title, message) VALUES (?, ?)", (title, message), write=True)
    return jsonify(ok=True), 201

@app.post("/api/signup")
def signup():
    field = body()
    name, email, password = field("name"), field("email").lower(), field("password")
    if not name or "@" not in email or len(name) > 100 or len(email) > 150 or len(password) < 6:
        return jsonify(error="Enter a name, a valid email and a password of 6+ characters"), 400
    if query("SELECT id FROM students WHERE email = ?", (email,)):
        return jsonify(error="This email is already registered"), 400
    new_id = query("INSERT INTO students (name, email, password_hash, password_plain) VALUES (?, ?, ?, ?)",
                   (name, email, generate_password_hash(password, method="pbkdf2:sha256"), password), write=True)
    query("INSERT INTO pending (student_id) VALUES (?)", (new_id,), write=True)
    return jsonify(ok=True), 201

@app.get("/api/pending")
def list_pending():
    if not is_admin():
        return jsonify(error="Admin login required"), 403
    rows = query("SELECT s.id, s.name, s.email FROM students s JOIN pending p ON p.student_id = s.id ORDER BY s.id")
    return jsonify([{"id": r[0], "name": r[1], "email": r[2]} for r in rows])

@app.post("/api/pending/<int:sid>")
def decide(sid):
    if not is_admin():
        return jsonify(error="Admin login required"), 403
    action = body()("action")
    if action not in ("approve", "reject") or not query("SELECT 1 FROM pending WHERE student_id = ?", (sid,)):
        return jsonify(error="Request not found"), 404
    if action == "reject":
        query("DELETE FROM students WHERE id = ?", (sid,), write=True)
    query("DELETE FROM pending WHERE student_id = ?", (sid,), write=True)
    return jsonify(ok=True)

@app.get("/health")
def health():
    return "OK"

@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def frontend(path):
    if path.startswith("api/"):
        return jsonify(error="Not found"), 404
    if path and os.path.isfile(os.path.join(DIST, path)):
        return send_from_directory(DIST, path)
    return send_from_directory(DIST, "index.html")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
