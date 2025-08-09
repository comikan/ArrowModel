/**
 * @arrow/api-client - Arrow API client for external integrations
 * Provides unified interface for various AI and data services
 */

import axios from 'axios';
import WebSocket from 'ws';
import fetch from 'node-fetch';
import FormData from 'form-data';
import qs from 'qs';
import jwt from 'jsonwebtoken';
import CryptoJS from 'crypto-js';
import retry from 'retry';

class ArrowAPIClient {
    constructor(config = {}) {
        this.config = {
            baseURL: 'http://localhost:8080/api',
            timeout: 30000,
            retries: 3,
            retryDelay: 1000,
            ...config
        };
        
        this.axios = axios.create({
            baseURL: this.config.baseURL,
            timeout: this.config.timeout,
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': 'Arrow-API-Client/1.0.0'
            }
        });
        
        this.setupInterceptors();
    }

    setupInterceptors() {
        // Request interceptor
        this.axios.interceptors.request.use(
            (config) => {
                console.log(`🔄 ${config.method?.toUpperCase()} ${config.url}`);
                return config;
            },
            (error) => {
                console.error('❌ Request error:', error.message);
                return Promise.reject(error);
            }
        );

        // Response interceptor
        this.axios.interceptors.response.use(
            (response) => {
                console.log(`✅ ${response.status} ${response.config.url}`);
                return response;
            },
            (error) => {
                console.error(`❌ ${error.response?.status || 'Network'} ${error.config?.url}`);
                return Promise.reject(error);
            }
        );
    }

    /**
     * Arrow System API Methods
     */
    async getSystemStatus() {
        try {
            const response = await this.axios.get('/status');
            return response.data;
        } catch (error) {
            throw new Error(`Failed to get system status: ${error.message}`);
        }
    }

    async healthCheck() {
        try {
            const response = await this.axios.get('/health');
            return response.data;
        } catch (error) {
            throw new Error(`Health check failed: ${error.message}`);
        }
    }

    /**
     * Model Management
     */
    async listModels() {
        try {
            const response = await this.axios.get('/models');
            return response.data;
        } catch (error) {
            throw new Error(`Failed to list models: ${error.message}`);
        }
    }

    async createModel(modelData) {
        try {
            const response = await this.axios.post('/models', modelData);
            return response.data;
        } catch (error) {
            throw new Error(`Failed to create model: ${error.message}`);
        }
    }

    async processModelRequest(modelId, input, parameters = {}) {
        try {
            const response = await this.axios.post('/models/process', {
                model_id: modelId,
                input,
                parameters
            });
            return response.data;
        } catch (error) {
            throw new Error(`Failed to process model request: ${error.message}`);
        }
    }

    /**
     * Dataset Management
     */
    async listDatasets() {
        try {
            const response = await this.axios.get('/datasets');
            return response.data;
        } catch (error) {
            throw new Error(`Failed to list datasets: ${error.message}`);
        }
    }

    async createDataset(datasetData) {
        try {
            const response = await this.axios.post('/datasets', datasetData);
            return response.data;
        } catch (error) {
            throw new Error(`Failed to create dataset: ${error.message}`);
        }
    }

    /**
     * External AI Service Integrations
     */
    async callOpenAI(prompt, options = {}) {
        const config = {
            model: 'gpt-3.5-turbo',
            temperature: 0.7,
            max_tokens: 1000,
            ...options
        };

        try {
            const response = await axios.post('https://api.openai.com/v1/chat/completions', {
                model: config.model,
                messages: [{ role: 'user', content: prompt }],
                temperature: config.temperature,
                max_tokens: config.max_tokens
            }, {
                headers: {
                    'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            });

            return {
                success: true,
                data: response.data.choices[0].message.content,
                usage: response.data.usage
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    async callHuggingFace(model, inputs, options = {}) {
        try {
            const response = await axios.post(
                `https://api-inference.huggingface.co/models/${model}`,
                { inputs, ...options },
                {
                    headers: {
                        'Authorization': `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            return {
                success: true,
                data: response.data
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * WebSocket Connection for Real-time Updates
     */
    connectWebSocket(endpoint = '/ws') {
        return new Promise((resolve, reject) => {
            const wsUrl = this.config.baseURL.replace('http', 'ws') + endpoint;
            const ws = new WebSocket(wsUrl);

            ws.on('open', () => {
                console.log('🔌 WebSocket connected');
                resolve(ws);
            });

            ws.on('error', (error) => {
                console.error('❌ WebSocket error:', error);
                reject(error);
            });

            ws.on('message', (data) => {
                try {
                    const message = JSON.parse(data);
                    console.log('📨 WebSocket message:', message);
                } catch (error) {
                    console.log('📨 WebSocket raw message:', data.toString());
                }
            });

            ws.on('close', () => {
                console.log('🔌 WebSocket disconnected');
            });
        });
    }

    /**
     * File Upload Utilities
     */
    async uploadFile(filePath, endpoint = '/upload') {
        try {
            const form = new FormData();
            form.append('file', filePath);

            const response = await axios.post(
                this.config.baseURL + endpoint,
                form,
                {
                    headers: {
                        ...form.getHeaders(),
                        'Content-Type': 'multipart/form-data'
                    }
                }
            );

            return response.data;
        } catch (error) {
            throw new Error(`File upload failed: ${error.message}`);
        }
    }

    /**
     * Batch Operations with Retry Logic
     */
    async batchProcess(items, processFn, options = {}) {
        const config = {
            batchSize: 10,
            concurrency: 3,
            retries: this.config.retries,
            ...options
        };

        const results = [];
        const errors = [];

        // Process in batches
        for (let i = 0; i < items.length; i += config.batchSize) {
            const batch = items.slice(i, i + config.batchSize);
            
            const batchPromises = batch.map(async (item, index) => {
                const operation = retry.operation({
                    retries: config.retries,
                    minTimeout: this.config.retryDelay
                });

                return new Promise((resolve) => {
                    operation.attempt(async (currentAttempt) => {
                        try {
                            const result = await processFn(item, i + index);
                            results.push({ index: i + index, result, success: true });
                            resolve();
                        } catch (error) {
                            if (operation.retry(error)) {
                                console.log(`🔄 Retry ${currentAttempt} for item ${i + index}`);
                                return;
                            }
                            
                            errors.push({ 
                                index: i + index, 
                                item, 
                                error: error.message 
                            });
                            resolve();
                        }
                    });
                });
            });

            // Wait for batch to complete with concurrency limit
            const chunks = [];
            for (let j = 0; j < batchPromises.length; j += config.concurrency) {
                chunks.push(batchPromises.slice(j, j + config.concurrency));
            }

            for (const chunk of chunks) {
                await Promise.all(chunk);
            }

            console.log(`📊 Processed batch ${Math.floor(i / config.batchSize) + 1}/${Math.ceil(items.length / config.batchSize)}`);
        }

        return {
            results: results.sort((a, b) => a.index - b.index),
            errors,
            stats: {
                total: items.length,
                successful: results.length,
                failed: errors.length,
                successRate: (results.length / items.length) * 100
            }
        };
    }

    /**
     * Authentication Utilities
     */
    generateJWT(payload, secret, options = {}) {
        return jwt.sign(payload, secret, {
            expiresIn: '1h',
            ...options
        });
    }

    verifyJWT(token, secret) {
        try {
            return jwt.verify(token, secret);
        } catch (error) {
            throw new Error(`JWT verification failed: ${error.message}`);
        }
    }

    /**
     * Encryption Utilities
     */
    encrypt(text, key) {
        return CryptoJS.AES.encrypt(text, key).toString();
    }

    decrypt(ciphertext, key) {
        const bytes = CryptoJS.AES.decrypt(ciphertext, key);
        return bytes.toString(CryptoJS.enc.Utf8);
    }

    /**
     * Utility Methods
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    formatResponse(success, data = null, error = null) {
        return {
            success,
            data,
            error,
            timestamp: new Date().toISOString()
        };
    }
}

// Export for use as module
export default ArrowAPIClient;

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
    const client = new ArrowAPIClient();
    
    console.log('🚀 Arrow API Client CLI');
    
    const demo = async () => {
        try {
            console.log('\n🔍 Checking system health...');
            const health = await client.healthCheck();
            console.log('Health:', health);

            console.log('\n📊 Getting system status...');
            const status = await client.getSystemStatus();
            console.log('Status:', status);

            console.log('\n🧠 Listing models...');
            const models = await client.listModels();
            console.log('Models:', models);

        } catch (error) {
            console.error('❌ Demo failed:', error.message);
        }
    };
    
    demo();
}
