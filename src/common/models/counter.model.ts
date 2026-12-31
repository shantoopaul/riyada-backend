import { model, Schema } from "mongoose";

export interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const Counter = model<ICounter>("Counter", counterSchema);

/** Atomically returns the next value of a named sequence (1, 2, 3...). */
export const nextSequence = async (
  name: string,
  initial = 0,
): Promise<number> => {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const counter = await Counter.findOneAndUpdate(
        { _id: name },
        { $inc: { seq: 1 } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      return initial + (counter?.seq ?? 1);
    } catch (error) {
      // Concurrent first upsert can race on the unique _id; retry once.
      if ((error as { code?: number })?.code !== 11000 || attempt === 2) {
        throw error;
      }
    }
  }
  throw new Error("Could not allocate sequence");
};
