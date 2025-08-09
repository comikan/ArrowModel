/**
 * @arrow/data-processor - Advanced data processing utilities
 * Main entry point for data processing operations
 */

import _ from 'lodash';
import csv from 'csv-parser';
import { Transform } from 'json2csv';
import moment from 'moment';
import axios from 'axios';
import cheerio from 'cheerio';
import sharp from 'sharp';
import fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import path from 'path';

class DataProcessor {
    constructor(options = {}) {
        this.options = {
            batchSize: 1000,
            timeout: 30000,
            retries: 3,
            ...options
        };
        this.stats = {
            processed: 0,
            errors: 0,
            startTime: null
        };
    }

    /**
     * Process CSV files with custom transformations
     */
    async processCSV(inputPath, outputPath, transformFn) {
        console.log(`📊 Processing CSV: ${inputPath}`);
        this.stats.startTime = Date.now();
        
        const results = [];
        const errors = [];

        return new Promise((resolve, reject) => {
            createReadStream(inputPath)
                .pipe(csv())
                .on('data', (row) => {
                    try {
                        const transformed = transformFn ? transformFn(row) : row;
                        results.push(transformed);
                        this.stats.processed++;
                    } catch (error) {
                        errors.push({ row, error: error.message });
                        this.stats.errors++;
                    }
                })
                .on('end', async () => {
                    try {
                        if (outputPath) {
                            const json2csvTransform = new Transform({
                                fields: Object.keys(results[0] || {})
                            });
                            
                            const output = createWriteStream(outputPath);
                            json2csvTransform.pipe(output);
                            
                            results.forEach(row => json2csvTransform.write(row));
                            json2csvTransform.end();
                        }
                        
                        const duration = Date.now() - this.stats.startTime;
                        console.log(`✅ CSV processing complete: ${this.stats.processed} rows in ${duration}ms`);
                        
                        resolve({
                            data: results,
                            errors,
                            stats: { ...this.stats, duration }
                        });
                    } catch (error) {
                        reject(error);
                    }
                })
                .on('error', reject);
        });
    }

    /**
     * Web scraping utilities
     */
    async scrapeWebData(urls, selector, options = {}) {
        console.log(`🕷️ Scraping ${urls.length} URLs`);
        const results = [];
        
        for (const url of urls) {
            try {
                const response = await axios.get(url, {
                    timeout: this.options.timeout,
                    ...options.axiosConfig
                });
                
                const $ = cheerio.load(response.data);
                const extracted = [];
                
                $(selector).each((i, element) => {
                    const text = $(element).text().trim();
                    const html = $(element).html();
                    const attrs = element.attribs;
                    
                    extracted.push({
                        text,
                        html,
                        attributes: attrs,
                        index: i
                    });
                });
                
                results.push({
                    url,
                    data: extracted,
                    timestamp: moment().toISOString()
                });
                
                this.stats.processed++;
                
                // Rate limiting
                if (options.delay) {
                    await this.delay(options.delay);
                }
                
            } catch (error) {
                console.error(`❌ Error scraping ${url}:`, error.message);
                this.stats.errors++;
                
                results.push({
                    url,
                    error: error.message,
                    timestamp: moment().toISOString()
                });
            }
        }
        
        return results;
    }

    /**
     * Image processing utilities
     */
    async processImages(inputDir, outputDir, operations = {}) {
        console.log(`🖼️ Processing images from ${inputDir}`);
        
        const files = await fs.readdir(inputDir);
        const imageFiles = files.filter(file => 
            /\.(jpg|jpeg|png|webp|gif|tiff)$/i.test(file)
        );
        
        const results = [];
        
        for (const file of imageFiles) {
            try {
                const inputPath = path.join(inputDir, file);
                const outputPath = path.join(outputDir, file);
                
                let processor = sharp(inputPath);
                
                // Apply operations
                if (operations.resize) {
                    processor = processor.resize(operations.resize.width, operations.resize.height);
                }
                
                if (operations.format) {
                    processor = processor.toFormat(operations.format);
                }
                
                if (operations.quality) {
                    processor = processor.jpeg({ quality: operations.quality });
                }
                
                if (operations.blur) {
                    processor = processor.blur(operations.blur);
                }
                
                if (operations.sharpen) {
                    processor = processor.sharpen();
                }
                
                const info = await processor.toFile(outputPath);
                
                results.push({
                    file,
                    inputPath,
                    outputPath,
                    info,
                    success: true
                });
                
                this.stats.processed++;
                
            } catch (error) {
                console.error(`❌ Error processing ${file}:`, error.message);
                this.stats.errors++;
                
                results.push({
                    file,
                    error: error.message,
                    success: false
                });
            }
        }
        
        return results;
    }

