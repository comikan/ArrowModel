/**
 * @arrow/security-utils - Security utilities and encryption tools
 * Provides authentication, authorization, encryption, and security validation
 */

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import CryptoJS from 'crypto-js';
import NodeRSA from 'node-rsa';
import speakeasy from 'speakeasy';
import validator from 'validator';
import xss from 'xss';
import argon2 from 'argon2';
import crypto from 'crypto';

class SecurityUtils {
    constructor(options = {}) {
        this.config = {
            jwtSecret: process.env.JWT_SECRET || 'arrow-default-secret',
            jwtExpiry: '24h',
            bcryptRounds: 12,
            rsaKeySize: 2048,
            ...options
        };
        
        this.rsaKey = new NodeRSA({ b: this.config.rsaKeySize });
    }

    /**
     * Password Hashing and Verification
     */
    async hashPassword(password, rounds = this.config.bcryptRounds) {
        try {
            const salt = await bcrypt.genSalt(rounds);
            const hash = await bcrypt.hash(password, salt);
            return {
                success: true,
                hash,
                salt,
                rounds
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    async verifyPassword(password, hash) {
        try {
            const isValid = await bcrypt.compare(password, hash);
            return {
                success: true,
                isValid
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Argon2 Password Hashing (More Secure Alternative)
     */
    async hashPasswordArgon2(password, options = {}) {
        try {
            const config = {
                type: argon2.argon2id,
                memoryCost: 2 ** 16, // 64 MB
                timeCost: 3,
                parallelism: 1,
                ...options
            };
            
            const hash = await argon2.hash(password, config);
            return {
                success: true,
                hash,
                algorithm: 'argon2id'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    async verifyPasswordArgon2(password, hash) {
        try {
            const isValid = await argon2.verify(hash, password);
            return {
                success: true,
                isValid
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * JWT Token Management
     */
    generateJWT(payload, options = {}) {
        try {
            const config = {
                expiresIn: this.config.jwtExpiry,
                issuer: 'arrow-system',
                ...options
            };
            
            const token = jwt.sign(payload, this.config.jwtSecret, config);
            
            return {
                success: true,
                token,
                expiresIn: config.expiresIn
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    verifyJWT(token, options = {}) {
        try {
            const decoded = jwt.verify(token, this.config.jwtSecret, options);
            return {
                success: true,
                decoded,
                isValid: true
            };
        } catch (error) {
            return {
                success: false,
                error: error.message,
                isValid: false
            };
        }
    }

    refreshJWT(token) {
        const verification = this.verifyJWT(token, { ignoreExpiration: true });
        
        if (!verification.success) {
            return verification;
        }

        // Remove JWT specific claims
        const { iat, exp, ...payload } = verification.decoded;
        
        return this.generateJWT(payload);
    }

    /**
     * Symmetric Encryption (AES)
     */
    encryptAES(text, key) {
        try {
            const encrypted = CryptoJS.AES.encrypt(text, key).toString();
            return {
                success: true,
                encrypted,
                algorithm: 'AES'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    decryptAES(encryptedText, key) {
        try {
            const bytes = CryptoJS.AES.decrypt(encryptedText, key);
            const decrypted = bytes.toString(CryptoJS.enc.Utf8);
            
            if (!decrypted) {
                throw new Error('Invalid key or corrupted data');
            }
            
            return {
                success: true,
                decrypted,
                algorithm: 'AES'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Asymmetric Encryption (RSA)
     */
    generateRSAKeyPair(keySize = this.config.rsaKeySize) {
        try {
            const key = new NodeRSA({ b: keySize });
            
            return {
                success: true,
                publicKey: key.exportKey('public'),
                privateKey: key.exportKey('private'),
                keySize
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    encryptRSA(text, publicKey) {
        try {
            const key = new NodeRSA();
            key.importKey(publicKey, 'public');
            
            const encrypted = key.encrypt(text, 'base64');
            
            return {
                success: true,
                encrypted,
                algorithm: 'RSA'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    decryptRSA(encryptedText, privateKey) {
        try {
            const key = new NodeRSA();
            key.importKey(privateKey, 'private');
            
            const decrypted = key.decrypt(encryptedText, 'utf8');
            
            return {
                success: true,
                decrypted,
                algorithm: 'RSA'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Digital Signatures
     */
    signData(data, privateKey) {
        try {
            const key = new NodeRSA();
            key.importKey(privateKey, 'private');
            
            const signature = key.sign(data, 'base64');
            
            return {
                success: true,
                signature,
                data,
                algorithm: 'RSA-SHA256'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    verifySignature(data, signature, publicKey) {
        try {
            const key = new NodeRSA();
            key.importKey(publicKey, 'public');
            
            const isValid = key.verify(data, signature, 'utf8', 'base64');
            
            return {
                success: true,
                isValid,
                algorithm: 'RSA-SHA256'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Two-Factor Authentication (TOTP)
     */
    generateTOTPSecret(name = 'Arrow System', issuer = 'Arrow AI') {
        try {
            const secret = speakeasy.generateSecret({
                name: `${issuer} (${name})`,
                issuer,
                length: 32
            });
            
            return {
                success: true,
                secret: secret.base32,
                qrCodeUrl: secret.otpauth_url,
                backupCodes: this.generateBackupCodes()
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    verifyTOTP(token, secret, window = 2) {
        try {
            const verified = speakeasy.totp.verify({
                secret,
                encoding: 'base32',
                token,
                window
            });
            
            return {
                success: true,
                isValid: verified,
                window
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    generateBackupCodes(count = 10) {
        const codes = [];
        for (let i = 0; i < count; i++) {
            codes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
        }
        return codes;
    }

    /**
     * Input Validation and Sanitization
     */
    validateInput(input, rules = {}) {
        const errors = [];
        const sanitized = {};

        for (const [field, value] of Object.entries(input)) {
            const fieldRules = rules[field] || {};
            let processedValue = value;

            // Required field check
            if (fieldRules.required && (!value || value.toString().trim() === '')) {
                errors.push(`${field} is required`);
                continue;
            }

            // Type validation
            if (fieldRules.type) {
                switch (fieldRules.type) {
                    case 'email':
                        if (!validator.isEmail(value)) {
                            errors.push(`${field} must be a valid email`);
                        }
                        break;
                    case 'url':
                        if (!validator.isURL(value)) {
                            errors.push(`${field} must be a valid URL`);
                        }
                        break;
                    case 'number':
                        if (!validator.isNumeric(value.toString())) {
                            errors.push(`${field} must be a number`);
                        }
                        break;
                    case 'uuid':
                        if (!validator.isUUID(value)) {
                            errors.push(`${field} must be a valid UUID`);
                        }
                        break;
                }
            }

            // Length validation
            if (fieldRules.minLength && value.length < fieldRules.minLength) {
                errors.push(`${field} must be at least ${fieldRules.minLength} characters`);
            }
            if (fieldRules.maxLength && value.length > fieldRules.maxLength) {
                errors.push(`${field} must be no more than ${fieldRules.maxLength} characters`);
            }

            // Pattern validation
            if (fieldRules.pattern && !new RegExp(fieldRules.pattern).test(value)) {
                errors.push(`${field} format is invalid`);
            }

            // Sanitization
            if (fieldRules.sanitize) {
                if (fieldRules.sanitize.includes('xss')) {
                    processedValue = xss(processedValue);
                }
                if (fieldRules.sanitize.includes('trim')) {
                    processedValue = processedValue.toString().trim();
                }
                if (fieldRules.sanitize.includes('escape')) {
                    processedValue = validator.escape(processedValue);
                }
            }

            sanitized[field] = processedValue;
        }

        return {
            isValid: errors.length === 0,
            errors,
            sanitized
        };
    }

    /**
     * Security Headers and CSRF Protection
     */
    generateCSRFToken() {
        return crypto.randomBytes(32).toString('hex');
    }

    verifyCSRFToken(token, sessionToken) {
        return crypto.timingSafeEqual(
            Buffer.from(token, 'hex'),
            Buffer.from(sessionToken, 'hex')
        );
    }

    getSecurityHeaders() {
        return {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'X-XSS-Protection': '1; mode=block',
            'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
            'Content-Security-Policy': "default-src 'self'",
            'Referrer-Policy': 'strict-origin-when-cross-origin'
        };
    }

    /**
     * Rate Limiting Utilities
     */
    createRateLimiter(windowMs = 15 * 60 * 1000, max = 100) {
        const requests = new Map();

        return {
            check: (identifier) => {
                const now = Date.now();
                const windowStart = now - windowMs;

                // Clean old entries
                for (const [key, timestamps] of requests.entries()) {
                    const validTimestamps = timestamps.filter(t => t > windowStart);
                    if (validTimestamps.length === 0) {
                        requests.delete(key);
                    } else {
                        requests.set(key, validTimestamps);
                    }
                }

                // Check current identifier
                const userRequests = requests.get(identifier) || [];
                const validRequests = userRequests.filter(t => t > windowStart);

                if (validRequests.length >= max) {
                    return {
                        allowed: false,
                        remaining: 0,
                        resetTime: Math.min(...validRequests) + windowMs
                    };
                }

                // Add current request
                validRequests.push(now);
                requests.set(identifier, validRequests);

                return {
                    allowed: true,
                    remaining: max - validRequests.length,
                    resetTime: now + windowMs
                };
            },
            reset: (identifier) => {
                requests.delete(identifier);
            }
        };
    }

    /**
     * Secure Random Generation
     */
    generateSecureRandom(length = 32, format = 'hex') {
        const bytes = crypto.randomBytes(length);
        
        switch (format) {
            case 'hex':
                return bytes.toString('hex');
            case 'base64':
                return bytes.toString('base64');
            case 'base64url':
                return bytes.toString('base64url');
            default:
                return bytes;
        }
    }

    generateAPIKey(prefix = 'arrow', length = 32) {
        const randomPart = this.generateSecureRandom(length, 'hex');
        return `${prefix}_${randomPart}`;
    }

    /**
     * Hash Functions
     */
    hashSHA256(data) {
        return crypto.createHash('sha256').update(data).digest('hex');
    }

    hashSHA512(data) {
        return crypto.createHash('sha512').update(data).digest('hex');
    }

    hashMD5(data) {
        return crypto.createHash('md5').update(data).digest('hex');
    }

    /**
     * HMAC Functions
     */
    generateHMAC(data, key, algorithm = 'sha256') {
        return crypto.createHmac(algorithm, key).update(data).digest('hex');
    }

    verifyHMAC(data, key, signature, algorithm = 'sha256') {
        const expectedSignature = this.generateHMAC(data, key, algorithm);
        return crypto.timingSafeEqual(
            Buffer.from(signature, 'hex'),
            Buffer.from(expectedSignature, 'hex')
        );
    }

    /**
     * Utility Methods
     */
    constantTimeCompare(a, b) {
        if (a.length !== b.length) {
            return false;
        }
        
        return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
    }

    generateNonce(length = 16) {
        return this.generateSecureRandom(length, 'base64url');
    }

    isPasswordStrong(password) {
        const minLength = 8;
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasNumbers = /\d/.test(password);
        const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

        const score = [
            password.length >= minLength,
            hasUpperCase,
            hasLowerCase,
            hasNumbers,
            hasSpecialChar
        ].filter(Boolean).length;

        return {
            isStrong: score >= 4,
            score,
            requirements: {
                minLength: password.length >= minLength,
                hasUpperCase,
                hasLowerCase,
                hasNumbers,
                hasSpecialChar
            }
        };
    }
}

// Export for use as module
export default SecurityUtils;

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
    const security = new SecurityUtils();
    
    console.log('🔒 Arrow Security Utils CLI');
    
    const demo = async () => {
        console.log('\n🔐 Password Hashing Demo:');
        const password = 'MySecurePassword123!';
        
        const hashed = await security.hashPassword(password);
        console.log('Hashed:', hashed.success ? 'Success' : hashed.error);
        
        if (hashed.success) {
            const verified = await security.verifyPassword(password, hashed.hash);
            console.log('Verification:', verified.isValid ? 'Valid' : 'Invalid');
        }
        
        console.log('\n🔑 JWT Demo:');
        const payload = { userId: 123, role: 'admin' };
        const token = security.generateJWT(payload);
        console.log('Token generated:', token.success);
        
        if (token.success) {
            const verified = security.verifyJWT(token.token);
            console.log('Token verified:', verified.success);
        }
        
        console.log('\n🔒 Encryption Demo:');
        const text = 'Sensitive data to encrypt';
        const key = 'my-secret-key';
        
        const encrypted = security.encryptAES(text, key);
        console.log('Encrypted:', encrypted.success);
        
        if (encrypted.success) {
            const decrypted = security.decryptAES(encrypted.encrypted, key);
            console.log('Decrypted:', decrypted.success ? decrypted.decrypted : decrypted.error);
        }
        
        console.log('\n🛡️ Input Validation Demo:');
        const input = {
            email: 'user@example.com',
            password: 'weak',
            age: '25'
        };
        
        const rules = {
            email: { required: true, type: 'email' },
            password: { required: true, minLength: 8 },
            age: { required: true, type: 'number' }
        };
        
        const validation = security.validateInput(input, rules);
        console.log('Validation:', validation.isValid ? 'Valid' : validation.errors);
        
        console.log('\n🔐 Password Strength Demo:');
        const strength = security.isPasswordStrong(password);
        console.log('Password strength:', strength);
    };
    
    demo().catch(console.error);
}
