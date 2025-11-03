import { Request, Response, NextFunction } from 'express';

export interface ValidationRule {
  field: string;
  required?: boolean;
  type?: 'string' | 'number' | 'email' | 'boolean' | 'array';
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  custom?: (value: any) => boolean;
  message?: string;
}

export function validate(rules: ValidationRule[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const errors: { [key: string]: string } = {};

    for (const rule of rules) {
      const value = req.body[rule.field];

      // Required check
      if (rule.required && (value === undefined || value === null || value === '')) {
        errors[rule.field] = rule.message || `${rule.field} is required`;
        continue;
      }

      // Skip other validations if field is not required and empty
      if (!rule.required && (value === undefined || value === null || value === '')) {
        continue;
      }

      // Type validation
      if (rule.type) {
        switch (rule.type) {
          case 'string':
            if (typeof value !== 'string') {
              errors[rule.field] = rule.message || `${rule.field} must be a string`;
            }
            break;
          case 'number':
            if (typeof value !== 'number') {
              errors[rule.field] = rule.message || `${rule.field} must be a number`;
            }
            break;
          case 'email':
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
              errors[rule.field] = rule.message || 'Invalid email address';
            }
            break;
          case 'boolean':
            if (typeof value !== 'boolean') {
              errors[rule.field] = rule.message || `${rule.field} must be a boolean`;
            }
            break;
          case 'array':
            if (!Array.isArray(value)) {
              errors[rule.field] = rule.message || `${rule.field} must be an array`;
            }
            break;
        }
      }

      // String length validation
      if (rule.minLength && typeof value === 'string' && value.length < rule.minLength) {
        errors[rule.field] =
          rule.message || `${rule.field} must be at least ${rule.minLength} characters`;
      }

      if (rule.maxLength && typeof value === 'string' && value.length > rule.maxLength) {
        errors[rule.field] =
          rule.message || `${rule.field} must be at most ${rule.maxLength} characters`;
      }

      // Number range validation
      if (rule.min !== undefined && typeof value === 'number' && value < rule.min) {
        errors[rule.field] = rule.message || `${rule.field} must be at least ${rule.min}`;
      }

      if (rule.max !== undefined && typeof value === 'number' && value > rule.max) {
        errors[rule.field] = rule.message || `${rule.field} must be at most ${rule.max}`;
      }

      // Pattern validation
      if (rule.pattern && typeof value === 'string' && !rule.pattern.test(value)) {
        errors[rule.field] = rule.message || `${rule.field} format is invalid`;
      }

      // Custom validation
      if (rule.custom && !rule.custom(value)) {
        errors[rule.field] = rule.message || `${rule.field} validation failed`;
      }
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ errors });
    }

    next();
  };
}

// Common validation rules
export const commonValidations = {
  email: {
    field: 'email',
    required: true,
    type: 'email' as const,
    message: 'Valid email is required',
  },
  password: {
    field: 'password',
    required: true,
    type: 'string' as const,
    minLength: 6,
    message: 'Password must be at least 6 characters',
  },
  name: {
    field: 'name',
    required: true,
    type: 'string' as const,
    minLength: 2,
    maxLength: 64,
    message: 'Name must be between 2 and 64 characters',
  },
};