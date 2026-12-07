const MAX_NAME_LENGTH = 150;
const MAX_DURATION_MINUTES = 480;
const MAX_INT = 2147483647;
const PRICE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

export const SERVICE_LIST_SQL = `SELECT sv.id, sv.name, sv.duration_minutes, sv.price, sv.category_id, c.name AS category_name
   FROM service sv
   JOIN category c ON c.id = sv.category_id
   WHERE sv.salon_id = $1
   ORDER BY c.name, sv.name, sv.id`;

async function findManagerSalon(req) {
  const result = await req.db.query(
    `SELECT s.id FROM salon s
     JOIN salon_manager sm ON sm.id = s.manager_id
     WHERE sm.user_id = $1`,
    [req.user.id]
  );
  return result.rows[0] ?? null;
}

function parseInteger(value) {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null;
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function parsePrice(value) {
  let text;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    text = String(value);
  } else if (typeof value === 'string') {
    text = value.trim();
  } else {
    return null;
  }
  return PRICE_PATTERN.test(text) ? text : null;
}

function validateServiceBody(body) {
  const { name, duration_minutes, price, category_id } = body ?? {};

  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (!trimmedName) return { error: 'name is required' };
  if (trimmedName.length > MAX_NAME_LENGTH) {
    return { error: `name must be at most ${MAX_NAME_LENGTH} characters` };
  }

  const duration = parseInteger(duration_minutes);
  if (duration === null || duration < 1 || duration > MAX_DURATION_MINUTES) {
    return { error: `duration_minutes must be an integer between 1 and ${MAX_DURATION_MINUTES}` };
  }

  const parsedPrice = parsePrice(price);
  if (parsedPrice === null) {
    return { error: 'price must be a non-negative number with at most 2 decimal places' };
  }

  const categoryId = parseInteger(category_id);
  if (categoryId === null || categoryId < 1 || categoryId > MAX_INT) {
    return { error: 'category_id must be a positive integer' };
  }

  return { value: { name: trimmedName, duration, price: parsedPrice, categoryId } };
}

export const getMySalonServices = async function (req, res) {
  try {
    const salon = await findManagerSalon(req);
    if (!salon) {
      return res.status(403).json({ message: 'Only a salon manager with a salon can manage services' });
    }

    const result = await req.db.query(SERVICE_LIST_SQL, [salon.id]);
    return res.status(200).json({ services: result.rows });
  } catch (error) {
    console.error('getMySalonServices error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};

export const createService = async function (req, res) {
  try {
    const salon = await findManagerSalon(req);
    if (!salon) {
      return res.status(403).json({ message: 'Only a salon manager with a salon can manage services' });
    }

    const { error, value } = validateServiceBody(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const result = await req.db.query(
      `WITH inserted AS (
         INSERT INTO service (salon_id, category_id, name, duration_minutes, price)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, duration_minutes, price, category_id
       )
       SELECT i.id, i.name, i.duration_minutes, i.price, i.category_id, c.name AS category_name
       FROM inserted i
       JOIN category c ON c.id = i.category_id`,
      [salon.id, value.categoryId, value.name, value.duration, value.price]
    );

    return res.status(201).json({ message: 'Service created successfully', service: result.rows[0] });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(400).json({ message: 'Invalid category_id' });
    }
    console.error('createService error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
