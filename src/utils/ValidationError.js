class ValidationError extends Error {
  /** @param {Record<string,string>} errors field -> message */
  constructor(errors) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

module.exports = ValidationError;
