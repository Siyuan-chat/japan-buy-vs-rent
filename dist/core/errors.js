export class EngineValidationError extends RangeError {
    issue;
    constructor(issue) {
        super(issue.message);
        this.issue = issue;
        this.name = 'EngineValidationError';
    }
}
export function invalid(field, message, code = 'INVALID_INPUT') {
    throw new EngineValidationError({ code, field, message });
}
