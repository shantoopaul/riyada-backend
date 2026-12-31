import { model, Schema } from "mongoose";
import { nextSequence } from "../../common/models/counter.model.js";
import { normalizeForSearch, normalizePhone } from "../../common/utils/text.js";
import { ORDER_STATUSES, type IOrder } from "./orders.types.js";

const orderSchema = new Schema<IOrder>(
  {
    name: { type: String, required: true, trim: true },
    contactNumber: { type: String, required: true, trim: true },
    city: { type: String, default: "", trim: true },
    submissionId: { type: Number, required: true },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      required: true,
      default: "NEW",
    },
    employeeMail: { type: String, required: true, lowercase: true, trim: true },
    searchText: { type: String, default: "" },
  },
  { timestamps: true },
);

export const buildOrderSearchText = (order: {
  name?: string;
  contactNumber?: string;
  submissionId?: number;
  city?: string;
}): string =>
  normalizeForSearch(
    [
      order.name,
      order.contactNumber,
      order.contactNumber ? normalizePhone(order.contactNumber) : "",
      String(order.submissionId ?? ""),
      order.city,
    ]
      .filter(Boolean)
      .join(" "),
  );

orderSchema.pre("validate", async function () {
  if (this.isNew && !this.submissionId) {
    this.submissionId = await nextSequence("order_submission");
  }
  this.searchText = buildOrderSearchText(this);
});

orderSchema.index({ employeeMail: 1, orderStatus: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ contactNumber: 1 });
orderSchema.index({ name: 1 });
orderSchema.index({ submissionId: 1 });
orderSchema.index({ employeeMail: 1, createdAt: -1 });

export const Order = model<IOrder>("Order", orderSchema);
