import { z } from 'zod';

export const MAX_NAME_LENGTH = 150;
export const MAX_DURATION_MINUTES = 480;
export const MAX_SEARCH_LIMIT = 50;
const PRICE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;

const filterText = (max: number) => z.string().trim().min(1).max(max);

export const searchSalonsShape = {
  name: filterText(MAX_NAME_LENGTH)
    .optional()
    .describe('Part of the salon name, case-insensitive (e.g. "Nail").'),
  category: filterText(100)
    .optional()
    .describe('Category ID (e.g. "2") or category name (e.g. "Gel in akrilni nohti"). See nailbabe://data-model.'),
  region: filterText(100)
    .optional()
    .describe('Region ID (e.g. "1") or part of the region name (e.g. "Podravska"). See nailbabe://data-model.'),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MAX_SEARCH_LIMIT)
    .optional()
    .describe(`Maximum number of salons to return, 1-${MAX_SEARCH_LIMIT}. Default 20.`),
  offset: z.number().int().min(0).optional().describe('Number of salons to skip for paging. Default 0.'),
};

export const getSalonShape = {
  salon_id: z.uuid().describe('Salon ID (UUID), e.g. from search_salons.'),
};

export const createServiceShape = {
  name: z
    .string()
    .trim()
    .min(1, 'name is required')
    .max(MAX_NAME_LENGTH, `name must be at most ${MAX_NAME_LENGTH} characters`)
    .describe(`Service name, 1-${MAX_NAME_LENGTH} characters (e.g. "Gel nohti - nov set").`),
  duration_minutes: z
    .number()
    .int('duration_minutes must be an integer')
    .min(1)
    .max(MAX_DURATION_MINUTES)
    .describe(`Duration in whole minutes, 1-${MAX_DURATION_MINUTES} (e.g. 60).`),
  price: z
    .number()
    .min(0, 'price must be non-negative')
    .refine((value) => PRICE_PATTERN.test(String(value)), {
      message: 'price must be a non-negative number with at most 2 decimal places',
    })
    .describe('Price in EUR as a JSON number with a decimal point and at most 2 decimals (e.g. 35.5, not "35,50").'),
  category_id: z
    .number()
    .int()
    .positive()
    .describe('Category ID from the category table (see nailbabe://data-model).'),
};

export const searchSalonsInput = z.object(searchSalonsShape);
export const getSalonInput = z.object(getSalonShape);
export const createServiceInput = z.object(createServiceShape);

export type SearchSalonsInput = z.infer<typeof searchSalonsInput>;
export type GetSalonInput = z.infer<typeof getSalonInput>;
export type CreateServiceInput = z.infer<typeof createServiceInput>;
