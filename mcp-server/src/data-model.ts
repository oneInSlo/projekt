export const DATA_MODEL_URI = 'nailbabe://data-model';

export const DATA_MODEL_MARKDOWN = `# NailBabe data model (salons and services)

Source of truth: SQL migrations in backend/db/migrations (001-008). PostgreSQL 16.
All IDs are UUID (gen_random_uuid()) except category.id and regions.id (SERIAL).

## salon
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| manager_id | UUID | NOT NULL, UNIQUE, FK salon_manager(id) ON DELETE CASCADE - one salon per manager |
| name | VARCHAR(150) | NOT NULL |
| description | TEXT | |
| category_id | INT | FK category(id) |
| region_id | INT | FK regions(id) (the old text column "region" was dropped in 007) |
| address | VARCHAR(255) | |
| city | VARCHAR(100) | |
| postal_code | VARCHAR(20) | |
| longitude | DECIMAL(9,6) | |
| latitude | DECIMAL(9,6) | |
| phone | VARCHAR(30) | |
| email | VARCHAR(255) | |
| instagram | VARCHAR(255) | |
| image_url | TEXT | |
| is_active | BOOLEAN | NOT NULL, DEFAULT true - only active salons are searchable and visible |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |
| updated_at | TIMESTAMPTZ | |

Indexes: partial indexes on (name, id), category_id, region_id and a trigram index on name, all WHERE is_active = true.

## nail_artist
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | NOT NULL, UNIQUE, FK "user"(id) ON DELETE CASCADE |
| salon_id | UUID | NOT NULL, FK salon(id) ON DELETE CASCADE |
| display_name | VARCHAR(150) | |
| bio | TEXT | |
| experience_years | INT | NULL or >= 0 |
| specialty | VARCHAR(100) | |
| is_active | BOOLEAN | NOT NULL, DEFAULT false - becomes true when the invitation is accepted; only active artists are shown |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |

## service
| Column | Type | Constraints |
|---|---|---|
| id | UUID | PK |
| salon_id | UUID | NOT NULL, FK salon(id) ON DELETE CASCADE |
| category_id | INT | NOT NULL, FK category(id) |
| name | VARCHAR(150) | NOT NULL, CHECK btrim(name) <> '' - duplicates within a salon are allowed |
| duration_minutes | INT | NOT NULL, CHECK 1-480 |
| price | NUMERIC(10,2) | NOT NULL, CHECK >= 0, EUR; returned by the API as a string (e.g. "35.50") |
| created_at | TIMESTAMPTZ | NOT NULL, DEFAULT NOW() |

Index: service_salon_id_idx (salon_id). Services use the shared category table (ADR 0009).

## category
| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| name | VARCHAR(100) | NOT NULL, UNIQUE |

Seed values: 1 Klasična manikura in pedikura, 2 Gel in akrilni nohti, 3 Trajni lak (Gelish), 4 Nail Art in poslikave, 5 Medicinska pedikura.

## regions
| Column | Type | Constraints |
|---|---|---|
| id | SERIAL | PK |
| name | VARCHAR(100) | NOT NULL, UNIQUE |

Seed values: 1 Osrednjeslovenska, 2 Podravska, 3 Pomurska, 4 Koroška, 5 Savinjska, 6 Zasavska, 7 Posavska, 8 Jugovzhodna Slovenija, 9 Primorsko-notranjska, 10 Goriška, 11 Obalno-kraška, 12 Gorenjska.

IDs above are the order of the seed inserts; on a database where rows were added or removed they may differ.

## Relationships
- salon_manager 1 - 0..1 salon (salon.manager_id UNIQUE); salon_manager.user_id -> "user".id
- salon 1 - * nail_artist, salon 1 - * service
- category 1 - * salon, category 1 - * service
- regions 1 - * salon

## Tools and tables
- search_salons: active salons joined with category and regions (category_name, region_name).
- get_salon: one active salon with artists (active nail_artist rows) and services.
- list_my_services, create_service: service rows of the salon whose manager is the agent account.
`;
