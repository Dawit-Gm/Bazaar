// Destination in: models/Order.js  (replaces the earlier version)
import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    // Snapshots: what the customer asked for, at the price shown by the database that day.
    name: { type: String, required: true },
    slug: { type: String, required: true },
    image: { type: String },
    price: { type: Number, required: true, min: 0 }, // ETB
    quantity: { type: Number, required: true, min: 1, max: 100 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [orderItemSchema], validate: (v) => v.length > 0 },
    customer: {
      name: { type: String, required: true, trim: true, maxlength: 80 },
      phone: { type: String, required: true }, // normalized +2519XXXXXXXX / +2517XXXXXXXX
      // Optional on purpose: you ask where to deliver by phone/chat after the customer agrees.
      city: { type: String, trim: true, maxlength: 40 },
      address: { type: String, trim: true, maxlength: 200 },
      note: { type: String, trim: true, maxlength: 300 },
    },
    paymentMethod: { type: String, enum: ['COD'], default: 'COD' },
    itemsPrice: { type: Number, required: true, min: 0 },
    // Delivery is done by separate providers (taxi, pickup...). null = not quoted yet.
    shippingPrice: { type: Number, default: null, min: 0 },
    // Equals itemsPrice until you quote delivery, then itemsPrice + shippingPrice.
    totalPrice: { type: Number, required: true, min: 0 },
    deliveryProvider: { type: String, trim: true, maxlength: 80 },
    adminNote: { type: String, trim: true, maxlength: 500 },
    quotedAt: { type: Date },
    status: {
      type: String,
      // pending   = request received, you are checking the goods and delivery options
      // quoted    = you gave the customer the delivery price, waiting for their yes
      // confirmed = customer said yes
      // dispatched/delivered/cancelled as the names say
      enum: ['pending', 'quoted', 'confirmed', 'dispatched', 'delivered', 'cancelled'],
      default: 'pending',
    },
    // Makes a double-click / retry create ONE order, not two.
    idempotencyKey: { type: String, required: true },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ 'customer.phone': 1, status: 1 });
orderSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.Order || mongoose.model('Order', orderSchema);