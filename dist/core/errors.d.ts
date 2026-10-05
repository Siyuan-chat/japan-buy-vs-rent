export type EngineErrorCode = 'INVALID_INPUT' | 'INVALID_OPTIONS' | 'NUMERIC_FAILURE';
export interface EngineIssue {
    code: EngineErrorCode;
    field: string;
    message: string;
}
export declare class EngineValidationError extends RangeError {
    readonly issue: EngineIssue;
    constructor(issue: EngineIssue);
}
export declare function invalid(field: string, message: string, code?: EngineErrorCode): never;
