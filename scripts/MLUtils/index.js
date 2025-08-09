/**
 * @arrow/ml-utils - Machine learning utilities and model helpers
 * Provides ML algorithms, NLP processing, and model evaluation tools
 */

import * as tf from '@tensorflow/tfjs-node';
import { Matrix } from 'ml-matrix';
import { SimpleLinearRegression, PolynomialRegression } from 'ml-regression';
import natural from 'natural';
import nlp from 'compromise';
import Sentiment from 'sentiment';
import { removeStopwords } from 'stopword';
import stemmer from 'stemmer';
import { evaluate, create, all } from 'mathjs';

const math = create(all);

class MLUtils {
    constructor() {
        this.sentiment = new Sentiment();
        this.tokenizer = new natural.WordTokenizer();
        this.stemmer = natural.PorterStemmer;
        this.models = new Map();
    }

    /**
     * Text Processing and NLP
     */
    async preprocessText(text, options = {}) {
        const config = {
            lowercase: true,
            removeStopwords: true,
            stemming: true,
            removePunctuation: true,
            minWordLength: 2,
            ...options
        };

        let processed = text;

        // Lowercase
        if (config.lowercase) {
            processed = processed.toLowerCase();
        }

        // Remove punctuation
        if (config.removePunctuation) {
            processed = processed.replace(/[^\w\s]/g, ' ');
        }

        // Tokenize
        let tokens = this.tokenizer.tokenize(processed) || [];

        // Filter by minimum length
        if (config.minWordLength > 0) {
            tokens = tokens.filter(token => token.length >= config.minWordLength);
        }

        // Remove stopwords
        if (config.removeStopwords) {
            tokens = removeStopwords(tokens);
        }

        // Stemming
        if (config.stemming) {
            tokens = tokens.map(token => stemmer(token));
        }

        return {
            original: text,
            processed: tokens.join(' '),
            tokens,
            wordCount: tokens.length,
            uniqueWords: [...new Set(tokens)].length
        };
    }

    analyzeSentiment(text) {
        const result = this.sentiment.analyze(text);
        
        // Normalize score to 0-1 range
        const normalizedScore = (result.score + 5) / 10; // Assuming score range -5 to 5
        
        let label = 'neutral';
        if (result.score > 0) label = 'positive';
        else if (result.score < 0) label = 'negative';

        return {
            score: result.score,
            normalizedScore: Math.max(0, Math.min(1, normalizedScore)),
            comparative: result.comparative,
            label,
            positive: result.positive,
            negative: result.negative,
            tokens: result.tokens
        };
    }

    extractEntities(text) {
        const doc = nlp(text);
        
        return {
            people: doc.people().out('array'),
            places: doc.places().out('array'),
            organizations: doc.organizations().out('array'),
            dates: doc.dates().out('array'),
            money: doc.money().out('array'),
            nouns: doc.nouns().out('array'),
            verbs: doc.verbs().out('array'),
            adjectives: doc.adjectives().out('array')
        };
    }

    calculateTextSimilarity(text1, text2) {
        const tokens1 = new Set(this.tokenizer.tokenize(text1.toLowerCase()));
        const tokens2 = new Set(this.tokenizer.tokenize(text2.toLowerCase()));
        
        const intersection = new Set([...tokens1].filter(x => tokens2.has(x)));
        const union = new Set([...tokens1, ...tokens2]);
        
        // Jaccard similarity
        const jaccard = intersection.size / union.size;
        
        // Cosine similarity using TF-IDF would be more accurate but this is simpler
        return {
            jaccard,
            commonWords: [...intersection],
            uniqueWords1: [...tokens1].filter(x => !tokens2.has(x)),
            uniqueWords2: [...tokens2].filter(x => !tokens1.has(x))
        };
    }

    /**
     * Statistical Analysis
     */
    calculateStatistics(data) {
        const sorted = [...data].sort((a, b) => a - b);
        const n = data.length;
        
        const mean = data.reduce((sum, val) => sum + val, 0) / n;
        const median = n % 2 === 0 
            ? (sorted[n/2 - 1] + sorted[n/2]) / 2 
            : sorted[Math.floor(n/2)];
        
        const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / n;
        const stdDev = Math.sqrt(variance);
        
        const mode = this.calculateMode(data);
        
        return {
            count: n,
            mean,
            median,
            mode,
            min: Math.min(...data),
            max: Math.max(...data),
            range: Math.max(...data) - Math.min(...data),
            variance,
            standardDeviation: stdDev,
            q1: sorted[Math.floor(n * 0.25)],
            q3: sorted[Math.floor(n * 0.75)]
        };
    }

    calculateMode(data) {
        const frequency = {};
        data.forEach(val => frequency[val] = (frequency[val] || 0) + 1);
        
        let maxFreq = 0;
        let modes = [];
        
        for (const [val, freq] of Object.entries(frequency)) {
            if (freq > maxFreq) {
                maxFreq = freq;
                modes = [parseFloat(val)];
            } else if (freq === maxFreq) {
                modes.push(parseFloat(val));
            }
        }
        
        return modes.length === data.length ? null : modes;
    }

