import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../utils/errorHandler';
import { createErrorResponse } from '../utils/errorHandler';

/**
 * Validation middleware for common input validation patterns
 */

/**
 * Validate UUID parameter
 */
export function validateUUID(paramName: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const value = req.params[paramName];
    
    if (!value) {
      res.status(400).json(createErrorResponse(
        `Missing ${paramName} parameter`,
        400,
        'MISSING_PARAMETER'
      ));
      return;
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(value)) {
      res.status(400).json(createErrorResponse(
        `Invalid ${paramName} format`,
        400,
        'INVALID_UUID'
      ));
      return;
    }

    next();
  };
}

/**
 * Validate grid coordinates
 */
export function validateGridCoordinates(req: Request, res: Response, next: NextFunction): void {
  const { x, y } = req.body;

  if (x === undefined || y === undefined) {
    res.status(400).json(createErrorResponse(
      'Missing required fields: x, y',
      400,
      'MISSING_FIELDS'
    ));
    return;
  }

  if (typeof x !== 'number' || typeof y !== 'number') {
    res.status(400).json(createErrorResponse(
      'x and y must be numbers',
      400,
      'INVALID_TYPES'
    ));
    return;
  }

  if (!Number.isInteger(x) || !Number.isInteger(y)) {
    res.status(400).json(createErrorResponse(
      'x and y must be integers',
      400,
      'INVALID_TYPES'
    ));
    return;
  }

  if (x < 0 || x >= 10 || y < 0 || y >= 10) {
    res.status(400).json(createErrorResponse(
      'Grid coordinates must be between 0 and 9',
      400,
      'INVALID_COORDINATES'
    ));
    return;
  }

  next();
}

/**
 * Validate character input
 */
export function validateCharacter(req: Request, res: Response, next: NextFunction): void {
  const { character } = req.body;

  if (character === undefined) {
    res.status(400).json(createErrorResponse(
      'Missing required field: character',
      400,
      'MISSING_FIELDS'
    ));
    return;
  }

  if (typeof character !== 'string') {
    res.status(400).json(createErrorResponse(
      'Character must be a string',
      400,
      'INVALID_TYPE'
    ));
    return;
  }

  if (character.trim().length === 0) {
    res.status(400).json(createErrorResponse(
      'Character cannot be empty',
      400,
      'INVALID_CHARACTER'
    ));
    return;
  }

  if (character.length > 10) {
    res.status(400).json(createErrorResponse(
      'Character too long (max 10 characters)',
      400,
      'INVALID_CHARACTER'
    ));
    return;
  }

  // Trim the character
  req.body.character = character.trim();
  next();
}

/**
 * Validate pagination parameters
 */
export function validatePagination(req: Request, res: Response, next: NextFunction): void {
  const { limit, offset } = req.query;

  if (limit !== undefined) {
    const limitNum = parseInt(limit as string);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 1000) {
      res.status(400).json(createErrorResponse(
        'Limit must be a number between 1 and 1000',
        400,
        'INVALID_LIMIT'
      ));
    }
    req.query.limit = limitNum.toString();
  }

  if (offset !== undefined) {
    const offsetNum = parseInt(offset as string);
    if (isNaN(offsetNum) || offsetNum < 0) {
      res.status(400).json(createErrorResponse(
        'Offset must be a non-negative number',
        400,
        'INVALID_OFFSET'
      ));
    }
    req.query.offset = offsetNum.toString();
  }

  next();
}

/**
 * Validate boolean field
 */
export function validateBoolean(fieldName: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const value = req.body[fieldName];

    if (value === undefined) {
      res.status(400).json(createErrorResponse(
        `Missing required field: ${fieldName}`,
        400,
        'MISSING_FIELDS'
      ));
    }

    if (typeof value !== 'boolean') {
      res.status(400).json(createErrorResponse(
        `${fieldName} must be a boolean`,
        400,
        'INVALID_TYPE'
      ));
    }

    next();
  };
}

/**
 * Validate positive integer
 */
export function validatePositiveInteger(fieldName: string, maxValue?: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const value = req.body[fieldName];

    if (value === undefined) {
      res.status(400).json(createErrorResponse(
        `Missing required field: ${fieldName}`,
        400,
        'MISSING_FIELDS'
      ));
    }

    if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
      res.status(400).json(createErrorResponse(
        `${fieldName} must be a positive integer`,
        400,
        'INVALID_TYPE'
      ));
    }

    if (maxValue !== undefined && value > maxValue) {
      res.status(400).json(createErrorResponse(
        `${fieldName} must be less than or equal to ${maxValue}`,
        400,
        'INVALID_RANGE'
      ));
    }

    next();
  };
}

/**
 * Validate URL field
 */
export function validateUrl(fieldName: string, required: boolean = false) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const value = req.body[fieldName];

    if (value === undefined) {
      if (required) {
        res.status(400).json(createErrorResponse(
          `Missing required field: ${fieldName}`,
          400,
          'MISSING_FIELDS'
        ));
      }
      return next();
    }

    if (typeof value !== 'string') {
      res.status(400).json(createErrorResponse(
        `${fieldName} must be a string`,
        400,
        'INVALID_TYPE'
      ));
    }

    try {
      new URL(value);
    } catch {
      res.status(400).json(createErrorResponse(
        `${fieldName} must be a valid URL`,
        400,
        'INVALID_URL'
      ));
    }

    next();
  };
}

/**
 * Validate username
 */
export function validateUsername(req: Request, res: Response, next: NextFunction): void {
  const { username } = req.body;

  if (username === undefined) {
    return next();
  }

  if (typeof username !== 'string') {
    res.status(400).json(createErrorResponse(
      'Username must be a string',
      400,
      'INVALID_TYPE'
    ));
    return;
  }

  const trimmed = username.trim();
  if (trimmed.length === 0) {
    res.status(400).json(createErrorResponse(
      'Username cannot be empty',
      400,
      'INVALID_USERNAME'
    ));
    return;
  }

  if (trimmed.length < 2 || trimmed.length > 50) {
    res.status(400).json(createErrorResponse(
      'Username must be between 2 and 50 characters',
      400,
      'INVALID_USERNAME'
    ));
    return;
  }

  // Check for valid characters (alphanumeric, underscore, hyphen)
  const usernameRegex = /^[a-zA-Z0-9_-]+$/;
  if (!usernameRegex.test(trimmed)) {
    res.status(400).json(createErrorResponse(
      'Username can only contain letters, numbers, underscores, and hyphens',
      400,
      'INVALID_USERNAME'
    ));
    return;
  }

  req.body.username = trimmed;
  next();
}
