/**
 * @arrow/monitoring - System monitoring and performance tracking
 * Provides comprehensive monitoring, metrics collection, and alerting
 */

import client from 'prom-client';
import winston from 'winston';
import cron from 'node-cron';
import si from 'systeminformation';
import pidusage from 'pidusage';
import express from 'express';
import { Server } from 'socket.io';
import { createServer } from 'http';
import chalk from 'chalk';
import Table from 'cli-table3';

class ArrowMonitoring {
    constructor(options = {}) {
        this.config = {
            metricsPort: 9090,
            dashboardPort: 3001,
            collectInterval: 5000,
            alertThresholds: {
                cpu: 80,
                memory: 85,
                disk: 90,
                responseTime: 5000
            },
            ...options
        };

        this.metrics = this.initializeMetrics();
        this.logger = this.initializeLogger();
        this.alerts = [];
        this.systemStats = {};
        this.isMonitoring = false;

        this.setupDashboard();
    }

    initializeMetrics() {
        // Create a Registry
        const register = new client.Registry();

        // Add default metrics
        client.collectDefaultMetrics({ register });

        // Custom metrics
        const metrics = {
            httpRequests: new client.Counter({
                name: 'arrow_http_requests_total',
                help: 'Total number of HTTP requests',
                labelNames: ['method', 'route', 'status_code']
            }),

            httpDuration: new client.Histogram({
                name: 'arrow_http_request_duration_seconds',
                help: 'Duration of HTTP requests in seconds',
                labelNames: ['method', 'route'],
                buckets: [0.1, 0.5, 1, 2, 5, 10]
            }),

            modelInferences: new client.Counter({
                name: 'arrow_model_inferences_total',
                help: 'Total number of model inferences',
                labelNames: ['model_id', 'status']
            }),

            modelInferenceDuration: new client.Histogram({
                name: 'arrow_model_inference_duration_seconds',
                help: 'Duration of model inferences in seconds',
                labelNames: ['model_id'],
                buckets: [0.1, 0.5, 1, 2, 5, 10, 30]
            }),

            systemCPU: new client.Gauge({
                name: 'arrow_system_cpu_usage_percent',
                help: 'System CPU usage percentage'
            }),

            systemMemory: new client.Gauge({
                name: 'arrow_system_memory_usage_percent',
                help: 'System memory usage percentage'
            }),

            systemDisk: new client.Gauge({
                name: 'arrow_system_disk_usage_percent',
                help: 'System disk usage percentage'
            }),

            activeConnections: new client.Gauge({
                name: 'arrow_active_connections',
                help: 'Number of active connections'
            }),

            queueSize: new client.Gauge({
                name: 'arrow_queue_size',
                help: 'Size of processing queue',
                labelNames: ['queue_type']
            })
        };

        // Register all metrics
        Object.values(metrics).forEach(metric => register.register(metric));
        metrics.register = register;

        return metrics;
    }

