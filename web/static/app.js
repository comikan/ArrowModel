// Arrow AI Management System - Frontend JavaScript

class ArrowApp {
    constructor() {
        this.apiBase = '/api';
        this.currentSection = 'dashboard';
        this.models = [];
        this.datasets = [];
        this.rules = [];
        this.systemStatus = null;
        
        this.init();
    }
    
    async init() {
        this.setupEventListeners();
        this.showLoading();
        
        try {
            await this.checkSystemHealth();
            await this.loadInitialData();
            this.updateUI();
            this.startPeriodicUpdates();
        } catch (error) {
            console.error('Failed to initialize app:', error);
            this.showError('Failed to connect to Arrow backend');
        } finally {
            this.hideLoading();
        }
    }
    
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                this.switchSection(section);
            });
        });
        
        // Modal controls
        document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
            btn.addEventListener('click', () => this.closeModal());
        });
        
        document.getElementById('modalOverlay').addEventListener('click', (e) => {
            if (e.target.id === 'modalOverlay') {
                this.closeModal();
            }
        });
        
        // Add buttons
        document.getElementById('addModelBtn')?.addEventListener('click', () => {
            this.showModal('addModelModal');
        });
        
        document.getElementById('addDatasetBtn')?.addEventListener('click', () => {
            this.showAddDatasetModal();
        });
        
        document.getElementById('addRuleBtn')?.addEventListener('click', () => {
            this.showAddRuleModal();
        });
        
        // Forms
        document.getElementById('addModelForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAddModel(e.target);
        });
        
        document.getElementById('testSubmit')?.addEventListener('click', () => {
            this.handleTestModel();
        });
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeModal();
            }
        });
    }
    
    async checkSystemHealth() {
        try {
            const response = await fetch(`${this.apiBase}/health`);
            const data = await response.json();
            
            if (data.success) {
                this.updateStatusIndicator('online', 'Connected');
            } else {
                throw new Error('Health check failed');
            }
        } catch (error) {
            this.updateStatusIndicator('offline', 'Disconnected');
            throw error;
        }
    }
    
    async loadInitialData() {
        const [statusResponse, modelsResponse, datasetsResponse] = await Promise.all([
            fetch(`${this.apiBase}/status`),
            fetch(`${this.apiBase}/models`),
            fetch(`${this.apiBase}/datasets`)
        ]);
        
        const [statusData, modelsData, datasetsData] = await Promise.all([
            statusResponse.json(),
            modelsResponse.json(),
            datasetsResponse.json()
        ]);
        
        if (statusData.success) this.systemStatus = statusData.data;
        if (modelsData.success) this.models = modelsData.data || [];
        if (datasetsData.success) this.datasets = datasetsData.data || [];
        
        // Simulate rules data (since backend doesn't have rules endpoint yet)
        this.rules = [
            { rule_id: 'input_validation', rule_type: 'validation', enabled: true },
            { rule_id: 'content_safety', rule_type: 'content_filtering', enabled: true },
            { rule_id: 'rate_limiting', rule_type: 'rate_limiting', enabled: true }
        ];
    }
    
    updateUI() {
        this.updateDashboardStats();
        this.updateModelsGrid();
        this.updateDatasetsGrid();
        this.updateRulesGrid();
        this.updateTestModelSelect();
    }
    
    updateDashboardStats() {
        const modelsCount = document.getElementById('modelsCount');
        const datasetsCount = document.getElementById('datasetsCount');
        const rulesCount = document.getElementById('rulesCount');
        const uptime = document.getElementById('uptime');
        
        if (modelsCount) modelsCount.textContent = this.models.length;
        if (datasetsCount) datasetsCount.textContent = this.datasets.length;
        if (rulesCount) rulesCount.textContent = this.rules.filter(r => r.enabled).length;
        if (uptime) uptime.textContent = this.formatUptime(this.systemStatus?.uptime_seconds || 0);
        
        // Animate stat cards
        document.querySelectorAll('.stat-card').forEach((card, index) => {
            card.style.animationDelay = `${index * 0.1}s`;
            card.classList.add('animate-in');
        });
    }
    
    updateModelsGrid() {
        const grid = document.getElementById('modelsGrid');
        if (!grid) return;
        
        if (this.models.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-brain"></i>
                    <h3>No Models Yet</h3>
                    <p>Add your first AI model to get started</p>
                    <button class="btn btn-primary" onclick="app.showModal('addModelModal')">
                        <i class="fas fa-plus"></i>
                        Add Model
                    </button>
                </div>
            `;
            return;
        }
        
        grid.innerHTML = this.models.map(model => `
            <div class="card model-card" data-model-id="${model.model_id}">
                <div class="card-header">
                    <h3>
                        <i class="fas fa-brain"></i>
                        ${model.model_id}
                    </h3>
                    <div class="card-status ${model.enabled ? 'enabled' : 'disabled'}">
                        <i class="fas fa-circle"></i>
                        ${model.enabled ? 'Active' : 'Inactive'}
                    </div>
                </div>
                <div class="card-content">
                    <div class="card-info">
                        <span class="info-label">Type:</span>
                        <span class="info-value">${model.model_type}</span>
                    </div>
                    <div class="card-info">
                        <span class="info-label">Path:</span>
                        <span class="info-value">${model.model_path}</span>
                    </div>
                    <div class="card-info">
                        <span class="info-label">Created:</span>
                        <span class="info-value">${this.formatDate(model.created_at)}</span>
                    </div>
                </div>
                <div class="card-actions">
                    <button class="btn btn-secondary btn-sm" onclick="app.testModel('${model.model_id}')">
                        <i class="fas fa-play"></i>
                        Test
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="app.editModel('${model.model_id}')">
                        <i class="fas fa-edit"></i>
                        Edit
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="app.deleteModel('${model.model_id}')">
                        <i class="fas fa-trash"></i>
                        Delete
                    </button>
                </div>
            </div>
        `).join('');
    }
    
    updateDatasetsGrid() {
        const grid = document.getElementById('datasetsGrid');
        if (!grid) return;
        
        if (this.datasets.length === 0) {
            grid.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-database"></i>
                    <h3>No Datasets Yet</h3>
                    <p>Add your first dataset to get started</p>
                    <button class="btn btn-primary" onclick="app.showAddDatasetModal()">
                        <i class="fas fa-plus"></i>
                        Add Dataset
                    </button>
                </div>
            `;
            return;
        }
        
        grid.innerHTML = this.datasets.map(dataset => `
            <div class="card dataset-card" data-dataset-id="${dataset.dataset_id}">
                <div class="card-header">
                    <h3>
                        <i class="fas fa-database"></i>
                        ${dataset.dataset_id}
                    </h3>
                </div>
                <div class="card-content">
                    <div class="card-info">
                        <span class="info-label">Source:</span>
                        <span class="info-value">${dataset.source}</span>
                    </div>
                    <div class="card-info">
                        <span class="info-label">Rows:</span>
                        <span class="info-value">${dataset.num_rows || 0}</span>
                    </div>
                    <div class="card-info">
                        <span class="info-label">Columns:</span>
                        <span class="info-value">${dataset.columns?.length || 0}</span>
                    </div>
                </div>
                <div class="card-actions">
                    <button class="btn btn-secondary btn-sm" onclick="app.viewDataset('${dataset.dataset_id}')">
                        <i class="fas fa-eye"></i>
                        View
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="app.editDataset('${dataset.dataset_id}')">
                        <i class="fas fa-edit"></i>
                        Edit
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="app.deleteDataset('${dataset.dataset_id}')">
                        <i class="fas fa-trash"></i>
                        Delete
                    </button>
                </div>
            </div>
        `).join('');
    }
    
    updateRulesGrid() {
        const grid = document.getElementById('rulesGrid');
        if (!grid) return;
        
        grid.innerHTML = this.rules.map(rule => `
            <div class="card rule-card" data-rule-id="${rule.rule_id}">
                <div class="card-header">
                    <h3>
                        <i class="fas fa-shield-alt"></i>
                        ${rule.rule_id}
                    </h3>
                    <div class="card-status ${rule.enabled ? 'enabled' : 'disabled'}">
                        <i class="fas fa-circle"></i>
                        ${rule.enabled ? 'Active' : 'Inactive'}
                    </div>
                </div>
                <div class="card-content">
                    <div class="card-info">
                        <span class="info-label">Type:</span>
                        <span class="info-value">${rule.rule_type}</span>
                    </div>
                    <div class="card-info">
                        <span class="info-label">Priority:</span>
                        <span class="info-value">${rule.priority || 0}</span>
                    </div>
                </div>
                <div class="card-actions">
                    <button class="btn btn-secondary btn-sm" onclick="app.toggleRule('${rule.rule_id}')">
                        <i class="fas fa-power-off"></i>
                        ${rule.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button class="btn btn-secondary btn-sm" onclick="app.editRule('${rule.rule_id}')">
                        <i class="fas fa-edit"></i>
                        Edit
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="app.deleteRule('${rule.rule_id}')">
                        <i class="fas fa-trash"></i>
                        Delete
                    </button>
                </div>
            </div>
        `).join('');
    }
    
    updateTestModelSelect() {
        const select = document.getElementById('testModelSelect');
        if (!select) return;
        
        select.innerHTML = '<option value="">Select a model...</option>' +
            this.models.filter(m => m.enabled).map(model => 
                `<option value="${model.model_id}">${model.model_id}</option>`
            ).join('');
    }
    
    switchSection(section) {
        // Update navigation
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.toggle('active', link.dataset.section === section);
        });
        
        // Update content sections
        document.querySelectorAll('.content-section').forEach(sec => {
            sec.classList.toggle('active', sec.id === section);
        });
        
        this.currentSection = section;
    }
    
    showModal(modalId) {
        const overlay = document.getElementById('modalOverlay');
        const modal = document.getElementById(modalId);
        
        if (overlay && modal) {
            overlay.classList.add('active');
            modal.style.display = 'block';
        }
    }
    
    closeModal() {
        const overlay = document.getElementById('modalOverlay');
        overlay.classList.remove('active');
        
        // Reset forms
        document.querySelectorAll('form').forEach(form => form.reset());
    }
    
    showLoading() {
        document.getElementById('loadingSpinner').classList.add('active');
    }
    
    hideLoading() {
        document.getElementById('loadingSpinner').classList.remove('active');
    }
    
    updateStatusIndicator(status, text) {
        const indicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        
        if (indicator && statusText) {
            indicator.className = `status-indicator ${status}`;
            statusText.textContent = text;
        }
    }
    
    async handleAddModel(form) {
        const formData = new FormData(form);
        const modelData = {
            model_id: formData.get('model_id'),
            model_type: formData.get('model_type'),
            model_path: formData.get('model_path'),
            config: {}
        };
        
        this.showLoading();
        
        try {
            const response = await fetch(`${this.apiBase}/models`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(modelData)
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.models.push(data.data);
                this.updateUI();
                this.closeModal();
                this.showSuccess('Model added successfully!');
            } else {
                this.showError(data.error || 'Failed to add model');
            }
        } catch (error) {
            this.showError('Failed to add model: ' + error.message);
        } finally {
            this.hideLoading();
        }
    }
    
    async handleTestModel() {
        const modelSelect = document.getElementById('testModelSelect');
        const testInput = document.getElementById('testInput');
        const testResult = document.getElementById('testResult');
        
        const modelId = modelSelect.value;
        const input = testInput.value.trim();
        
        if (!modelId || !input) {
            this.showError('Please select a model and enter test input');
            return;
        }
        
        this.showLoading();
        
        try {
            const response = await fetch(`${this.apiBase}/models/process`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    model_id: modelId,
                    input: input
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                testResult.innerHTML = `
                    <h4><i class="fas fa-check-circle"></i> Test Result</h4>
                    <div class="result-content">
                        <strong>Model:</strong> ${data.data.model_id}<br>
                        <strong>Status:</strong> ${data.data.status}<br>
                        <strong>Processing Time:</strong> ${data.data.processing_time_ms}ms<br>
                        <strong>Output:</strong><br>
                        <pre>${JSON.stringify(data.data.output, null, 2)}</pre>
                    </div>
                `;
                testResult.classList.add('show');
            } else {
                this.showError(data.error || 'Test failed');
            }
        } catch (error) {
            this.showError('Test failed: ' + error.message);
        } finally {
            this.hideLoading();
        }
    }
    
    showSuccess(message) {
        this.showNotification(message, 'success');
    }
    
    showError(message) {
        this.showNotification(message, 'error');
    }
    
    showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
            <span>${message}</span>
            <button class="notification-close"><i class="fas fa-times"></i></button>
        `;
        
        document.body.appendChild(notification);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 5000);
        
        // Manual close
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.remove();
        });
        
        // Animate in
        setTimeout(() => notification.classList.add('show'), 100);
    }
    
    formatDate(dateString) {
        if (!dateString) return 'Unknown';
        return new Date(dateString).toLocaleDateString();
    }
    
    formatUptime(seconds) {
        if (seconds < 60) return `${seconds}s`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
        return `${Math.floor(seconds / 86400)}d`;
    }
    
    startPeriodicUpdates() {
        // Update system status every 30 seconds
        setInterval(async () => {
            try {
                await this.checkSystemHealth();
                const response = await fetch(`${this.apiBase}/status`);
                const data = await response.json();
                if (data.success) {
                    this.systemStatus = data.data;
                    this.updateDashboardStats();
                }
            } catch (error) {
                console.warn('Periodic update failed:', error);
            }
        }, 30000);
    }
    
    // Placeholder methods for future implementation
    showAddDatasetModal() {
        this.showNotification('Dataset management coming soon!', 'info');
    }
    
    showAddRuleModal() {
        this.showNotification('Rule management coming soon!', 'info');
    }
    
    testModel(modelId) {
        document.getElementById('testModelSelect').value = modelId;
        this.switchSection('dashboard');
    }
    
    editModel(modelId) {
        this.showNotification('Model editing coming soon!', 'info');
    }
    
    deleteModel(modelId) {
        if (confirm('Are you sure you want to delete this model?')) {
            this.showNotification('Model deletion coming soon!', 'info');
        }
    }
    
    viewDataset(datasetId) {
        this.showNotification('Dataset viewing coming soon!', 'info');
    }
    
    editDataset(datasetId) {
        this.showNotification('Dataset editing coming soon!', 'info');
    }
    
    deleteDataset(datasetId) {
        if (confirm('Are you sure you want to delete this dataset?')) {
            this.showNotification('Dataset deletion coming soon!', 'info');
        }
    }
    
    toggleRule(ruleId) {
        this.showNotification('Rule toggling coming soon!', 'info');
    }
    
    editRule(ruleId) {
        this.showNotification('Rule editing coming soon!', 'info');
    }
    
    deleteRule(ruleId) {
        if (confirm('Are you sure you want to delete this rule?')) {
            this.showNotification('Rule deletion coming soon!', 'info');
        }
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ArrowApp();
});

// Add notification styles dynamically
const notificationStyles = `
    .notification {
        position: fixed;
        top: 100px;
        right: 20px;
        background: var(--card-bg);
        border: 1px solid var(--border-color);
        border-radius: 0.5rem;
        padding: 1rem;
        display: flex;
        align-items: center;
        gap: 0.75rem;
        max-width: 400px;
        transform: translateX(100%);
        transition: transform 0.3s ease;
        z-index: 4000;
        box-shadow: var(--shadow-lg);
    }
    
    .notification.show {
        transform: translateX(0);
    }
    
    .notification-success {
        border-left: 4px solid var(--success-color);
    }
    
    .notification-error {
        border-left: 4px solid var(--danger-color);
    }
    
    .notification-info {
        border-left: 4px solid var(--primary-color);
    }
    
    .notification i {
        font-size: 1.25rem;
    }
    
    .notification-success i {
        color: var(--success-color);
    }
    
    .notification-error i {
        color: var(--danger-color);
    }
    
    .notification-info i {
        color: var(--primary-color);
    }
    
    .notification-close {
        background: none;
        border: none;
        color: var(--text-secondary);
        cursor: pointer;
        padding: 0.25rem;
        margin-left: auto;
    }
    
    .notification-close:hover {
        color: var(--text-primary);
    }
    
    .empty-state {
        text-align: center;
        padding: 3rem;
        color: var(--text-secondary);
        grid-column: 1 / -1;
    }
    
    .empty-state i {
        font-size: 4rem;
        margin-bottom: 1rem;
        opacity: 0.5;
    }
    
    .empty-state h3 {
        margin-bottom: 0.5rem;
        color: var(--text-primary);
    }
    
    .empty-state p {
        margin-bottom: 1.5rem;
    }
    
    .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1rem;
    }
    
    .card-status {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.875rem;
        padding: 0.25rem 0.75rem;
        border-radius: 1rem;
        background: var(--hover-bg);
    }
    
    .card-status.enabled i {
        color: var(--success-color);
    }
    
    .card-status.disabled i {
        color: var(--danger-color);
    }
    
    .card-info {
        display: flex;
        justify-content: space-between;
        margin-bottom: 0.5rem;
        font-size: 0.875rem;
    }
    
    .info-label {
        color: var(--text-secondary);
    }
    
    .info-value {
        font-weight: 500;
    }
    
    .card-actions {
        display: flex;
        gap: 0.5rem;
        margin-top: 1rem;
        flex-wrap: wrap;
    }
    
    .btn-sm {
        padding: 0.5rem 0.75rem;
        font-size: 0.875rem;
    }
    
    .btn-danger {
        background: var(--danger-color);
        color: white;
    }
    
    .btn-danger:hover {
        background: #dc2626;
        transform: translateY(-2px);
    }
`;

// Inject styles
const styleSheet = document.createElement('style');
styleSheet.textContent = notificationStyles;
document.head.appendChild(styleSheet);