    /**
     * Text processing and NLP utilities
     */
    async processText(texts, operations = {}) {
        console.log(`📝 Processing ${texts.length} text documents`);
        
        const results = texts.map((text, index) => {
            try {
                let processed = text;
                
                // Clean text
                if (operations.clean) {
                    processed = processed
                        .replace(/\s+/g, ' ')
                        .replace(/[^\w\s.,!?-]/g, '')
                        .trim();
                }
                
                // Extract sentences
                const sentences = operations.sentences ? 
                    processed.split(/[.!?]+/).filter(s => s.trim().length > 0) : [];
                
                // Extract words
                const words = operations.words ? 
                    processed.toLowerCase().split(/\W+/).filter(w => w.length > 0) : [];
                
                // Word frequency
                const wordFreq = operations.frequency ? 
                    _.countBy(words) : {};
                
                // Statistics
                const stats = {
                    characters: processed.length,
                    words: words.length,
                    sentences: sentences.length,
                    avgWordsPerSentence: sentences.length > 0 ? words.length / sentences.length : 0
                };
                
                this.stats.processed++;
                
                return {
                    index,
                    original: text,
                    processed,
                    sentences,
                    words,
                    wordFreq,
                    stats,
                    success: true
                };
                
            } catch (error) {
                this.stats.errors++;
                return {
                    index,
                    original: text,
                    error: error.message,
                    success: false
                };
            }
        });
        
        return results;
    }

    /**
     * Data validation utilities
     */
    validateData(data, schema) {
        console.log(`🔍 Validating ${data.length} records`);
        
        const results = data.map((record, index) => {
            const errors = [];
            
            // Check required fields
            if (schema.required) {
                schema.required.forEach(field => {
                    if (!(field in record) || record[field] === null || record[field] === undefined) {
                        errors.push(`Missing required field: ${field}`);
                    }
                });
            }
            
            // Check data types
            if (schema.types) {
                Object.entries(schema.types).forEach(([field, expectedType]) => {
                    if (field in record) {
                        const actualType = typeof record[field];
                        if (actualType !== expectedType) {
                            errors.push(`Field ${field}: expected ${expectedType}, got ${actualType}`);
                        }
                    }
                });
            }
            
            // Check patterns
            if (schema.patterns) {
                Object.entries(schema.patterns).forEach(([field, pattern]) => {
                    if (field in record && typeof record[field] === 'string') {
                        if (!new RegExp(pattern).test(record[field])) {
                            errors.push(`Field ${field} does not match pattern: ${pattern}`);
                        }
                    }
                });
            }
            
            const isValid = errors.length === 0;
            if (isValid) this.stats.processed++;
            else this.stats.errors++;
            
            return {
                index,
                record,
                isValid,
                errors
            };
        });
        
        return results;
    }

    /**
     * Utility methods
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getStats() {
        return {
            ...this.stats,
            duration: this.stats.startTime ? Date.now() - this.stats.startTime : 0
        };
    }

    reset() {
        this.stats = {
            processed: 0,
            errors: 0,
            startTime: null
        };
    }
}

// Export for use as module
export default DataProcessor;

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
    const processor = new DataProcessor();
    
    console.log('🚀 Arrow Data Processor CLI');
    console.log('Available operations: csv, scrape, images, text, validate');
    
    // Example usage
    const demo = async () => {
        console.log('\n📊 Demo: Processing sample data...');
        
        // Text processing demo
        const sampleTexts = [
            "This is a sample text for processing. It contains multiple sentences!",
            "Another text document with different content. How exciting?",
            "The third document in our sample dataset. Very comprehensive."
        ];
        
        const textResults = await processor.processText(sampleTexts, {
            clean: true,
            sentences: true,
            words: true,
            frequency: true
        });
        
        console.log('Text processing results:', textResults.length, 'documents processed');
        console.log('Stats:', processor.getStats());
    };
    
    demo().catch(console.error);
}
