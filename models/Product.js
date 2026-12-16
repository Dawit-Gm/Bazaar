{/*import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    location: { type: String, required: false },
    image:  [ String ],
    price: { type: String, required: true },
    brand: { type: String, required: true },
    //numberOfViews: { type: Number, required: true, default: 0 },
    countInStock: { type: Number, required: true, default: 0 },
    description: { type: String, required: true },
    
  },
  {
    timestamps: true,
  }
);

const Product =
  mongoose.models.Product || mongoose.model("Product", productSchema);
export default Product;*/}


import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    location: { type: String, required: false },
    image: [String],
    price: { type: Number, required: true, min: 0 },
    brand: { type: String, required: true },
    //numberOfViews: { type: Number, required: true, default: 0 },
    countInStock: { type: Number, required: true, default: 0, min: 0 },
    description: { type: String, required: true },
  },
  {
    timestamps: true,
  }
);

// Indexes for the queries the site actually runs
productSchema.index({ category: 1, createdAt: -1 }); // category pages, newest first
productSchema.index({ brand: 1 });                   // brand filter
productSchema.index({ price: 1 });                   // price filter and price sorting
productSchema.index({ createdAt: -1 });              // "Newest arrivals" sort

const Product =
  mongoose.models.Product || mongoose.model("Product", productSchema);
export default Product;