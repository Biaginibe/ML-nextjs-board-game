import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema({
  bgg_id: { type: Number, required: true, unique: true, index: true },
  name: { type: String, required: true },
}, {
  timestamps: true
});

export default mongoose.models.Category || mongoose.model('Category', categorySchema);