    /**
     * Linear Regression
     */
    trainLinearRegression(xData, yData) {
        const regression = new SimpleLinearRegression(xData, yData);
        
        const modelId = `linear_${Date.now()}`;
        this.models.set(modelId, {
            type: 'linear_regression',
            model: regression,
            trainedAt: new Date().toISOString()
        });

        return {
            modelId,
            slope: regression.slope,
            intercept: regression.intercept,
            r2: regression.coefficientOfDetermination(xData, yData),
            predict: (x) => regression.predict(x)
        };
    }

    trainPolynomialRegression(xData, yData, degree = 2) {
        const regression = new PolynomialRegression(xData, yData, degree);
        
        const modelId = `polynomial_${Date.now()}`;
        this.models.set(modelId, {
            type: 'polynomial_regression',
            model: regression,
            degree,
            trainedAt: new Date().toISOString()
        });

        return {
            modelId,
            degree,
            coefficients: regression.coefficients,
            predict: (x) => regression.predict(x)
        };
    }

    /**
     * Clustering (K-Means)
     */
    kMeansClustering(data, k = 3, maxIterations = 100) {
        const points = data.map(point => Array.isArray(point) ? point : [point]);
        const dimensions = points[0].length;
        
        // Initialize centroids randomly
        let centroids = [];
        for (let i = 0; i < k; i++) {
            const centroid = [];
            for (let d = 0; d < dimensions; d++) {
                const values = points.map(p => p[d]);
                const min = Math.min(...values);
                const max = Math.max(...values);
                centroid.push(Math.random() * (max - min) + min);
            }
            centroids.push(centroid);
        }

        let assignments = new Array(points.length);
        let iterations = 0;

        while (iterations < maxIterations) {
            let changed = false;

            // Assign points to nearest centroid
            for (let i = 0; i < points.length; i++) {
                let minDistance = Infinity;
                let newAssignment = 0;

                for (let j = 0; j < k; j++) {
                    const distance = this.euclideanDistance(points[i], centroids[j]);
                    if (distance < minDistance) {
                        minDistance = distance;
                        newAssignment = j;
                    }
                }

                if (assignments[i] !== newAssignment) {
                    changed = true;
                    assignments[i] = newAssignment;
                }
            }

            if (!changed) break;

            // Update centroids
            for (let j = 0; j < k; j++) {
                const clusterPoints = points.filter((_, i) => assignments[i] === j);
                if (clusterPoints.length > 0) {
                    for (let d = 0; d < dimensions; d++) {
                        centroids[j][d] = clusterPoints.reduce((sum, p) => sum + p[d], 0) / clusterPoints.length;
                    }
                }
            }

            iterations++;
        }

        return {
            centroids,
            assignments,
            iterations,
            clusters: this.groupPointsByClusters(points, assignments, k)
        };
    }

    euclideanDistance(point1, point2) {
        return Math.sqrt(
            point1.reduce((sum, val, i) => sum + Math.pow(val - point2[i], 2), 0)
        );
    }

    groupPointsByClusters(points, assignments, k) {
        const clusters = Array.from({ length: k }, () => []);
        points.forEach((point, i) => {
            clusters[assignments[i]].push(point);
        });
        return clusters;
    }

    /**
     * Neural Network (Simple TensorFlow.js)
     */
    async createNeuralNetwork(inputShape, outputShape, hiddenLayers = [64, 32]) {
        const model = tf.sequential();

        // Input layer
        model.add(tf.layers.dense({
            inputShape: [inputShape],
            units: hiddenLayers[0],
            activation: 'relu'
        }));

        // Hidden layers
        for (let i = 1; i < hiddenLayers.length; i++) {
            model.add(tf.layers.dense({
                units: hiddenLayers[i],
                activation: 'relu'
            }));
        }

        // Output layer
        model.add(tf.layers.dense({
            units: outputShape,
            activation: outputShape === 1 ? 'sigmoid' : 'softmax'
        }));

        model.compile({
            optimizer: 'adam',
            loss: outputShape === 1 ? 'binaryCrossentropy' : 'categoricalCrossentropy',
            metrics: ['accuracy']
        });

        const modelId = `neural_${Date.now()}`;
        this.models.set(modelId, {
            type: 'neural_network',
            model,
            inputShape,
            outputShape,
            hiddenLayers,
            trainedAt: new Date().toISOString()
        });

        return {
            modelId,
            model,
            inputShape,
            outputShape,
            hiddenLayers
        };
    }

