import mongoose from 'mongoose';
import { HttpError } from '../utils/httpError.js';

// Finds the document from the :id in the URL, but only if it belongs to the
// logged-in user. Someone else's document gives 404, exactly like a missing
// one, so nobody can find out which ids exist.
export function loadOwned(Model, name) {
  return async (req, res, next) => {
    const { id } = req.params;
    const document = mongoose.isValidObjectId(id)
      ? await Model.findOne({ _id: id, user: req.user._id })
      : null;
    if (!document) throw new HttpError(404, `${name} not found.`);
    req[name.toLowerCase()] = document;
    next();
  };
}
