#include "arrow_core.h"
#include <time.h>
#include <sys/time.h>

// Global state
static bool arrow_initialized = false;
static void (*error_handler)(arrow_error_t, const char*) = NULL;

// Version string
static char version_string[32];

// Default error handler
static void default_error_handler(arrow_error_t error, const char* message) {
    fprintf(stderr, "Arrow Error %d: %s\n", error, message);
}

arrow_error_t arrow_init(void) {
    if (arrow_initialized) {
        return ARROW_SUCCESS;
    }
    
    // Initialize random seed
    srand((unsigned int)time(NULL));
    
    // Set default error handler
    if (!error_handler) {
        error_handler = default_error_handler;
    }
    
    // Initialize profiling system
    arrow_profile_init();
    
    // Create version string
    snprintf(version_string, sizeof(version_string), "%d.%d.%d", 
             ARROW_VERSION_MAJOR, ARROW_VERSION_MINOR, ARROW_VERSION_PATCH);
    
    arrow_initialized = true;
    
    ARROW_LOG_INFO("Arrow Core initialized successfully (v%s)", version_string);
    return ARROW_SUCCESS;
}

void arrow_cleanup(void) {
    if (!arrow_initialized) {
        return;
    }
    
    // Cleanup profiling system
    arrow_profile_cleanup();
    
    arrow_initialized = false;
    ARROW_LOG_INFO("Arrow Core cleanup completed");
}

const char* arrow_get_version(void) {
    return version_string;
}

void arrow_print_info(void) {
    printf("Arrow AI Core Library\n");
    printf("Version: %s\n", arrow_get_version());
    printf("Built: %s %s\n", __DATE__, __TIME__);
    printf("Features:\n");
    printf("  - High-performance matrix operations\n");
    printf("  - Multi-dimensional tensor support\n");
    printf("  - Neural network layers\n");
    printf("  - SIMD optimizations\n");
    printf("  - Multi-threading support\n");
}

// Memory management with alignment
void* arrow_malloc(size_t size) {
    if (size == 0) {
        return NULL;
    }
    
    // Align to cache line boundary for better performance
    size_t aligned_size = (size + ARROW_CACHE_LINE_SIZE - 1) & ~(ARROW_CACHE_LINE_SIZE - 1);
    void* ptr = malloc(aligned_size);
    
    if (!ptr) {
        if (error_handler) {
            error_handler(ARROW_ERROR_MEMORY_ALLOCATION, "Failed to allocate memory");
        }
        return NULL;
    }
    
    return ptr;
}

void* arrow_calloc(size_t count, size_t size) {
    if (count == 0 || size == 0) {
        return NULL;
    }
    
    size_t total_size = count * size;
    void* ptr = arrow_malloc(total_size);
    
    if (ptr) {
        memset(ptr, 0, total_size);
    }
    
    return ptr;
}

void* arrow_realloc(void* ptr, size_t size) {
    if (size == 0) {
        arrow_free(ptr);
        return NULL;
    }
    
    if (!ptr) {
        return arrow_malloc(size);
    }
    
    void* new_ptr = realloc(ptr, size);
    if (!new_ptr) {
        if (error_handler) {
            error_handler(ARROW_ERROR_MEMORY_ALLOCATION, "Failed to reallocate memory");
        }
        return NULL;
    }
    
    return new_ptr;
}

void arrow_free(void* ptr) {
    if (ptr) {
        free(ptr);
    }
}

// Error handling
const char* arrow_error_string(arrow_error_t error) {
    switch (error) {
        case ARROW_SUCCESS:
            return "Success";
        case ARROW_ERROR_NULL_POINTER:
            return "Null pointer error";
        case ARROW_ERROR_INVALID_DIMENSIONS:
            return "Invalid dimensions";
        case ARROW_ERROR_MEMORY_ALLOCATION:
            return "Memory allocation failed";
        case ARROW_ERROR_INVALID_OPERATION:
            return "Invalid operation";
        case ARROW_ERROR_FILE_IO:
            return "File I/O error";
        case ARROW_ERROR_THREAD_CREATION:
            return "Thread creation failed";
        default:
            return "Unknown error";
    }
}

void arrow_set_error_handler(void (*handler)(arrow_error_t, const char*)) {
    error_handler = handler ? handler : default_error_handler;
}

// Threading utilities
arrow_error_t arrow_thread_pool_init(arrow_thread_pool_t* pool, int num_threads) {
    if (!pool || num_threads <= 0) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    pool->threads = arrow_calloc(num_threads, sizeof(pthread_t));
    if (!pool->threads) {
        return ARROW_ERROR_MEMORY_ALLOCATION;
    }
    
    pool->num_threads = num_threads;
    pool->initialized = true;
    
    return ARROW_SUCCESS;
}

void arrow_thread_pool_destroy(arrow_thread_pool_t* pool) {
    if (!pool || !pool->initialized) {
        return;
    }
    
    // Wait for all threads to complete
    for (int i = 0; i < pool->num_threads; i++) {
        if (pool->threads[i]) {
            pthread_join(pool->threads[i], NULL);
        }
    }
    
    arrow_free(pool->threads);
    pool->threads = NULL;
    pool->num_threads = 0;
    pool->initialized = false;
}

// Performance timing
void arrow_timer_start(arrow_timer_t* timer, const char* operation) {
    if (!timer) {
        return;
    }
    
    timer->operation = operation;
    timer->start_time = arrow_get_time();
}

double arrow_timer_end(arrow_timer_t* timer) {
    if (!timer) {
        return 0.0;
    }
    
    timer->end_time = arrow_get_time();
    double duration = timer->end_time - timer->start_time;
    
    if (timer->operation) {
        ARROW_LOG_DEBUG("Operation '%s' took %.6f seconds", timer->operation, duration);
    }
    
    return duration;
}