    async trainNeuralNetwork(modelId, xTrain, yTrain, options = {}) {
        const modelInfo = this.models.get(modelId);
        if (!modelInfo || modelInfo.type !== 'neural_network') {
            throw new Error('Neural network model not found');
        }

        const config = {
            epochs: 100,
            batchSize: 32,
            validationSplit: 0.2,
            verbose: 1,
            ...options
        };

        const xTensor = tf.tensor2d(xTrain);
        const yTensor = tf.tensor2d(yTrain);

        const history = await modelInfo.model.fit(xTensor, yTensor, config);

        // Clean up tensors
        xTensor.dispose();
        yTensor.dispose();

        return {
            modelId,
            history: history.history,
            epochs: config.epochs
        };
    }

    /**
     * Model Evaluation
     */
    evaluateClassification(yTrue, yPred) {
        const n = yTrue.length;
        let tp = 0, tn = 0, fp = 0, fn = 0;

        for (let i = 0; i < n; i++) {
            if (yTrue[i] === 1 && yPred[i] === 1) tp++;
            else if (yTrue[i] === 0 && yPred[i] === 0) tn++;
            else if (yTrue[i] === 0 && yPred[i] === 1) fp++;
            else if (yTrue[i] === 1 && yPred[i] === 0) fn++;
        }

        const accuracy = (tp + tn) / n;
        const precision = tp / (tp + fp) || 0;
        const recall = tp / (tp + fn) || 0;
        const f1Score = 2 * (precision * recall) / (precision + recall) || 0;

        return {
            accuracy,
            precision,
            recall,
            f1Score,
            confusionMatrix: { tp, tn, fp, fn }
        };
    }

    evaluateRegression(yTrue, yPred) {
        const n = yTrue.length;
        const yTrueMean = yTrue.reduce((sum, val) => sum + val, 0) / n;

        let sse = 0; // Sum of squared errors
        let sst = 0; // Total sum of squares

        for (let i = 0; i < n; i++) {
            sse += Math.pow(yTrue[i] - yPred[i], 2);
            sst += Math.pow(yTrue[i] - yTrueMean, 2);
        }

        const mse = sse / n;
        const rmse = Math.sqrt(mse);
        const mae = yTrue.reduce((sum, val, i) => sum + Math.abs(val - yPred[i]), 0) / n;
        const r2 = 1 - (sse / sst);

        return {
            mse,
            rmse,
            mae,
            r2
        };
    }

    /**
     * Feature Engineering
     */
    normalizeFeatures(data) {
        const features = data[0].length;
        const normalized = [];
        const stats = [];

        for (let f = 0; f < features; f++) {
            const column = data.map(row => row[f]);
            const min = Math.min(...column);
            const max = Math.max(...column);
            const range = max - min;

            stats.push({ min, max, range });
        }

        for (const row of data) {
            const normalizedRow = row.map((val, f) => {
                const { min, range } = stats[f];
                return range === 0 ? 0 : (val - min) / range;
            });
            normalized.push(normalizedRow);
        }

        return { normalized, stats };
    }

    standardizeFeatures(data) {
        const features = data[0].length;
        const standardized = [];
        const stats = [];

        for (let f = 0; f < features; f++) {
            const column = data.map(row => row[f]);
            const mean = column.reduce((sum, val) => sum + val, 0) / column.length;
            const variance = column.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / column.length;
            const stdDev = Math.sqrt(variance);

            stats.push({ mean, stdDev });
        }

        for (const row of data) {
            const standardizedRow = row.map((val, f) => {
                const { mean, stdDev } = stats[f];
                return stdDev === 0 ? 0 : (val - mean) / stdDev;
            });
            standardized.push(standardizedRow);
        }

        return { standardized, stats };
    }

    /**
     * Utility Methods
     */
    getModel(modelId) {
        return this.models.get(modelId);
    }

    listModels() {
        return Array.from(this.models.entries()).map(([id, info]) => ({
            id,
            type: info.type,
            trainedAt: info.trainedAt
        }));
    }

    deleteModel(modelId) {
        const deleted = this.models.delete(modelId);
        return { deleted, modelId };
    }
}

// Export for use as module
export default MLUtils;

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
    const mlUtils = new MLUtils();
    
    console.log('🚀 Arrow ML Utils CLI');
    
    const demo = async () => {
        console.log('\n📝 Text Processing Demo:');
        const text = "This is a sample text for natural language processing and sentiment analysis!";
        
        const processed = await mlUtils.preprocessText(text);
        console.log('Processed:', processed);
        
        const sentiment = mlUtils.analyzeSentiment(text);
        console.log('Sentiment:', sentiment);
        
        const entities = mlUtils.extractEntities("John Smith works at Google in New York and earned $50,000 last year.");
        console.log('Entities:', entities);
        
        console.log('\n📊 Statistical Analysis Demo:');
        const data = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
        const stats = mlUtils.calculateStatistics(data);
        console.log('Statistics:', stats);
        
        console.log('\n🤖 Machine Learning Demo:');
        const xData = [1, 2, 3, 4, 5];
        const yData = [2, 4, 6, 8, 10];
        const regression = mlUtils.trainLinearRegression(xData, yData);
        console.log('Linear Regression:', regression);
        console.log('Prediction for x=6:', regression.predict(6));
    };
    
    demo().catch(console.error);
}