    initializeLogger() {
        return winston.createLogger({
            level: 'info',
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.errors({ stack: true }),
                winston.format.json()
            ),
            defaultMeta: { service: 'arrow-monitoring' },
            transports: [
                new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
                new winston.transports.File({ filename: 'logs/combined.log' }),
                new winston.transports.Console({
                    format: winston.format.combine(
                        winston.format.colorize(),
                        winston.format.simple()
                    )
                })
            ]
        });
    }

    setupDashboard() {
        this.app = express();
        this.server = createServer(this.app);
        this.io = new Server(this.server, {
            cors: {
                origin: "*",
                methods: ["GET", "POST"]
            }
        });

        // Metrics endpoint
        this.app.get('/metrics', async (req, res) => {
            res.set('Content-Type', this.metrics.register.contentType);
            res.end(await this.metrics.register.metrics());
        });

        // Health endpoint
        this.app.get('/health', (req, res) => {
            res.json({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                monitoring: this.isMonitoring
            });
        });

        // System stats endpoint
        this.app.get('/stats', (req, res) => {
            res.json(this.systemStats);
        });

        // Alerts endpoint
        this.app.get('/alerts', (req, res) => {
            res.json(this.alerts.slice(-100)); // Last 100 alerts
        });

        // WebSocket for real-time updates
        this.io.on('connection', (socket) => {
            this.logger.info('Dashboard client connected');
            
            socket.emit('initial-stats', this.systemStats);
            socket.emit('alerts', this.alerts.slice(-10));

            socket.on('disconnect', () => {
                this.logger.info('Dashboard client disconnected');
            });
        });
    }

    async startMonitoring() {
        if (this.isMonitoring) {
            this.logger.warn('Monitoring already started');
            return;
        }

        this.logger.info('🚀 Starting Arrow monitoring system...');
        this.isMonitoring = true;

        // Start metrics server
        this.server.listen(this.config.dashboardPort, () => {
            this.logger.info(`📊 Monitoring dashboard: http://localhost:${this.config.dashboardPort}`);
            this.logger.info(`📈 Metrics endpoint: http://localhost:${this.config.dashboardPort}/metrics`);
        });

        // Schedule system metrics collection
        cron.schedule('*/5 * * * * *', () => {
            this.collectSystemMetrics();
        });

        // Schedule cleanup tasks
        cron.schedule('0 0 * * *', () => {
            this.cleanupOldAlerts();
        });

        // Initial collection
        await this.collectSystemMetrics();
        
        this.logger.info('✅ Monitoring system started successfully');
    }

    async collectSystemMetrics() {
        try {
            // CPU Information
            const cpuLoad = await si.currentLoad();
            this.metrics.systemCPU.set(cpuLoad.currentLoad);

            // Memory Information
            const memory = await si.mem();
            const memoryUsage = ((memory.used / memory.total) * 100);
            this.metrics.systemMemory.set(memoryUsage);

            // Disk Information
            const disks = await si.fsSize();
            if (disks.length > 0) {
                const primaryDisk = disks[0];
                const diskUsage = ((primaryDisk.used / primaryDisk.size) * 100);
                this.metrics.systemDisk.set(diskUsage);
            }

            // Network Information
            const networkStats = await si.networkStats();
            
            // Process Information
            const processes = await si.processes();
            
            // Update system stats
            this.systemStats = {
                timestamp: new Date().toISOString(),
                cpu: {
                    usage: Math.round(cpuLoad.currentLoad * 100) / 100,
                    cores: cpuLoad.cpus.length,
                    loadAvg: cpuLoad.avgLoad
                },
                memory: {
                    total: Math.round(memory.total / 1024 / 1024 / 1024 * 100) / 100, // GB
                    used: Math.round(memory.used / 1024 / 1024 / 1024 * 100) / 100, // GB
                    free: Math.round(memory.free / 1024 / 1024 / 1024 * 100) / 100, // GB
                    usage: Math.round(memoryUsage * 100) / 100
                },
                disk: disks.map(disk => ({
                    filesystem: disk.fs,
                    size: Math.round(disk.size / 1024 / 1024 / 1024 * 100) / 100, // GB
                    used: Math.round(disk.used / 1024 / 1024 / 1024 * 100) / 100, // GB
                    available: Math.round(disk.available / 1024 / 1024 / 1024 * 100) / 100, // GB
                    usage: Math.round((disk.used / disk.size) * 100 * 100) / 100
                })),
                network: networkStats.map(net => ({
                    iface: net.iface,
                    rx_bytes: net.rx_bytes,
                    tx_bytes: net.tx_bytes,
                    rx_sec: net.rx_sec,
                    tx_sec: net.tx_sec
                })),
                processes: {
                    total: processes.all,
                    running: processes.running,
                    blocked: processes.blocked,
                    sleeping: processes.sleeping
                },
                uptime: process.uptime()
            };

            // Check for alerts
            this.checkAlerts();

            // Emit to connected clients
            this.io.emit('stats-update', this.systemStats);

        } catch (error) {
            this.logger.error('Error collecting system metrics:', error);
        }
    }

    checkAlerts() {
        const { cpu, memory, disk } = this.systemStats;
        const thresholds = this.config.alertThresholds;

        // CPU Alert
        if (cpu.usage > thresholds.cpu) {
            this.createAlert('high_cpu', `High CPU usage: ${cpu.usage.toFixed(2)}%`, 'warning');
        }

        // Memory Alert
        if (memory.usage > thresholds.memory) {
            this.createAlert('high_memory', `High memory usage: ${memory.usage.toFixed(2)}%`, 'warning');
        }

        // Disk Alerts
        disk.forEach((diskInfo, index) => {
            if (diskInfo.usage > thresholds.disk) {
                this.createAlert('high_disk', `High disk usage on ${diskInfo.filesystem}: ${diskInfo.usage.toFixed(2)}%`, 'critical');
            }
        });
    }

    createAlert(type, message, severity = 'info') {
        const alert = {
            id: Date.now().toString(),
            type,
            message,
            severity,
            timestamp: new Date().toISOString(),
            acknowledged: false
        };

        this.alerts.push(alert);
        this.logger.warn(`🚨 Alert: ${message}`);
        
        // Emit to connected clients
        this.io.emit('new-alert', alert);

        return alert;
    }

    acknowledgeAlert(alertId) {
        const alert = this.alerts.find(a => a.id === alertId);
        if (alert) {
            alert.acknowledged = true;
            alert.acknowledgedAt = new Date().toISOString();
            this.logger.info(`✅ Alert acknowledged: ${alert.message}`);
            return true;
        }
        return false;
    }

    cleanupOldAlerts() {
        const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
        const initialCount = this.alerts.length;
        
        this.alerts = this.alerts.filter(alert => {
            const alertTime = new Date(alert.timestamp).getTime();
            return alertTime > oneDayAgo || !alert.acknowledged;
        });

        const cleaned = initialCount - this.alerts.length;
        if (cleaned > 0) {
            this.logger.info(`🧹 Cleaned up ${cleaned} old alerts`);
        }
    }

    // Middleware for Express apps
    createMiddleware() {
        return (req, res, next) => {
            const start = Date.now();
            
            // Increment request counter
            this.metrics.httpRequests.inc({
                method: req.method,
                route: req.route?.path || req.path,
                status_code: res.statusCode
            });

            // Track response time
            res.on('finish', () => {
                const duration = (Date.now() - start) / 1000;
                this.metrics.httpDuration.observe({
                    method: req.method,
                    route: req.route?.path || req.path
                }, duration);
            });

            next();
        };
    }

    // Model monitoring methods
    trackModelInference(modelId, duration, success = true) {
        this.metrics.modelInferences.inc({
            model_id: modelId,
            status: success ? 'success' : 'error'
        });

        this.metrics.modelInferenceDuration.observe({
            model_id: modelId
        }, duration / 1000); // Convert to seconds
    }

    updateQueueSize(queueType, size) {
        this.metrics.queueSize.set({ queue_type: queueType }, size);
    }

    updateActiveConnections(count) {
        this.metrics.activeConnections.set(count);
    }

    // Display methods
    displayStats() {
        if (!this.systemStats.cpu) {
            console.log(chalk.yellow('⏳ No stats available yet...'));
            return;
        }

        const table = new Table({
            head: ['Metric', 'Value', 'Status'],
            colWidths: [20, 15, 10]
        });

        const { cpu, memory, disk } = this.systemStats;
        const thresholds = this.config.alertThresholds;

        // CPU
        const cpuStatus = cpu.usage > thresholds.cpu ? chalk.red('HIGH') : chalk.green('OK');
        table.push(['CPU Usage', `${cpu.usage.toFixed(2)}%`, cpuStatus]);

        // Memory
        const memStatus = memory.usage > thresholds.memory ? chalk.red('HIGH') : chalk.green('OK');
        table.push(['Memory Usage', `${memory.usage.toFixed(2)}%`, memStatus]);

        // Disk (primary)
        if (disk.length > 0) {
            const diskStatus = disk[0].usage > thresholds.disk ? chalk.red('HIGH') : chalk.green('OK');
            table.push(['Disk Usage', `${disk[0].usage.toFixed(2)}%`, diskStatus]);
        }

        // Uptime
        const uptimeHours = Math.floor(this.systemStats.uptime / 3600);
        const uptimeMinutes = Math.floor((this.systemStats.uptime % 3600) / 60);
        table.push(['Uptime', `${uptimeHours}h ${uptimeMinutes}m`, chalk.green('OK')]);

        console.log('\n📊 Arrow System Stats:');
        console.log(table.toString());

        // Recent alerts
        const recentAlerts = this.alerts.slice(-5);
        if (recentAlerts.length > 0) {
            console.log('\n🚨 Recent Alerts:');
            recentAlerts.forEach(alert => {
                const color = alert.severity === 'critical' ? chalk.red : 
                             alert.severity === 'warning' ? chalk.yellow : chalk.blue;
                console.log(color(`  • ${alert.message} (${alert.timestamp})`));
            });
        }
    }

    async stopMonitoring() {
        this.logger.info('🛑 Stopping monitoring system...');
        this.isMonitoring = false;
        
        if (this.server) {
            this.server.close();
        }
        
        this.logger.info('✅ Monitoring system stopped');
    }

    getMetrics() {
        return this.metrics;
    }

    getStats() {
        return this.systemStats;
    }

    getAlerts() {
        return this.alerts;
    }
}

// Export for use as module
export default ArrowMonitoring;

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
    const monitoring = new ArrowMonitoring();
    
    console.log('📊 Arrow Monitoring CLI');
    
    const startMonitoring = async () => {
        await monitoring.startMonitoring();
        
        // Display stats every 10 seconds
        setInterval(() => {
            console.clear();
            monitoring.displayStats();
        }, 10000);
        
        // Handle graceful shutdown
        process.on('SIGINT', async () => {
            console.log('\n🛑 Shutting down monitoring...');
            await monitoring.stopMonitoring();
            process.exit(0);
        });
    };
    
    startMonitoring().catch(console.error);
}
