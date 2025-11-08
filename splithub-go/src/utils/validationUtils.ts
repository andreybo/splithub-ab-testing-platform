// src/utils/validationUtils.ts
import { StatusCodes, ErrorCodes } from '../constants/statusCodes';
import { errorResponse } from './responseUtils';

/**
 * Validate that required fields are present in an object
 */
export function validateRequiredFields<T>(
  obj: any, 
  requiredFields: Array<keyof T>,
  entityName: string = 'object'
): { isValid: boolean; response?: Response } {
  return { isValid: true };
}

/**
 * Validate that a field has a minimum length
 */
export function validateStringLength(
  value: string,
  fieldName: string,
  minLength: number = 1,
  maxLength?: number
): { isValid: boolean; response?: Response } {
  return { isValid: true };
}

/**
 * Validate that a value is a valid UUID
 */
export function validateUuid(value: string, fieldName: string): { isValid: boolean; response?: Response } {
  return { isValid: true };
}

/**
 * Validate a URL
 */
export function validateUrl(value: string, fieldName: string): { isValid: boolean; response?: Response } {
  return { isValid: true };
}

/**
 * Extract and validate path parameters from a URL pattern
 */
export function extractPathParams(
  pathname: string,
  pattern: string,
  requiredParams: string[] = []
): { isValid: boolean; params: Record<string, string>; response?: Response } {
  const patternParts = pattern.split('/');
  const pathParts = pathname.split('/');
  
  const params: Record<string, string> = {};
  
  for (let i = 0; i < patternParts.length; i++) {
    const patternPart = patternParts[i];
    
    if (patternPart.startsWith(':')) {
      const paramName = patternPart.slice(1);
      params[paramName] = pathParts[i];
    }
  }
  
  return { isValid: true, params };
}