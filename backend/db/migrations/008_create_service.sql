CREATE TABLE service (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    salon_id UUID NOT NULL REFERENCES salon(id) ON DELETE CASCADE,
    category_id INT NOT NULL REFERENCES category(id),
    name VARCHAR(150) NOT NULL CHECK (btrim(name) <> ''),
    duration_minutes INT NOT NULL CHECK (duration_minutes BETWEEN 1 AND 480),
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX service_salon_id_idx ON service (salon_id);
