import mongoose from 'mongoose';

const gameSchema = new mongoose.Schema({
  bgg_id: { type: Number, required: true, unique: true, index: true },
  name: { type: String, required: true, index: true },
  year: { type: Number, index: true },

  // Jogabilidade
  min_players: Number,
  max_players: Number,
  min_players_best: Number,
  max_players_best: Number,
  min_age: Number,
  min_time: Number,
  max_time: Number,

  // Avaliações
  rank: Number,
  num_votes: Number,
  avg_rating: { type: Number, index: true },
  stddev_rating: Number,
  bayes_rating: Number,
  complexity: { type: Number, index: true },

  // Características
  cooperative: Boolean,

  // Relacionamentos (arrays de IDs do BGG)
  categoryIds: [Number],
  mechanicIds: [Number],
  designerIds: [Number],
  artistIds: [Number],
  publisherIds: [Number],

  // IDs externos
  bga_id: String,
  dbpedia_id: String,
  luding_id: String,
  spielen_id: String,
  wikidata_id: String,
  wikipedia_id: String,
}, {
  timestamps: true
});

// Índices para queries comuns
gameSchema.index({ name: 'text' });
gameSchema.index({ avg_rating: -1, num_votes: -1 });
gameSchema.index({ categoryIds: 1, avg_rating: -1 });
gameSchema.index({ mechanicIds: 1, avg_rating: -1 });

// Virtual para popularidade
gameSchema.virtual('popularity').get(function () {
  return (this.num_votes || 0) * (this.avg_rating || 0);
});

gameSchema.set('toJSON', { virtuals: true });

export default mongoose.models.Game || mongoose.model('Game', gameSchema);
