#include "arrow_core.h"
#include <string.h>
#include <assert.h>

// Matrix creation and destruction
arrow_matrix_t* arrow_matrix_create(int rows, int cols) {
    if (rows <= 0 || cols <= 0) {
        return NULL;
    }
    
    arrow_matrix_t* matrix = arrow_malloc(sizeof(arrow_matrix_t));
    if (!matrix) {
        return NULL;
    }
    
    // Align stride to cache line boundary
    int stride = (cols * sizeof(float) + ARROW_CACHE_LINE_SIZE - 1) / sizeof(float);
    stride = (stride + ARROW_CACHE_LINE_SIZE/sizeof(float) - 1) & ~(ARROW_CACHE_LINE_SIZE/sizeof(float) - 1);
    
    matrix->data = arrow_calloc(rows * stride, sizeof(float));
    if (!matrix->data) {
        arrow_free(matrix);
        return NULL;
    }
    
    matrix->rows = rows;
    matrix->cols = cols;
    matrix->stride = stride;
    matrix->owns_data = true;
    
    return matrix;
}

arrow_matrix_t* arrow_matrix_create_from_data(float* data, int rows, int cols) {
    if (!data || rows <= 0 || cols <= 0) {
        return NULL;
    }
    
    arrow_matrix_t* matrix = arrow_malloc(sizeof(arrow_matrix_t));
    if (!matrix) {
        return NULL;
    }
    
    matrix->data = data;
    matrix->rows = rows;
    matrix->cols = cols;
    matrix->stride = cols;
    matrix->owns_data = false;
    
    return matrix;
}

arrow_matrix_t* arrow_matrix_create_zeros(int rows, int cols) {
    arrow_matrix_t* matrix = arrow_matrix_create(rows, cols);
    if (matrix) {
        arrow_matrix_fill(matrix, 0.0f);
    }
    return matrix;
}

arrow_matrix_t* arrow_matrix_create_ones(int rows, int cols) {
    arrow_matrix_t* matrix = arrow_matrix_create(rows, cols);
    if (matrix) {
        arrow_matrix_fill(matrix, 1.0f);
    }
    return matrix;
}

arrow_matrix_t* arrow_matrix_create_identity(int size) {
    arrow_matrix_t* matrix = arrow_matrix_create_zeros(size, size);
    if (matrix) {
        for (int i = 0; i < size; i++) {
            arrow_matrix_set(matrix, i, i, 1.0f);
        }
    }
    return matrix;
}

arrow_matrix_t* arrow_matrix_create_random(int rows, int cols, float min, float max) {
    arrow_matrix_t* matrix = arrow_matrix_create(rows, cols);
    if (matrix) {
        arrow_matrix_randomize(matrix, min, max);
    }
    return matrix;
}

void arrow_matrix_destroy(arrow_matrix_t* matrix) {
    if (!matrix) {
        return;
    }
    
    if (matrix->owns_data && matrix->data) {
        arrow_free(matrix->data);
    }
    
    arrow_free(matrix);
}

// Matrix operations
arrow_error_t arrow_matrix_copy(const arrow_matrix_t* src, arrow_matrix_t* dst) {
    if (!src || !dst) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (src->rows != dst->rows || src->cols != dst->cols) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    for (int i = 0; i < src->rows; i++) {
        memcpy(dst->data + i * dst->stride, 
               src->data + i * src->stride, 
               src->cols * sizeof(float));
    }
    
    return ARROW_SUCCESS;
}

arrow_matrix_t* arrow_matrix_clone(const arrow_matrix_t* matrix) {
    if (!matrix) {
        return NULL;
    }
    
    arrow_matrix_t* clone = arrow_matrix_create(matrix->rows, matrix->cols);
    if (clone) {
        arrow_matrix_copy(matrix, clone);
    }
    
    return clone;
}

arrow_error_t arrow_matrix_fill(arrow_matrix_t* matrix, float value) {
    if (!matrix) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    for (int i = 0; i < matrix->rows; i++) {
        for (int j = 0; j < matrix->cols; j++) {
            matrix->data[i * matrix->stride + j] = value;
        }
    }
    
    return ARROW_SUCCESS;
}

