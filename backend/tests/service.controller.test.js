import { describe, it, expect, vi, afterEach } from 'vitest';
import { createService, getMySalonServices } from '../src/controllers/service.controller.js';
import { mockRes, mockDb } from './helpers.js';

const userId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const salonId = '11111111-2222-3333-4444-555555555555';
const otherSalonId = '99999999-8888-7777-6666-555555555555';
const salonRows = { rows: [{ id: salonId }] };
const serviceRow = {
  id: 'ffffffff-0000-1111-2222-333333333333',
  name: 'Gel lak',
  duration_minutes: 60,
  price: '35.00',
  category_id: 2,
  category_name: 'Gel in akrilni nohti',
};
const validBody = { name: 'Gel lak', duration_minutes: 60, price: 35, category_id: 2 };

const request = (db, body = validBody) => ({ user: { id: userId, role: 'salon_manager' }, body, db });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createService', () => {
  it('creates the service for the salon of the signed-in manager', async () => {
    const db = mockDb(salonRows, { rows: [serviceRow] });
    const res = mockRes();

    await createService(request(db, { ...validBody, name: '  Gel lak  ' }), res);

    const [managerSql, managerParams] = db.query.mock.calls[0];
    const [insertSql, insertParams] = db.query.mock.calls[1];
    expect(managerSql).toContain('sm.user_id = $1');
    expect(managerParams).toEqual([userId]);
    expect(insertSql).toContain('INSERT INTO service');
    expect(insertParams).toEqual([salonId, 2, 'Gel lak', 60, '35']);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ message: 'Service created successfully', service: serviceRow });
  });

  it('ignores salon_id from the request body', async () => {
    const db = mockDb(salonRows, { rows: [serviceRow] });

    await createService(request(db, { ...validBody, salon_id: otherSalonId }), mockRes());

    expect(db.query.mock.calls[1][1][0]).toBe(salonId);
    expect(db.query.mock.calls[1][1]).not.toContain(otherSalonId);
  });

  it('returns 403 when the user is not a manager with a salon', async () => {
    const db = mockDb({ rows: [] });
    const res = mockRes();

    await createService(request(db), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ message: 'Only a salon manager with a salon can manage services' });
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['whitespace only', '   '],
    ['not a string', 42],
    ['longer than 150 characters', 'a'.repeat(151)],
  ])('returns 400 when name is %s', async (_label, name) => {
    const db = mockDb(salonRows);
    const res = mockRes();

    await createService(request(db, { ...validBody, name }), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0].message).toMatch(/^name /);
  });

  it('accepts a name with exactly 150 characters', async () => {
    const db = mockDb(salonRows, { rows: [serviceRow] });
    const res = mockRes();

    await createService(request(db, { ...validBody, name: 'a'.repeat(150) }), res);

    expect(res.status).toHaveBeenCalledWith(201);
  });

  it.each([
    ['missing', undefined],
    ['zero', 0],
    ['negative', -5],
    ['not an integer', 30.5],
    ['above 480', 481],
    ['not numeric', 'abc'],
  ])('returns 400 when duration_minutes is %s', async (_label, duration_minutes) => {
    const db = mockDb(salonRows);
    const res = mockRes();

    await createService(request(db, { ...validBody, duration_minutes }), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'duration_minutes must be an integer between 1 and 480' });
  });

  it.each([1, 480, '90'])('accepts duration_minutes %s', async (duration_minutes) => {
    const db = mockDb(salonRows, { rows: [serviceRow] });
    const res = mockRes();

    await createService(request(db, { ...validBody, duration_minutes }), res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(db.query.mock.calls[1][1][3]).toBe(Number(duration_minutes));
  });

  it.each([
    ['missing', undefined],
    ['negative', -1],
    ['not numeric', 'abc'],
    ['an empty string', ''],
    ['with more than 2 decimals', 10.555],
    ['too large', 1e9],
    ['not a number', Number.NaN],
  ])('returns 400 when price is %s', async (_label, price) => {
    const db = mockDb(salonRows);
    const res = mockRes();

    await createService(request(db, { ...validBody, price }), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: 'price must be a non-negative number with at most 2 decimal places',
    });
  });

  it.each([
    [0, '0'],
    ['35.50', '35.50'],
    [12.5, '12.5'],
  ])('accepts price %s', async (price, expected) => {
    const db = mockDb(salonRows, { rows: [serviceRow] });
    const res = mockRes();

    await createService(request(db, { ...validBody, price }), res);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(db.query.mock.calls[1][1][4]).toBe(expected);
  });

  it.each([
    ['missing', undefined],
    ['zero', 0],
    ['not numeric', 'x'],
    ['not an integer', 1.5],
  ])('returns 400 when category_id is %s', async (_label, category_id) => {
    const db = mockDb(salonRows);
    const res = mockRes();

    await createService(request(db, { ...validBody, category_id }), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'category_id must be a positive integer' });
  });

  it('returns 400 when the category does not exist', async () => {
    const db = mockDb(salonRows, Object.assign(new Error('fk violation'), { code: '23503' }));
    const res = mockRes();

    await createService(request(db, { ...validBody, category_id: 999 }), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ message: 'Invalid category_id' });
  });

  it('allows a second service with the same name', async () => {
    const db = mockDb(salonRows, { rows: [serviceRow] }, salonRows, { rows: [{ ...serviceRow, id: 'other' }] });
    const first = mockRes();
    const second = mockRes();

    await createService(request(db), first);
    await createService(request(db), second);

    expect(first.status).toHaveBeenCalledWith(201);
    expect(second.status).toHaveBeenCalledWith(201);
    expect(db.query).toHaveBeenCalledTimes(4);
  });

  it('returns 500 when the database query fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockRes();

    await createService(request(mockDb(salonRows, new Error('db down'))), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: 'Internal server error' });
    expect(consoleError).toHaveBeenCalledWith('createService error:', expect.any(Error));
  });
});

describe('getMySalonServices', () => {
  it('returns the services of the signed-in manager salon', async () => {
    const db = mockDb(salonRows, { rows: [serviceRow] });
    const res = mockRes();

    await getMySalonServices(request(db, undefined), res);

    const [listSql, listParams] = db.query.mock.calls[1];
    expect(db.query.mock.calls[0][1]).toEqual([userId]);
    expect(listSql).toContain('sv.salon_id = $1');
    expect(listParams).toEqual([salonId]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ services: [serviceRow] });
  });

  it('returns 403 when the user is not a manager with a salon', async () => {
    const db = mockDb({ rows: [] });
    const res = mockRes();

    await getMySalonServices(request(db, undefined), res);

    expect(db.query).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('returns 500 when the database query fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = mockRes();

    await getMySalonServices(request(mockDb(new Error('db down')), undefined), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(consoleError).toHaveBeenCalledWith('getMySalonServices error:', expect.any(Error));
  });
});
