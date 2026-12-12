/**
 * REPOSITORY PATTERN — the contract.
 *
 * Every repository (MongoDB or in-memory) implements these methods.
 * Services depend ONLY on this contract, never on Mongoose or on how the
 * data is stored. That is what lets us swap storage without touching
 * business logic, controllers or views.
 *
 * All methods return plain JavaScript objects with a string `id` field.
 */
class BaseRepository {
  /** @param {object} criteria filter object, e.g. { status: 'todo' } */
  async findAll(criteria = {}) { throw new Error(`${this.constructor.name}.findAll() not implemented`); }

  /** @param {string} id */
  async findById(id) { throw new Error(`${this.constructor.name}.findById() not implemented`); }

  /** @param {object} data */
  async create(data) { throw new Error(`${this.constructor.name}.create() not implemented`); }

  /** @param {string} id @param {object} data */
  async update(id, data) { throw new Error(`${this.constructor.name}.update() not implemented`); }

  /** @param {string} id @returns {Promise<boolean>} true if something was deleted */
  async delete(id) { throw new Error(`${this.constructor.name}.delete() not implemented`); }

  /** @param {object} criteria */
  async count(criteria = {}) { throw new Error(`${this.constructor.name}.count() not implemented`); }
}

module.exports = BaseRepository;
