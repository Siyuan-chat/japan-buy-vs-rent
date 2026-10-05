export type EngineErrorCode = 'INVALID_INPUT' | 'INVALID_OPTIONS' | 'NUMERIC_FAILURE';
export interface EngineIssue {
  code: EngineErrorCode;
  field: string;
  message: string;
}

export class EngineValidationError extends RangeError {
  constructor(public readonly issue: EngineIssue) {
    super(issue.message);
    this.name = 'EngineValidationError';
  }
}

export function invalid(field: string, message: string, code: EngineErrorCode = 'INVALID_INPUT'): never {
  throw new EngineValidationError({ code, field, message });
}
