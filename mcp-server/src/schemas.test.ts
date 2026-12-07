import { describe, it, expect } from 'vitest';
import { createServiceInput, getSalonInput, searchSalonsInput } from './schemas.js';

const validService = { name: 'Gel nohti', duration_minutes: 60, price: 35.5, category_id: 2 };

describe('searchSalonsInput', () => {
  it('accepts an empty search', () => {
    expect(searchSalonsInput.safeParse({}).success).toBe(true);
  });

  it('accepts all filters and trims text', () => {
    const result = searchSalonsInput.parse({ name: ' Nail ', category: '2', region: 'Podravska', limit: 10, offset: 20 });

    expect(result).toEqual({ name: 'Nail', category: '2', region: 'Podravska', limit: 10, offset: 20 });
  });

  it.each([1, 50])('accepts limit %s', (limit) => {
    expect(searchSalonsInput.safeParse({ limit }).success).toBe(true);
  });

  it.each([0, 51, 2.5])('rejects limit %s', (limit) => {
    expect(searchSalonsInput.safeParse({ limit }).success).toBe(false);
  });

  it('rejects a negative offset', () => {
    expect(searchSalonsInput.safeParse({ offset: -1 }).success).toBe(false);
  });

  it('rejects a name with only spaces', () => {
    expect(searchSalonsInput.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('rejects a numeric string as limit', () => {
    expect(searchSalonsInput.safeParse({ limit: '10' }).success).toBe(false);
  });
});

describe('getSalonInput', () => {
  it('accepts a UUID', () => {
    expect(getSalonInput.safeParse({ salon_id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301' }).success).toBe(true);
  });

  it.each(['abc', '123', ''])('rejects salon_id %j', (salonId) => {
    expect(getSalonInput.safeParse({ salon_id: salonId }).success).toBe(false);
  });

  it('rejects a missing salon_id', () => {
    expect(getSalonInput.safeParse({}).success).toBe(false);
  });
});

describe('createServiceInput', () => {
  it('accepts a valid service and trims the name', () => {
    const result = createServiceInput.parse({ ...validService, name: '  Gel nohti  ' });

    expect(result).toEqual(validService);
  });

  it.each([
    ['empty name', { name: '' }],
    ['name with only spaces', { name: '   ' }],
    ['name longer than 150 characters', { name: 'a'.repeat(151) }],
    ['missing name', { name: undefined }],
  ])('rejects %s', (_label, override) => {
    expect(createServiceInput.safeParse({ ...validService, ...override }).success).toBe(false);
  });

  it('accepts a name with 150 characters', () => {
    expect(createServiceInput.safeParse({ ...validService, name: 'a'.repeat(150) }).success).toBe(true);
  });

  it.each([1, 480])('accepts duration %s', (duration) => {
    expect(createServiceInput.safeParse({ ...validService, duration_minutes: duration }).success).toBe(true);
  });

  it.each([0, -5, 30.5, 481, '60'])('rejects duration %j', (duration) => {
    expect(createServiceInput.safeParse({ ...validService, duration_minutes: duration }).success).toBe(false);
  });

  it.each([0, 35, 35.5, 35.55, 99999999.99])('accepts price %s', (price) => {
    expect(createServiceInput.safeParse({ ...validService, price }).success).toBe(true);
  });

  it.each([-1, 10.555, 1e21, Number.NaN, Number.POSITIVE_INFINITY, '35,50', '35.50', undefined])(
    'rejects price %j',
    (price) => {
      expect(createServiceInput.safeParse({ ...validService, price }).success).toBe(false);
    }
  );

  it('explains the decimal rule for a price with too many decimals', () => {
    const result = createServiceInput.safeParse({ ...validService, price: 10.555 });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe(
      'price must be a non-negative number with at most 2 decimal places'
    );
  });

  it.each([0, -1, 1.5, '2', undefined])('rejects category_id %j', (categoryId) => {
    expect(createServiceInput.safeParse({ ...validService, category_id: categoryId }).success).toBe(false);
  });
});
