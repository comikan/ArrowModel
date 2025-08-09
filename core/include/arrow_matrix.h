#ifndef ARROW_MATRIX_H
#define ARROW_MATRIX_H

#include <stdint.h>
#include <stdbool.h>

// Matrix structure
typedef struct arrow_matrix {
    float* data;        // Matrix data (row-major order)
    int rows;           // Number of rows
    int cols;           // Number of columns
    int stride;         // Row stride for memory alignment
    bool owns_data;     // Whether this matrix owns its data
} arrow_matrix_t;

// Matrix creation and destruction
arrow_matrix_t* arrow_matrix_create(int rows, int cols);
arrow_matrix_t* arrow_matrix_create_from_data(float* data, int rows, int cols);
arrow_matrix_t* arrow_matrix_create_zeros(int rows, int cols);
arrow_matrix_t* arrow_matrix_create_ones(int rows, int cols);
arrow_matrix_t* arrow_matrix_create_identity(int size);
arrow_matrix_t* arrow_matrix_create_random(int rows, int cols, float min, float max);
void arrow_matrix_destroy(arrow_matrix_t* matrix);

// Matrix operations
arrow_error_t arrow_matrix_copy(const arrow_matrix_t* src, arrow_matrix_t* dst);
arrow_matrix_t* arrow_matrix_clone(const arrow_matrix_t* matrix);
arrow_error_t arrow_matrix_fill(arrow_matrix_t* matrix, float value);
arrow_error_t arrow_matrix_randomize(arrow_matrix_t* matrix, float min, float max);

// Element access
float arrow_matrix_get(const arrow_matrix_t* matrix, int row, int col);
arrow_error_t arrow_matrix_set(arrow_matrix_t* matrix, int row, int col, float value);
float* arrow_matrix_get_row(const arrow_matrix_t* matrix, int row);
float* arrow_matrix_get_col(const arrow_matrix_t* matrix, int col);

// Arithmetic operations
arrow_error_t arrow_matrix_add(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result);
arrow_error_t arrow_matrix_subtract(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result);
arrow_error_t arrow_matrix_multiply(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result);
arrow_error_t arrow_matrix_multiply_scalar(const arrow_matrix_t* matrix, float scalar, arrow_matrix_t* result);
arrow_error_t arrow_matrix_hadamard(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result);

// Advanced operations
arrow_error_t arrow_matrix_transpose(const arrow_matrix_t* matrix, arrow_matrix_t* result);
arrow_error_t arrow_matrix_inverse(const arrow_matrix_t* matrix, arrow_matrix_t* result);
float arrow_matrix_determinant(const arrow_matrix_t* matrix);
arrow_error_t arrow_matrix_eigenvalues(const arrow_matrix_t* matrix, float* eigenvalues);

// Statistical operations
float arrow_matrix_sum(const arrow_matrix_t* matrix);
float arrow_matrix_mean(const arrow_matrix_t* matrix);
float arrow_matrix_variance(const arrow_matrix_t* matrix);
float arrow_matrix_min(const arrow_matrix_t* matrix);
float arrow_matrix_max(const arrow_matrix_t* matrix);
arrow_error_t arrow_matrix_normalize(arrow_matrix_t* matrix);

// Utility functions
bool arrow_matrix_equal(const arrow_matrix_t* a, const arrow_matrix_t* b, float tolerance);
void arrow_matrix_print(const arrow_matrix_t* matrix, const char* name);
arrow_error_t arrow_matrix_save(const arrow_matrix_t* matrix, const char* filename);
arrow_matrix_t* arrow_matrix_load(const char* filename);

// SIMD optimized operations (if available)
#ifdef ARROW_USE_SIMD
arrow_error_t arrow_matrix_add_simd(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result);
arrow_error_t arrow_matrix_multiply_simd(const arrow_matrix_t* a, const arrow_matrix_t* b, arrow_matrix_t* result);
#endif

#endif // ARROW_MATRIX_H
