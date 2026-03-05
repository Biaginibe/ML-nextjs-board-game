/**
 * Script para preparar os dados dos jogos de tabuleiro
 * Executa: npm run prepare-data
 * 
 * Lê os CSVs originais e gera arquivos JSON otimizados para o frontend
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATASET_PATH = path.join(__dirname, '../../boardgames-recommendation/dataset');
const OUTPUT_PATH = path.join(__dirname, '../public/data');

// Limite de jogos para manter o bundle leve
const MAX_GAMES = 1000;
const MIN_VOTES = 100; // Filtrar jogos com poucos votos

/**
 * Parse simples de CSV
 */
function parseCSV(content) {
  const lines = content.split('\n').filter(line => line.trim());
  const headers = lines[0].split(',');
  
  return lines.slice(1).map(line => {
    const values = [];
    let current = '';
    let inQuotes = false;
    
    for (const char of line) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    const obj = {};
    headers.forEach((header, i) => {
      obj[header] = values[i] || '';
    });
    return obj;
  });
}

/**
 * Parse lista de IDs separados por vírgula
 */
function parseIdList(str) {
  if (!str || str === '') return [];
  return str.split(',').map(id => parseInt(id.trim())).filter(id => !isNaN(id));
}

async function main() {
  console.log('📊 Preparando dados dos jogos...\n');

  // Criar pasta de output se não existir
  if (!fs.existsSync(OUTPUT_PATH)) {
    fs.mkdirSync(OUTPUT_PATH, { recursive: true });
  }

  // Ler categorias
  console.log('📁 Lendo categorias...');
  const categoriesCSV = fs.readFileSync(path.join(DATASET_PATH, 'bgg_Category.csv'), 'utf-8');
  const categoriesRaw = parseCSV(categoriesCSV);
  const categoriesMap = new Map();
  categoriesRaw.forEach(cat => {
    categoriesMap.set(parseInt(cat.bgg_id), cat.name);
  });
  console.log(`   ✓ ${categoriesMap.size} categorias carregadas`);

  // Ler mecânicas
  console.log('📁 Lendo mecânicas...');
  const mechanicsCSV = fs.readFileSync(path.join(DATASET_PATH, 'bgg_Mechanic.csv'), 'utf-8');
  const mechanicsRaw = parseCSV(mechanicsCSV);
  const mechanicsMap = new Map();
  mechanicsRaw.forEach(mec => {
    mechanicsMap.set(parseInt(mec.bgg_id), mec.name);
  });
  console.log(`   ✓ ${mechanicsMap.size} mecânicas carregadas`);

  // Ler jogos
  console.log('📁 Lendo jogos...');
  const gamesCSV = fs.readFileSync(path.join(DATASET_PATH, 'bgg_GameItem.csv'), 'utf-8');
  const gamesRaw = parseCSV(gamesCSV);
  console.log(`   ✓ ${gamesRaw.length} jogos lidos`);

  // Processar e filtrar jogos
  console.log('🔧 Processando jogos...');
  const games = gamesRaw
    .map(game => {
      const numVotes = parseInt(game.num_votes) || 0;
      const avgRating = parseFloat(game.avg_rating) || 0;
      const complexity = parseFloat(game.complexity) || 0;
      
      const categoryIds = parseIdList(game.category);
      const mechanicIds = parseIdList(game.mechanic);
      
      return {
        id: parseInt(game.bgg_id),
        name: game.name,
        year: parseInt(game.year) || null,
        minPlayers: parseInt(game.min_players) || 1,
        maxPlayers: parseInt(game.max_players) || 4,
        minTime: parseInt(game.min_time) || 30,
        maxTime: parseInt(game.max_time) || 60,
        minAge: parseInt(game.min_age) || 10,
        avgRating: avgRating,
        numVotes: numVotes,
        complexity: complexity,
        cooperative: game.cooperative === '1' || game.cooperative === 'True',
        categoryIds: categoryIds,
        mechanicIds: mechanicIds,
        categories: categoryIds.map(id => categoriesMap.get(id)).filter(Boolean),
        mechanics: mechanicIds.map(id => mechanicsMap.get(id)).filter(Boolean),
      };
    })
    .filter(game => {
      // Filtrar jogos válidos
      return game.id && 
             game.name && 
             game.numVotes >= MIN_VOTES && 
             game.avgRating > 0 &&
             game.categories.length > 0;
    })
    .sort((a, b) => b.avgRating - a.avgRating) // Ordenar por rating
    .slice(0, MAX_GAMES); // Pegar os melhores

  console.log(`   ✓ ${games.length} jogos selecionados (top rated com ${MIN_VOTES}+ votos)`);

  // Criar lista de categorias e mecânicas usadas
  const usedCategoryIds = new Set();
  const usedMechanicIds = new Set();
  
  games.forEach(game => {
    game.categoryIds.forEach(id => usedCategoryIds.add(id));
    game.mechanicIds.forEach(id => usedMechanicIds.add(id));
  });

  const categories = Array.from(usedCategoryIds)
    .map(id => ({ id, name: categoriesMap.get(id) }))
    .filter(c => c.name)
    .sort((a, b) => a.name.localeCompare(b.name));

  const mechanics = Array.from(usedMechanicIds)
    .map(id => ({ id, name: mechanicsMap.get(id) }))
    .filter(m => m.name)
    .sort((a, b) => a.name.localeCompare(b.name));

  // Calcular estatísticas para normalização
  const stats = {
    minYear: Math.min(...games.map(g => g.year).filter(Boolean)),
    maxYear: Math.max(...games.map(g => g.year).filter(Boolean)),
    minComplexity: Math.min(...games.map(g => g.complexity).filter(Boolean)),
    maxComplexity: Math.max(...games.map(g => g.complexity).filter(Boolean)),
    minRating: Math.min(...games.map(g => g.avgRating)),
    maxRating: Math.max(...games.map(g => g.avgRating)),
    minPlayers: Math.min(...games.map(g => g.minPlayers)),
    maxPlayers: Math.max(...games.map(g => g.maxPlayers)),
    minTime: Math.min(...games.map(g => g.minTime)),
    maxTime: Math.max(...games.map(g => g.maxTime)),
  };

  // Criar metadados para encoding
  const metadata = {
    totalGames: games.length,
    totalCategories: categories.length,
    totalMechanics: mechanics.length,
    stats,
    categoryIndex: Object.fromEntries(categories.map((c, i) => [c.id, i])),
    mechanicIndex: Object.fromEntries(mechanics.map((m, i) => [m.id, i])),
    featureDimensions: categories.length + mechanics.length + 6, // +6 para features numéricas
  };

  // Salvar arquivos
  console.log('\n💾 Salvando arquivos...');

  fs.writeFileSync(
    path.join(OUTPUT_PATH, 'games.json'),
    JSON.stringify(games, null, 2)
  );
  console.log('   ✓ games.json');

  fs.writeFileSync(
    path.join(OUTPUT_PATH, 'categories.json'),
    JSON.stringify(categories, null, 2)
  );
  console.log('   ✓ categories.json');

  fs.writeFileSync(
    path.join(OUTPUT_PATH, 'mechanics.json'),
    JSON.stringify(mechanics, null, 2)
  );
  console.log('   ✓ mechanics.json');

  fs.writeFileSync(
    path.join(OUTPUT_PATH, 'metadata.json'),
    JSON.stringify(metadata, null, 2)
  );
  console.log('   ✓ metadata.json');

  console.log('\n✅ Dados preparados com sucesso!');
  console.log(`   📦 Total: ${games.length} jogos, ${categories.length} categorias, ${mechanics.length} mecânicas`);
  console.log(`   📐 Dimensões do vetor: ${metadata.featureDimensions}`);
}

main().catch(console.error);
