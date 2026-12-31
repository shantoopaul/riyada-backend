import { Counter } from "../models/counter.model.js";
import { User } from "../../modules/users/users.model.js";
import {
  Order,
  buildOrderSearchText,
} from "../../modules/orders/orders.model.js";

/**
 * Keeps the public serial numbers contiguous (1..N) after deletions or legacy
 * gaps. Relative order is preserved by the old serial (creation order).
 */
export const renumberUsers = async (): Promise<number> => {
  const users = await User.find()
    .select("_id serial")
    .sort({ serial: 1, createdAt: 1, _id: 1 })
    .lean();

  let changed = 0;
  for (let index = 0; index < users.length; index += 1) {
    const user = users[index]!;
    const target = index + 1;
    if (user.serial !== target) {
      await User.collection.updateOne(
        { _id: user._id },
        { $set: { serial: target } },
      );
      changed += 1;
    }
  }

  await Counter.updateOne(
    { _id: "user_serial" },
    { $set: { seq: users.length } },
    { upsert: true },
  );
  return changed;
};

/**
 * Order numbers are 1..N with no gaps. Search text is rebuilt because it
 * includes the submission id.
 */
export const renumberOrders = async (): Promise<number> => {
  const orders = await Order.find()
    .select("_id submissionId name contactNumber city searchText")
    .sort({ submissionId: 1, createdAt: 1, _id: 1 })
    .lean();

  let changed = 0;
  for (let index = 0; index < orders.length; index += 1) {
    const order = orders[index]!;
    const target = index + 1;
    const searchText = buildOrderSearchText({
      ...order,
      submissionId: target,
    });
    if (order.submissionId !== target || order.searchText !== searchText) {
      await Order.collection.updateOne(
        { _id: order._id },
        {
          $set: {
            submissionId: target,
            searchText,
          },
        },
      );
      changed += 1;
    }
  }

  await Counter.updateOne(
    { _id: "order_submission" },
    { $set: { seq: orders.length } },
    { upsert: true },
  );
  return changed;
};
