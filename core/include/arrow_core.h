#ifndef ARROW_CORE_H
#define ARROW_CORE_H

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>
#include <stdbool.h>
#include <pthread.h>

// Version information
#define ARROW_VERSION_MAJOR 1
#define ARROW_VERSION_MINOR 0
#define ARROW_VERSION_PATCH 0

// Configuration constants
#define ARROW_MAX_DIMENSIONS 4
#define ARROW_MAX_LAYERS 128
#define ARROW_MAX_NEURONS 4096
#define ARROW_CACHE_LINE_SIZE 64

// Error codes
typedef enum {
    ARROW_SUCCESS = 0,
    ARROW_ERROR_NULL_POINTER = -1,
    ARROW_ERROR_INVALID_DIMENSIONS = -2,
    ARROW_ERROR_MEMORY_ALLOCATION = -3,
    ARROW_ERROR_INVALID_OPERATION = -4,
    ARROW_ERROR_FILE_IO = -5,
    ARROW_ERROR_THREAD_CREATION = -6
} arrow_error_t;

// Activation functions
typedef enum {
    ARROW_ACTIVATION_LINEAR = 0,
    ARROW_ACTIVATION_SIGMOID,
    ARROW_ACTIVATION_TANH,
    ARROW_ACTIVATION_RELU,
    ARROW_ACTIVATION_LEAKY_RELU,
    ARROW_ACTIVATION_SOFTMAX,
    ARROW_ACTIVATION_SWISH
} arrow_activation_t;

// Forward declarations
typedef struct arrow_matrix arrow_matrix_t;
typedef struct arrow_tensor arrow_tensor_t;
typedef struct arrow_neural_layer arrow_neural_layer_t;
typedef struct arrow_neural_network arrow_neural_network_t;

// Include sub-headers
#include "arrow_matrix.h"
#include "arrow_tensor.h"
#include "arrow_neural.h"
#include "arrow_utils.h"

// Global initialization and cleanup
arrow_error_t arrow_init(void);
void arrow_cleanup(void);

// Version information
const char* arrow_get_version(void);
void arrow_print_info(void);

// Memory management
void* arrow_malloc(size_t size);
void* arrow_calloc(size_t count, size_t size);
void* arrow_realloc(void* ptr, size_t size);
void arrow_free(void* ptr);

// Error handling
const char* arrow_error_string(arrow_error_t error);
void arrow_set_error_handler(void (*handler)(arrow_error_t, const char*));

// Threading utilities
typedef struct {
    pthread_t* threads;
    int num_threads;
    bool initialized;
} arrow_thread_pool_t;

arrow_error_t arrow_thread_pool_init(arrow_thread_pool_t* pool, int num_threads);
void arrow_thread_pool_destroy(arrow_thread_pool_t* pool);

// Performance utilities
typedef struct {
    double start_time;
    double end_time;
    const char* operation;
} arrow_timer_t;

void arrow_timer_start(arrow_timer_t* timer, const char* operation);
double arrow_timer_end(arrow_timer_t* timer);

#endif // ARROW_CORE_H
