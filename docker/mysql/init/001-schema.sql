SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS media_assets (
  id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) DEFAULT NULL,
  media_type ENUM('IMAGE','AUDIO','VIDEO') DEFAULT NULL,
  file_url VARCHAR(500) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courses (
  id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  description TEXT DEFAULT NULL,
  age_group ENUM('3','4','5','6','7','8') DEFAULT NULL,
  thumbnail_id INT DEFAULT NULL,
  status ENUM('DRAFT','PUBLISHED') DEFAULT 'DRAFT',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY thumbnail_id (thumbnail_id),
  CONSTRAINT courses_ibfk_1 FOREIGN KEY (thumbnail_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(255) DEFAULT NULL,
  parent_email VARCHAR(255) DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  role ENUM('USER','ADMIN','EXPERT','PARENT') DEFAULT 'USER',
  age_group ENUM('3','4','5','6','7','8') DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  parent_id INT DEFAULT NULL,
  daily_goal_minutes INT DEFAULT 15,
  PRIMARY KEY (id),
  UNIQUE KEY username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS topics (
  id INT NOT NULL AUTO_INCREMENT,
  course_id INT NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT DEFAULT NULL,
  sort_order INT DEFAULT 0,
  status ENUM('DRAFT','PUBLISHED') DEFAULT 'PUBLISHED',
  approval_status ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  reviewed_by INT DEFAULT NULL,
  review_notes TEXT DEFAULT NULL,
  reviewed_at DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY course_id (course_id),
  CONSTRAINT topics_ibfk_1 FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mini_games (
  id INT NOT NULL AUTO_INCREMENT,
  topic_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  game_type VARCHAR(50) NOT NULL,
  difficulty TINYINT UNSIGNED NOT NULL DEFAULT 1,
  points INT UNSIGNED NOT NULL DEFAULT 100,
  item_count TINYINT UNSIGNED NOT NULL DEFAULT 4,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_mini_games_topic_active (topic_id, is_active),
  CONSTRAINT fk_mini_games_topic FOREIGN KEY (topic_id) REFERENCES topics (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lessons (
  id INT NOT NULL AUTO_INCREMENT,
  topic_id INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  lesson_type ENUM('VIDEO','FLASHCARD','SPEAKING','QUIZ','GAME') NOT NULL,
  difficulty INT DEFAULT 1,
  sort_order INT DEFAULT 0,
  status ENUM('DRAFT','PUBLISHED') DEFAULT 'PUBLISHED',
  approval_status ENUM('PENDING','APPROVED','REJECTED') DEFAULT 'APPROVED',
  reviewed_by INT DEFAULT NULL,
  review_notes TEXT DEFAULT NULL,
  reviewed_at DATETIME DEFAULT NULL,
  target_age INT DEFAULT NULL,
  learning_outcomes TEXT DEFAULT NULL,
  sample_materials_url VARCHAR(255) DEFAULT NULL,
  mini_game_id INT DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lessons_mini_game_id (mini_game_id),
  KEY topic_id (topic_id),
  CONSTRAINT lessons_ibfk_1 FOREIGN KEY (topic_id) REFERENCES topics (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vocabularies (
  id INT NOT NULL AUTO_INCREMENT,
  topic_id INT NOT NULL,
  word VARCHAR(100) NOT NULL,
  meaning_vi VARCHAR(255) NOT NULL,
  phonetic VARCHAR(100) DEFAULT NULL,
  image_id INT DEFAULT NULL,
  audio_id INT DEFAULT NULL,
  PRIMARY KEY (id),
  KEY topic_id (topic_id),
  KEY image_id (image_id),
  KEY audio_id (audio_id),
  CONSTRAINT vocabularies_ibfk_1 FOREIGN KEY (topic_id) REFERENCES topics (id) ON DELETE CASCADE,
  CONSTRAINT vocabularies_ibfk_2 FOREIGN KEY (image_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT vocabularies_ibfk_3 FOREIGN KEY (audio_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS questions (
  id INT NOT NULL AUTO_INCREMENT,
  lesson_id INT NOT NULL,
  question_type ENUM('MULTIPLE_CHOICE','MATCHING','FILL_IN_BLANK','SPEAKING') NOT NULL,
  question_text TEXT NOT NULL,
  media_id INT DEFAULT NULL,
  points INT DEFAULT 10,
  PRIMARY KEY (id),
  KEY lesson_id (lesson_id),
  KEY media_id (media_id),
  CONSTRAINT questions_ibfk_1 FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE,
  CONSTRAINT questions_ibfk_2 FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS answers (
  id INT NOT NULL AUTO_INCREMENT,
  question_id INT NOT NULL,
  answer_text TEXT DEFAULT NULL,
  media_id INT DEFAULT NULL,
  is_correct TINYINT(1) DEFAULT 0,
  PRIMARY KEY (id),
  KEY question_id (question_id),
  KEY media_id (media_id),
  CONSTRAINT answers_ibfk_1 FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE,
  CONSTRAINT answers_ibfk_2 FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS parent_children (
  id INT NOT NULL AUTO_INCREMENT,
  parent_id INT NOT NULL,
  child_id INT NOT NULL,
  relationship VARCHAR(50) DEFAULT 'Phụ huynh',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_parent_child (parent_id, child_id),
  UNIQUE KEY unique_child_link (child_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_rewards (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  total_stars INT DEFAULT 0,
  total_coins INT DEFAULT 0,
  current_streak INT DEFAULT 0,
  last_study_date DATE DEFAULT NULL,
  PRIMARY KEY (id),
  KEY user_id (user_id),
  CONSTRAINT user_rewards_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_badges (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  badge_name VARCHAR(100) NOT NULL,
  earned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  badge_key VARCHAR(50) DEFAULT NULL,
  PRIMARY KEY (id),
  KEY user_id (user_id),
  CONSTRAINT user_badges_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_progress (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  lesson_id INT NOT NULL,
  status ENUM('IN_PROGRESS','COMPLETED') DEFAULT 'IN_PROGRESS',
  score INT DEFAULT 0,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY user_id (user_id, lesson_id),
  KEY lesson_id (lesson_id),
  CONSTRAINT user_progress_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT user_progress_ibfk_2 FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_configs (
  id INT NOT NULL AUTO_INCREMENT,
  topic_id VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  game_type VARCHAR(100) NOT NULL,
  topic_name VARCHAR(255) NOT NULL,
  difficulty INT DEFAULT 1,
  points INT DEFAULT 100,
  is_active TINYINT(1) DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mini_game_configs (
  id INT NOT NULL AUTO_INCREMENT,
  topic_id VARCHAR(50) NOT NULL,
  name VARCHAR(200) NOT NULL,
  game_type VARCHAR(50) NOT NULL,
  topic_name VARCHAR(100) NOT NULL,
  difficulty INT DEFAULT 1,
  points INT DEFAULT 100,
  is_active TINYINT(1) DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_topic (topic_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_otps (
  id BIGINT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  otp_hash CHAR(64) NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME NOT NULL,
  used_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_password_reset_otps_user (user_id),
  KEY idx_password_reset_otps_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id INT NOT NULL,
  onboarding_completed TINYINT(1) NOT NULL DEFAULT 0,
  unlocked_age TINYINT UNSIGNED NOT NULL DEFAULT 3,
  avatar VARCHAR(32) NOT NULL DEFAULT '👧',
  sticker VARCHAR(32) NOT NULL DEFAULT '🦄',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  KEY idx_user_preferences_updated_at (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS speaking_summaries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  lesson_id INT NOT NULL,
  topic_id INT NOT NULL,
  completed_at DATETIME NOT NULL,
  total_words INT NOT NULL DEFAULT 0,
  average_score DECIMAL(5,2) NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  attempts JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_speaking_summaries_user_latest (user_id, completed_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_chest_claims (
  user_id INT NOT NULL,
  age_group TINYINT UNSIGNED NOT NULL,
  reward_stars INT NOT NULL DEFAULT 10,
  reward_coins INT NOT NULL DEFAULT 100,
  claimed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, age_group),
  KEY idx_user_chest_claims_user (user_id),
  KEY idx_user_chest_claims_age (age_group)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_vocabulary_progress (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  vocabulary_id INT NOT NULL,
  status ENUM('LEARNED','REVIEWING') NOT NULL DEFAULT 'LEARNED',
  review_count INT NOT NULL DEFAULT 1,
  first_learned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_reviewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_vocabulary (user_id, vocabulary_id),
  KEY idx_uvp_user_status (user_id, status),
  KEY fk_uvp_vocabulary (vocabulary_id),
  CONSTRAINT fk_uvp_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_uvp_vocabulary FOREIGN KEY (vocabulary_id) REFERENCES vocabularies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS _docker_bootstrap (
  id TINYINT NOT NULL PRIMARY KEY,
  seeded_at TIMESTAMP NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
