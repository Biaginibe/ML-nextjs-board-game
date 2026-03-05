import mongoose from 'mongoose';

const mechanicSchema = new mongoose.Schema({
  bgg_id: { type: Number, required: true, unique: true, index: true },
  name: { type: String, required: true },
}, {
  timestamps: true
});

export default mongoose.models.Mechanic || mongoose.model('Mechanic', mechanicSchema);
