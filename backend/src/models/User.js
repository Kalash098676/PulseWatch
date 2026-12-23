import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false keeps the hash out of every query unless we ask for it.
    passwordHash: { type: String, required: true, select: false },
    // Used in the public status page address: /status/:slug
    slug: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);

// The only user fields the API is allowed to send to the browser.
userSchema.methods.toPublic = function toPublic() {
  return {
    id: this.id,
    name: this.name,
    email: this.email,
    slug: this.slug,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