arrow_error_t arrow_matrix_randomize(arrow_matrix_t* matrix, float min, float max) {
    if (!matrix) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    for (int i = 0; i < matrix->rows; i++) {
        for (int j = 0; j < matrix->cols; j++) {
            float random_val = arrow_random_uniform(min, max);
            matrix->data[i * matrix->stride + j] = random_val;
        }
    }
    
    return ARROW_SUCCESS;
}

// Element access
float arrow_matrix_get(const arrow_matrix_t* matrix, int row, int col) {
    if (!matrix || row < 0 || row >= matrix->rows || col < 0 || col >= matrix->cols) {
        return 0.0f;
    }
    
    return matrix->data[row * matrix->stride + col];
}

arrow_error_t arrow_matrix_set(arrow_matrix_t* matrix, int row, int col, float value) {
    if (!matrix) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (row < 0 || row >= matrix->rows || col < 0 || col >= matrix->cols) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    matrix->data[row * matrix->stride + col] = value;
    return ARROW_SUCCESS;
}

float* arrow_matrix_get_row(const arrow_matrix_t* matrix, int row) {
    if (!matrix || row < 0 || row >= matrix->rows) {
        return NULL;
    }
    
    return matrix->data + row * matrix->stride;
}

// Arithmetic operations
arrow_error_t arrow_matrix_add(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result) {
    if (!a || !b || !result) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (a->rows != b->rows || a->cols != b->cols || 
        a->rows != result->rows || a->cols != result->cols) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    ARROW_PROFILE_START("matrix_add");
    
    for (int i = 0; i < a->rows; i++) {
        for (int j = 0; j < a->cols; j++) {
            float val_a = arrow_matrix_get(a, i, j);
            float val_b = arrow_matrix_get(b, i, j);
            arrow_matrix_set(result, i, j, val_a + val_b);
        }
    }
    
    ARROW_PROFILE_END();
    return ARROW_SUCCESS;
}

arrow_error_t arrow_matrix_subtract(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result) {
    if (!a || !b || !result) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (a->rows != b->rows || a->cols != b->cols || 
        a->rows != result->rows || a->cols != result->cols) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    for (int i = 0; i < a->rows; i++) {
        for (int j = 0; j < a->cols; j++) {
            float val_a = arrow_matrix_get(a, i, j);
            float val_b = arrow_matrix_get(b, i, j);
            arrow_matrix_set(result, i, j, val_a - val_b);
        }
    }
    
    return ARROW_SUCCESS;
}

arrow_error_t arrow_matrix_multiply(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result) {
    if (!a || !b || !result) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (a->cols != b->rows || result->rows != a->rows || result->cols != b->cols) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    ARROW_PROFILE_START("matrix_multiply");
    
    // Initialize result to zero
    arrow_matrix_fill(result, 0.0f);
    
    // Standard matrix multiplication
    for (int i = 0; i < a->rows; i++) {
        for (int k = 0; k < a->cols; k++) {
            float a_ik = arrow_matrix_get(a, i, k);
            for (int j = 0; j < b->cols; j++) {
                float b_kj = arrow_matrix_get(b, k, j);
                float current = arrow_matrix_get(result, i, j);
                arrow_matrix_set(result, i, j, current + a_ik * b_kj);
            }
        }
    }
    
    ARROW_PROFILE_END();
    return ARROW_SUCCESS;
}

arrow_error_t arrow_matrix_multiply_scalar(const arrow_matrix_t* matrix, float scalar, arrow_matrix_t* result) {
    if (!matrix || !result) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (matrix->rows != result->rows || matrix->cols != result->cols) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    for (int i = 0; i < matrix->rows; i++) {
        for (int j = 0; j < matrix->cols; j++) {
            float val = arrow_matrix_get(matrix, i, j);
            arrow_matrix_set(result, i, j, val * scalar);
        }
    }
    
    return ARROW_SUCCESS;
}

