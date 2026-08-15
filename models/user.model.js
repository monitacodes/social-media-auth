import mongoose from 'mongoose'
import bcrypt from 'bcrypt'

const PASSWORD_SALT_ROUNDS = 10

// A person on the platform. They register with a password and log in to get a token.
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'A name is required'],
      trim: true,
      minlength: [3, 'A name must be at least 3 characters long'],
      maxlength: [50, 'A name must be at most 50 characters long']
    },
    email: {
      type: String,
      required: [true, 'An email address is required'],
      // Stored lowercase and trimmed, so one address cannot be registered twice.
      lowercase: true,
      trim: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, 'That does not look like a valid email address']
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [200, 'A bio must be at most 200 characters long'],
      default: ''
    },
    password: {
      type: String,
      required: [true, 'A password is required'],
      minlength: [8, 'A password must be at least 8 characters long'],
      // Left out of query results unless asked for with .select('+password').
      select: false
    }
  },
  {
    timestamps: true,
    toJSON: {
      // Also strip it from a document that was just created in memory.
      transform(document, plainObject) {
        delete plainObject.password
        return plainObject
      }
    }
  }
)

// Hash the password before saving. Runs after validation, so the length rule
// above applies to the real password rather than to the hash.
// Async hooks take no `next` in Mongoose 9.
userSchema.pre('save', async function hashPassword() {
  // Without this guard, any other save() would hash the existing hash.
  if (!this.isModified('password')) {
    return
  }

  this.password = await bcrypt.hash(this.password, PASSWORD_SALT_ROUNDS)
})

// Checks a login attempt. Needs a document loaded with .select('+password').
userSchema.methods.hasPassword = function hasPassword(attemptedPassword) {
  return bcrypt.compare(attemptedPassword, this.password)
}

const User = mongoose.model('User', userSchema)

export default User
