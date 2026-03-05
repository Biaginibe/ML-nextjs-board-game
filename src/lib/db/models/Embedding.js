import mongoose from 'mongoose';

/**
 * Schema para armazenar embeddings pré-calculados dos jogos
 * 
 * Isso evita recalcular embeddings no cliente
 */
const embeddingSchema = new mongoose.Schema({
  // Referência ao jogo
  gameId: { type: Number, required: true, unique: true, index: true },
  
  // Vetor de embedding (array de floats)
  vector: { type: [Number], required: true },
  
  // Dimensão do vetor (para validação)
  dimension: { type: Number, required: true },
  
  // Versão do encoder usado (para invalidação)
  encoderVersion: { type: String, default: '1.0.0' },
  
  // Metadados
  createdAt: { type: Date, default: Date.now },
}, {
  timestamps: true
});

// Índice para buscar embeddings por versão
embeddingSchema.index({ encoderVersion: 1 });

export default mongoose.models.Embedding || mongoose.model('Embedding', embeddingSchema);
