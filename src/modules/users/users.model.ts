import { model, Schema } from "mongoose";
import { nextSequence } from "../../common/models/counter.model.js";
import { IUser, USER_ROLES } from "./users.types.js";

const userSchema = new Schema<IUser>(
  {
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
      default: "EMPLOYEE",
    },
    contactNumber: {
      type: String,
      required: true,
      default: "empty",
    },
    imageUrl: {
      type: String,
      default: "",
      trim: true,
    },
    serial: {
      type: Number,
      required: true,
      index: true,
    },
    hasAccess: {
      type: Boolean,
      required: true,
      // Existing accounts keep working; registration sets false explicitly.
      default: true,
    },
    tokenVersion: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

// Allocate the readable employee number on first save.
userSchema.pre("validate", async function () {
  if (this.isNew && !this.serial) {
    this.serial = await nextSequence("user_serial");
  }
});

export const User = model<IUser>("User", userSchema);
