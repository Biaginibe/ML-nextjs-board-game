/**
 * Modelo de Recomendação com TensorFlow.js
 * 
 * Rede neural para prever compatibilidade usuário-jogo
 */

import * as tf from '@tensorflow/tfjs';

/**
 * Cria e configura o modelo de rede neural
 * @param {number} inputDimension - Dimensão do vetor de entrada (usuário + jogo)
 */
export function createModel(inputDimension) {
  const model = tf.sequential();

  // Camada de entrada
  // - 128 neurônios para detectar padrões complexos
  // - ReLU: mantém apenas valores positivos
  model.add(tf.layers.dense({
    inputShape: [inputDimension],
    units: 128,
    activation: 'relu',
    kernelInitializer: 'glorotUniform',
  }));

  // Dropout para evitar overfitting
  model.add(tf.layers.dropout({ rate: 0.2 }));

  // Camada oculta 1
  // - 64 neurônios, começa a comprimir informação
  model.add(tf.layers.dense({
    units: 64,
    activation: 'relu',
  }));

  // Dropout
  model.add(tf.layers.dropout({ rate: 0.2 }));

  // Camada oculta 2
  // - 32 neurônios, extrai features mais abstratas
  model.add(tf.layers.dense({
    units: 32,
    activation: 'relu',
  }));

  // Camada de saída
  // - 1 neurônio: score de recomendação
  // - Sigmoid: output entre 0 e 1
  model.add(tf.layers.dense({
    units: 1,
    activation: 'sigmoid',
  }));

  // Compilar modelo
  model.compile({
    optimizer: tf.train.adam(0.001),
    loss: 'binaryCrossentropy',
    metrics: ['accuracy'],
  });

  return model;
}

/**
 * Treina o modelo com os dados fornecidos
 * @param {tf.Sequential} model - Modelo a treinar
 * @param {number[][]} inputs - Dados de entrada
 * @param {number[]} labels - Labels (0 ou 1)
 * @param {Function} onProgress - Callback para progresso
 */
export async function trainModel(model, inputs, labels, onProgress) {
  const xs = tf.tensor2d(inputs);
  const ys = tf.tensor2d(labels, [labels.length, 1]);

  const epochs = 50;
  const batchSize = 32;

  const history = await model.fit(xs, ys, {
    epochs,
    batchSize,
    shuffle: true,
    validationSplit: 0.2,
    callbacks: {
      onEpochEnd: (epoch, logs) => {
        if (onProgress) {
          onProgress({
            epoch: epoch + 1,
            totalEpochs: epochs,
            loss: logs.loss.toFixed(4),
            accuracy: (logs.acc * 100).toFixed(1),
            valLoss: logs.val_loss?.toFixed(4),
            valAccuracy: logs.val_acc ? (logs.val_acc * 100).toFixed(1) : null,
          });
        }
      },
    },
  });

  // Limpar tensores
  xs.dispose();
  ys.dispose();

  return history;
}

/**
 * Gera recomendações para um usuário
 * @param {tf.Sequential} model - Modelo treinado
 * @param {number[]} userVector - Vetor do perfil do usuário
 * @param {Object[]} games - Lista de jogos para recomendar
 * @param {number[][]} gameVectors - Vetores pré-calculados dos jogos
 * @param {Set<number>} playedIds - IDs dos jogos já jogados
 * @param {number} topN - Número de recomendações a retornar
 */
export function recommend(model, userVector, games, gameVectors, playedIds, topN = 10) {
  // Criar inputs combinando userVector com cada gameVector
  const inputs = gameVectors.map(gameVector => [...userVector, ...gameVector]);
  
  // Converter para tensor e fazer predições
  const inputTensor = tf.tensor2d(inputs);
  const predictions = model.predict(inputTensor);
  const scores = predictions.dataSync();

  // Limpar tensores
  inputTensor.dispose();
  predictions.dispose();

  // Criar lista de recomendações
  const recommendations = games
    .map((game, index) => ({
      ...game,
      score: scores[index],
      alreadyPlayed: playedIds.has(game.id),
    }))
    .filter(game => !game.alreadyPlayed) // Excluir jogos já jogados
    .sort((a, b) => b.score - a.score)   // Ordenar por score
    .slice(0, topN);                      // Pegar top N

  return recommendations;
}

/**
 * Salva o modelo no IndexedDB (persistência no browser)
 */
export async function saveModel(model, name = 'boardgames-model') {
  await model.save(`indexeddb://${name}`);
}

/**
 * Carrega modelo do IndexedDB
 */
export async function loadModel(name = 'boardgames-model') {
  try {
    const model = await tf.loadLayersModel(`indexeddb://${name}`);
    return model;
  } catch (e) {
    console.log('Modelo não encontrado no cache:', e.message);
    return null;
  }
}

/**
 * Verifica se TensorFlow.js está pronto
 */
export async function ensureTfReady() {
  await tf.ready();
  return tf.getBackend();
}

export default {
  createModel,
  trainModel,
  recommend,
  saveModel,
  loadModel,
  ensureTfReady,
};
