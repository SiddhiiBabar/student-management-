CREATE DATABASE IF NOT EXISTS studentdb;
USE studentdb;
CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  password_plain VARCHAR(100) NULL
);
CREATE TABLE IF NOT EXISTS profiles (
  student_id INT PRIMARY KEY, roll_no VARCHAR(30), course VARCHAR(50), semester VARCHAR(20), phone VARCHAR(20));
CREATE TABLE IF NOT EXISTS marks (
  student_id INT, subject VARCHAR(80), marks INT, max_marks INT, PRIMARY KEY (student_id, subject));
CREATE TABLE IF NOT EXISTS attendance (
  student_id INT, subject VARCHAR(80), attended INT, total INT, PRIMARY KEY (student_id, subject));
CREATE TABLE IF NOT EXISTS notices (
  id INT AUTO_INCREMENT PRIMARY KEY, title VARCHAR(150) NOT NULL, message VARCHAR(1000) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS pending (student_id INT PRIMARY KEY);

-- Already have a database? Run this once:
-- ALTER TABLE students ADD COLUMN password_plain VARCHAR(100) NULL;
