-- Run with: psql -U postgres -d eduflow -f schema.sql

CREATE TABLE IF NOT EXISTS students (
    id            SERIAL PRIMARY KEY,
    external_id   TEXT UNIQUE,        -- Clerk/Supabase user id
    name          TEXT,
    email         TEXT UNIQUE,
    created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS queries (
    id            SERIAL PRIMARY KEY,
    student_id    TEXT,               -- references students.external_id
    query_text    TEXT NOT NULL,
    response_json JSONB,
    created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notes (
    id            SERIAL PRIMARY KEY,
    query_id      INTEGER REFERENCES queries(id) ON DELETE CASCADE,
    summary       TEXT,
    source_file   TEXT,
    created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS quizzes (
    id            SERIAL PRIMARY KEY,
    query_id      INTEGER REFERENCES queries(id) ON DELETE CASCADE,
    questions     JSONB,
    created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS study_plans (
    id            SERIAL PRIMARY KEY,
    query_id      INTEGER REFERENCES queries(id) ON DELETE CASCADE,
    goal          TEXT,
    plan_json     JSONB,
    created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_queries_student ON queries(student_id);
