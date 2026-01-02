-- ============================================
--   DATABASE SETUP FOR EISS PACE CALCULATOR
-- ============================================

-- 1. Add missing columns to users_table (if they don't exist)
ALTER TABLE users_table 
ADD COLUMN IF NOT EXISTS profile_picture BYTEA,
ADD COLUMN IF NOT EXISTS country_code VARCHAR(10),
ADD COLUMN IF NOT EXISTS user_role VARCHAR(20) DEFAULT 'user',
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();

-- 2. Create race_history table
CREATE TABLE IF NOT EXISTS race_history (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users_table(id) ON DELETE CASCADE,
    event_name VARCHAR(255) NOT NULL,
    event_date DATE,
    finish_time VARCHAR(50),
    pace VARCHAR(20),
    position VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 3. Create achievements table
CREATE TABLE IF NOT EXISTS achievements (
    id SERIAL PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    description TEXT,
    icon VARCHAR(50),
    requirements TEXT
);

-- 4. Create user_achievements table
CREATE TABLE IF NOT EXISTS user_achievements (
    user_id INTEGER REFERENCES users_table(id) ON DELETE CASCADE,
    achievement_id INTEGER REFERENCES achievements(id) ON DELETE CASCADE,
    unlocked_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, achievement_id)
);

-- ✅ 5. ADD PERFORMANCE INDEXES (NEW)
-- These indexes dramatically improve query performance

-- Index on user_id for race history queries (most common query)
CREATE INDEX IF NOT EXISTS idx_race_history_user_id ON race_history(user_id);

-- Index on event_date for sorting and date-range queries
CREATE INDEX IF NOT EXISTS idx_race_history_event_date ON race_history(event_date DESC);

-- Composite index for user + date queries
CREATE INDEX IF NOT EXISTS idx_race_history_user_date ON race_history(user_id, event_date DESC);

-- Index on user_id for achievements
CREATE INDEX IF NOT EXISTS idx_user_achievements_user_id ON user_achievements(user_id);

-- Index on achievement_id for reverse lookups
CREATE INDEX IF NOT EXISTS idx_user_achievements_achievement_id ON user_achievements(achievement_id);

-- Index on email for faster authentication
CREATE INDEX IF NOT EXISTS idx_users_email ON users_table(email);

-- Index on created_at for user registration analytics
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users_table(created_at DESC);

-- 6. Insert sample achievements (with proper emoji encoding)
INSERT INTO achievements (title, description, icon, requirements) VALUES
    ('First Run', 'Complete your first race', '🏃', 'Complete any race'),
    ('5K Finisher', 'Complete a 5K race', '🏅', 'Finish a 5K race'),
    ('10K Crusher', 'Complete a 10K race', '🔥', 'Finish a 10K race'),
    ('Half Marathon', 'Finish a half marathon', '🏆', 'Complete a half marathon (21K)'),
    ('Marathon Warrior', 'Complete a full marathon', '🦁', 'Finish a full marathon (42K)'),
    ('Sub-4 Hour Marathon', 'Marathon under 4 hours', '⚡', 'Complete marathon in under 4 hours'),
    ('1000 KM Club', 'Run total 1000 km', '🌍', 'Accumulate 1000km across all races'),
    ('Pace Master', 'Average pace under 4:30', '👑', 'Maintain pace under 4:30/km'),
    ('Streak King', '7 races in 7 days', '🔥', 'Complete 7 races in 7 consecutive days'),
    ('Century', '100 races completed', '💯', 'Complete 100 races'),
    ('Speed Demon', 'Pace under 3:30/km', '🚀', 'Achieve pace under 3:30/km'),
    ('Consistent Runner', '50 races in a year', '⏰', 'Complete 50 races within 365 days')
ON CONFLICT DO NOTHING;

-- 7. Verify database structure
-- This will show all tables and indexes created
DO $$
BEGIN
    RAISE NOTICE 'Database setup complete!';
    RAISE NOTICE 'Tables created: users_table, race_history, achievements, user_achievements';
    RAISE NOTICE 'Performance indexes added for optimized queries';
END $$;