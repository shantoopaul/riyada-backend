import { model, Schema } from "mongoose";

/**
 * The single invitation for an email address. Sending a new invite replaces
 * this record, which invalidates the previous link. Once the account is
 * created the invite is marked used and the link stays dead, even if the
 * account is deleted later.
 */
export interface IInvite {
  /** Lowercase invited email: one invitation per user. */
  _id: string;
  /** jti of the only invite token currently accepted for this email. */
  jti: string;
  usedAt: Date | null;
  expiresAt: Date;
}

const inviteSchema = new Schema<IInvite>(
  {
    _id: { type: String, required: true },
    jti: { type: String, required: true },
    usedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

// Expired links are already rejected by the JWT; clean them up automatically.
inviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Invite = model<IInvite>("Invite", inviteSchema);
