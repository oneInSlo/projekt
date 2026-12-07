import { describe, it, expect, vi, afterEach } from 'vitest';
import { searchSalons, getCategories, getSalonProfile } from '../src/controllers/salon.controller.js';
import { mockRes, mockDb } from './helpers.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('searchSalons', () => {
  it('combines region, category and name filters', async () => {
    const db = mockDb({ rows: [] });
    const res = mockRes();

    await searchSalons({ query: { region: '3', category: '2', name: 'nail' }, db }, res);

    const [sql, params] = db.query.mock.calls[0];
    expect(sql).toContain('s.category_id = $1::int');
    expect(sql).toContain('s.name ILIKE $2');
    expect(sql).toContain('s.region_id = $3::int');
    expect(params.slice(0, 3)).toEqual(['2', '%nail%', 3]);
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('caps the page size at 50', async () => {
    const db = mockDb({ rows: [] });

    await searchSalons({ query: { limit: '500' }, db }, mockRes());

    const [, params] = db.query.mock.calls[0];
    expect(params).toEqual([51, 0]);
  });

  it('reports hasMore when there are more results than the limit', async () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const res = mockRes();

    await searchSalons({ query: { limit: '2' }, db: mockDb({ rows }) }, res);

    expect(res.json).toHaveBeenCalledWith({
      salons: [{ id: 'a' }, { id: 'b' }],
      limit: 2,
      offset: 0,
      hasMore: true,
    });
  });
});

describe('getCategories', () => {
  it('returns categories from the database', async () => {
    const categories = [{ id: 1, name: 'Gel in akrilni nohti' }];
    const res = mockRes();

    await getCategories({ db: mockDb({ rows: categories }) }, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ categories });
  });

  it('returns 500 when the database query fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockRes();

    await getCategories({ db: mockDb(new Error('connection lost')) }, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });
});

describe('getSalonProfile', () => {
  const salonId = '11111111-2222-3333-4444-555555555555';
  const salonRow = {
    id: salonId,
    name: 'Studio Luna',
    description: 'Opis',
    category_id: 2,
    category_name: 'Gel in akrilni nohti',
    region_id: 1,
    region_name: 'Osrednjeslovenska',
    address: 'Glavna 1',
    city: 'Ljubljana',
    postal_code: '1000',
    phone: '041000000',
    email: 'salon@example.com',
    instagram: '@studioluna',
    image_url: '/uploads/salons/luna.png',
  };
  const artistRow = {
    id: 'a1',
    display_name: 'Maja',
    specialty: 'Nail art',
    bio: 'Predstavitev',
    experience_years: 3,
  };
  const serviceRow = {
    id: 's1',
    name: 'Gel lak',
    duration_minutes: 60,
    price: '35.00',
    category_id: 2,
    category_name: 'Gel in akrilni nohti',
  };
  const request = (db, id = salonId) => ({ params: { id }, user: { id: 'u1', role: 'customer' }, db });

  it('returns the active salon with its active artists and services', async () => {
    const db = mockDb({ rows: [salonRow] }, { rows: [artistRow] }, { rows: [serviceRow] });
    const res = mockRes();

    await getSalonProfile(request(db), res);

    const [salonSql, salonParams] = db.query.mock.calls[0];
    const [artistSql, artistParams] = db.query.mock.calls[1];
    expect(salonParams).toEqual([salonId]);
    expect(salonSql).toContain('s.is_active = true');
    expect(salonSql).toContain('LEFT JOIN category');
    expect(artistParams).toEqual([salonId]);
    expect(artistSql).toContain('salon_id = $1');
    expect(artistSql).toContain('is_active = true');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      salon: { ...salonRow, artists: [artistRow], services: [serviceRow] },
    });
  });

  it('selects only the services of the requested salon', async () => {
    const db = mockDb({ rows: [salonRow] }, { rows: [] }, { rows: [serviceRow] });

    await getSalonProfile(request(db), mockRes());

    const [serviceSql, serviceParams] = db.query.mock.calls[2];
    expect(serviceSql).toContain('FROM service');
    expect(serviceSql).toContain('sv.salon_id = $1');
    expect(serviceParams).toEqual([salonId]);
  });

  it('returns an empty services list when the salon has no services', async () => {
    const res = mockRes();

    await getSalonProfile(request(mockDb({ rows: [salonRow] }, { rows: [artistRow] }, { rows: [] })), res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0].salon.services).toEqual([]);
  });

  it('returns an empty artists list when the salon has no active artists', async () => {
    const res = mockRes();

    await getSalonProfile(request(mockDb({ rows: [salonRow] }, { rows: [] }, { rows: [] })), res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json.mock.calls[0][0].salon.artists).toEqual([]);
  });

  it('does not select private user or manager columns', async () => {
    const db = mockDb({ rows: [salonRow] }, { rows: [artistRow] }, { rows: [] });

    await getSalonProfile(request(db), mockRes());

    const [salonSql] = db.query.mock.calls[0];
    const [artistSql] = db.query.mock.calls[1];
    expect(salonSql).not.toContain('manager_id');
    expect(artistSql).not.toContain('"user"');
    for (const column of ['email', 'password_hash', 'refresh_token_hash', 'activation_token']) {
      expect(artistSql).not.toContain(column);
    }
  });

  it('returns 400 for an invalid salon id without querying the database', async () => {
    const db = mockDb();
    const res = mockRes();

    await getSalonProfile(request(db, 'not-a-uuid'), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid salon ID' });
    expect(db.query).not.toHaveBeenCalled();
  });

  it('returns 404 when the salon does not exist or is inactive', async () => {
    const db = mockDb({ rows: [] });
    const res = mockRes();

    await getSalonProfile(request(db), res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: 'Salon not found' });
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  it('returns 500 when the database query fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockRes();

    await getSalonProfile(request(mockDb(new Error('connection lost'))), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Internal server error' });
    expect(consoleError).toHaveBeenCalledWith('getSalonProfile error:', expect.any(Error));
  });
});
