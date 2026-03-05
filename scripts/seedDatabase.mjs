/**
 * Script para importar dados do JSON para MongoDB
 * 
 * Uso: node scripts/seedDatabase.mjs
 */

import 'dotenv/config';
import { readFileSync } from 'fs';
import mongoose from 'mongoose';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Conexão MongoDB
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  throw new Error('Por favor defina a variável MONGODB_URI no arquivo .env');
}

// Schemas
const gameSchema = new mongoose.Schema({
  bgg_id: { type: Number, required: true, unique: true, index: true },
  name: { type: String, required: true, index: true },
  year: Number,
  min_players: Number,
  max_players: Number,
  min_time: Number,
  max_time: Number,
  min_age: Number,
  avg_rating: { type: Number, index: true },
  num_votes: Number,
  complexity: { type: Number, index: true },
  cooperative: Boolean,
  categoryIds: [Number],
  mechanicIds: [Number],
}, { timestamps: true });

gameSchema.index({ name: 'text' });

const categorySchema = new mongoose.Schema({
  bgg_id: { type: Number, required: true, unique: true, index: true },
  name: { type: String, required: true },
}, { timestamps: true });

const mechanicSchema = new mongoose.Schema({
  bgg_id: { type: Number, required: true, unique: true, index: true },
  name: { type: String, required: true },
}, { timestamps: true });

const Game = mongoose.models.Game || mongoose.model('Game', gameSchema);
const Category = mongoose.models.Category || mongoose.model('Category', categorySchema);
const Mechanic = mongoose.models.Mechanic || mongoose.model('Mechanic', mechanicSchema);

async function seedDatabase() {
  console.log('🚀 Iniciando importação para MongoDB...');
  console.log(`📡 Conectando a: ${MONGODB_URI}`);

  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Conectado ao MongoDB');

    // Ler arquivos JSON
    const dataPath = join(__dirname, '..', 'public', 'data');
    
    console.log('\n📖 Lendo arquivos JSON...');
    const games = JSON.parse(readFileSync(join(dataPath, 'games.json'), 'utf-8'));
    const categories = JSON.parse(readFileSync(join(dataPath, 'categories.json'), 'utf-8'));
    const mechanics = JSON.parse(readFileSync(join(dataPath, 'mechanics.json'), 'utf-8'));

    console.log(`   - ${games.length} jogos`);
    console.log(`   - ${categories.length} categorias`);
    console.log(`   - ${mechanics.length} mecânicas`);

    // Importar Categorias
    console.log('\n📁 Importando categorias...');
    const categoryOps = categories.map(cat => ({
      updateOne: {
        filter: { bgg_id: cat.id },
        update: { $set: { bgg_id: cat.id, name: cat.name } },
        upsert: true,
      },
    }));
    const catResult = await Category.bulkWrite(categoryOps);
    console.log(`   ✅ ${catResult.upsertedCount} inseridas, ${catResult.modifiedCount} atualizadas`);

    // Importar Mecânicas
    console.log('\n⚙️ Importando mecânicas...');
    const mechanicOps = mechanics.map(mech => ({
      updateOne: {
        filter: { bgg_id: mech.id },
        update: { $set: { bgg_id: mech.id, name: mech.name } },
        upsert: true,
      },
    }));
    const mechResult = await Mechanic.bulkWrite(mechanicOps);
    console.log(`   ✅ ${mechResult.upsertedCount} inseridas, ${mechResult.modifiedCount} atualizadas`);

    // Importar Jogos em batches
    console.log('\n🎲 Importando jogos...');
    const batchSize = 500;
    let inserted = 0;
    let updated = 0;

    for (let i = 0; i < games.length; i += batchSize) {
      const batch = games.slice(i, i + batchSize);
      
      const gameOps = batch.map(game => ({
        updateOne: {
          filter: { bgg_id: game.id },
          update: {
            $set: {
              bgg_id: game.id,
              name: game.name,
              year: game.year,
              min_players: game.minPlayers,
              max_players: game.maxPlayers,
              min_time: game.minTime,
              max_time: game.maxTime,
              min_age: game.minAge,
              avg_rating: game.avgRating,
              num_votes: game.numVotes,
              complexity: game.complexity,
              cooperative: game.cooperative,
              categoryIds: game.categoryIds || [],
              mechanicIds: game.mechanicIds || [],
            },
          },
          upsert: true,
        },
      }));

      const result = await Game.bulkWrite(gameOps);
      inserted += result.upsertedCount;
      updated += result.modifiedCount;

      const progress = Math.round(((i + batch.length) / games.length) * 100);
      process.stdout.write(`\r   Progresso: ${progress}% (${i + batch.length}/${games.length})`);
    }

    console.log(`\n   ✅ ${inserted} inseridos, ${updated} atualizados`);

    // Criar índices de texto
    console.log('\n🔍 Criando índices...');
    await Game.collection.createIndex({ name: 'text' });
    await Game.collection.createIndex({ avg_rating: -1, num_votes: -1 });
    await Game.collection.createIndex({ categoryIds: 1 });
    await Game.collection.createIndex({ mechanicIds: 1 });
    console.log('   ✅ Índices criados');

    // Estatísticas finais
    const stats = {
      games: await Game.countDocuments(),
      categories: await Category.countDocuments(),
      mechanics: await Mechanic.countDocuments(),
    };

    console.log('\n📊 Estatísticas do banco:');
    console.log(`   - ${stats.games} jogos`);
    console.log(`   - ${stats.categories} categorias`);
    console.log(`   - ${stats.mechanics} mecânicas`);

    console.log('\n✅ Importação concluída com sucesso!');

  } catch (error) {
    console.error('\n❌ Erro durante importação:', error.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 Conexão fechada');
  }
}

seedDatabase();