arrow_error_t arrow_matrix_hadamard(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result) {
    if (!a || !b || !result) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (a->rows != b->rows || a->cols != b->cols || 
        a->rows != result->rows || a->cols != result->cols) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    for (int i = 0; i < a->rows; i++) {
        for (int j = 0; j < a->cols; j++) {
            float val_a = arrow_matrix_get(a, i, j);
            float val_b = arrow_matrix_get(b, i, j);
            arrow_matrix_set(result, i, j, val_a * val_b);
        }
    }
    
    return ARROW_SUCCESS;
}

// Advanced operations
arrow_error_t arrow_matrix_transpose(const arrow_matrix_t* matrix, arrow_matrix_t* result) {
    if (!matrix || !result) {
        return ARROW_ERROR_NULL_POINTER;
    }
    
    if (matrix->rows != result->cols || matrix->cols != result->rows) {
        return ARROW_ERROR_INVALID_DIMENSIONS;
    }
    
    for (int i = 0; i < matrix->rows; i++) {
        for (int j = 0; j < matrix->cols; j++) {
            float val = arrow_matrix_get(matrix, i, j);
            arrow_matrix_set(result, j, i, val);
        }
    }
    
    return ARROW_SUCCESS;
}

// Statistical operations
float arrow_matrix_sum(const arrow_matrix_t* matrix) {
    if (!matrix) {
        return 0.0f;
    }
    
    float sum = 0.0f;
    for (int i = 0; i < matrix->rows; i++) {
        for (int j = 0; j < matrix->cols; j++) {
            sum += arrow_matrix_get(matrix, i, j);
        }
    }
    
    return sum;
}

float arrow_matrix_mean(const arrow_matrix_t* matrix) {
    if (!matrix || matrix->rows == 0 || matrix->cols == 0) {
        return 0.0f;
    }
    
    float sum = arrow_matrix_sum(matrix);
    return sum / (matrix->rows * matrix->cols);
}

float arrow_matrix_min(const arrow_matrix_t* matrix) {
    if (!matrix || matrix->rows == 0 || matrix->cols == 0) {
        return 0.0f;
    }
    
    float min_val = arrow_matrix_get(matrix, 0, 0);
    for (int i = 0; i < matrix->rows; i++) {
        for (int j = 0; j < matrix->cols; j++) {
            float val = arrow_matrix_get(matrix, i, j);
            if (val < min_val) {
                min_val = val;
            }
        }
    }
    
    return min_val;
}

float arrow_matrix_max(const arrow_matrix_t* matrix) {
    if (!matrix || matrix->rows == 0 || matrix->cols == 0) {
        return 0.0f;
    }
    
    float max_val = arrow_matrix_get(matrix, 0, 0);
    for (int i = 0; i < matrix->rows; i++) {
        for (int j = 0; j < matrix->cols; j++) {
            float val = arrow_matrix_get(matrix, i, j);
            if (val > max_val) {
                max_val = val;
            }
        }
    }
    
    return max_val;
}

// Utility functions
bool arrow_matrix_equal(const arrow_matrix_t* a, const arrow_matrix_t* b, float tolerance) {
    if (!a || !b) {
        return false;
    }
    
    if (a->rows != b->rows || a->cols != b->cols) {
        return false;
    }
    
    for (int i = 0; i < a->rows; i++) {
        for (int j = 0; j < a->cols; j++) {
            float val_a = arrow_matrix_get(a, i, j);
            float val_b = arrow_matrix_get(b, i, j);
            if (fabsf(val_a - val_b) > tolerance) {
                return false;
            }
        }
    }
    
    return true;
}

void arrow_matrix_print(const arrow_matrix_t* matrix, const char* name) {
    if (!matrix) {
        printf("Matrix %s: NULL\n", name ? name : "");
        return;
    }
    
    printf("Matrix %s (%dx%d):\n", name ? name : "", matrix->rows, matrix->cols);
    
    for (int i = 0; i < matrix->rows; i++) {
        printf("  [");
        for (int j = 0; j < matrix->cols; j++) {
            printf("%8.4f", arrow_matrix_get(matrix, i, j));
            if (j < matrix->cols - 1) {
                printf(", ");
            }
        }
        printf("]\n");
    }
    printf("\n");
}
