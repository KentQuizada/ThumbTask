const { isValidObjectId } = require('mongoose');

/** Converts a lean Mongoose document into a plain entity with a string `id`. */
function toEntity(doc) {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  const entity = { id: String(_id), ...rest };
  // Populated references become entities too.
  if (entity.assignee && typeof entity.assignee === 'object' && entity.assignee._id) {
    entity.assignee = toEntity(entity.assignee);
  } else if (entity.assignee) {
    entity.assignee = { id: String(entity.assignee) };
  }
  if (entity.blockedBy) entity.blockedBy = String(entity.blockedBy);
  return entity;
}

module.exports = { toEntity, isValidObjectId };
