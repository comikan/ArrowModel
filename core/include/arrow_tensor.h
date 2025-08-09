#ifndef ARROW_TENSOR_H
#define ARROW_TENSOR_H

#include <stdint.h>
#include <stdbool.h>

// Tensor structure
typedef struct arrow_tensor {
    float* data;                    // Tensor data (contiguous memory)
    int* shape;                     // Shape of each dimension
    int* strides;                   // Strides for each dimension
    int ndim;                       // Number of dimensions
    int size;                       // Total number of elements
    bool owns_data;                 // Whether this tensor owns its data
    char* name;                     // Optional tensor name
} arrow_tensor_t;

// Tensor creation and destruction
arrow_tensor_t* arrow_tensor_create(int* shape, int ndim);
arrow_tensor_t* arrow_tensor_create_from_data(float* data, int* shape, int ndim);
arrow_tensor_t* arrow_tensor_create_zeros(int* shape, int ndim);
arrow_tensor_t* arrow_tensor_create_ones(int* shape, int ndim);
arrow_tensor_t* arrow_tensor_create_random(int* shape, int ndim, float min, float max);
void arrow_tensor_destroy(arrow_tensor_t* tensor);

// Tensor properties
int arrow_tensor_get_size(const arrow_tensor_t* tensor);
int arrow_tensor_get_ndim(const arrow_tensor_t* tensor);
int* arrow_tensor_get_shape(const arrow_tensor_t* tensor);
bool arrow_tensor_is_contiguous(const arrow_tensor_t* tensor);

// Element access
float arrow_tensor_get(const arrow_tensor_t* tensor, int* indices);
arrow_error_t arrow_tensor_set(arrow_tensor_t* tensor, int* indices, float value);
float arrow_tensor_get_flat(const arrow_tensor_t* tensor, int index);
arrow_error_t arrow_tensor_set_flat(arrow_tensor_t* tensor, int index, float value);

// Tensor operations
arrow_error_t arrow_tensor_copy(const arrow_tensor_t* src, arrow_tensor_t* dst);
arrow_tensor_t* arrow_tensor_clone(const arrow_tensor_t* tensor);
arrow_error_t arrow_tensor_fill(arrow_tensor_t* tensor, float value);
arrow_error_t arrow_tensor_randomize(arrow_tensor_t* tensor, float min, float max);

// Arithmetic operations
arrow_error_t arrow_tensor_add(const arrow_tensor_t* a, const arrow_tensor_t* b, arrow_tensor_t* result);
arrow_error_t arrow_tensor_subtract(const arrow_tensor_t* a, const arrow_tensor_t* b, arrow_tensor_t* result);
arrow_error_t arrow_tensor_multiply(const arrow_tensor_t* a, const arrow_tensor_t* b, arrow_tensor_t* result);
arrow_error_t arrow_tensor_divide(const arrow_tensor_t* a, const arrow_tensor_t* b, arrow_tensor_t* result);
arrow_error_t arrow_tensor_multiply_scalar(const arrow_tensor_t* tensor, float scalar, arrow_tensor_t* result);

// Shape manipulation
arrow_error_t arrow_tensor_reshape(arrow_tensor_t* tensor, int* new_shape, int new_ndim);
arrow_error_t arrow_tensor_transpose(const arrow_tensor_t* tensor, int* axes, arrow_tensor_t* result);
arrow_error_t arrow_tensor_squeeze(const arrow_tensor_t* tensor, int axis, arrow_tensor_t* result);
arrow_error_t arrow_tensor_unsqueeze(const arrow_tensor_t* tensor, int axis, arrow_tensor_t* result);

// Reduction operations
arrow_error_t arrow_tensor_sum(const arrow_tensor_t* tensor, int axis, arrow_tensor_t* result);
arrow_error_t arrow_tensor_mean(const arrow_tensor_t* tensor, int axis, arrow_tensor_t* result);
arrow_error_t arrow_tensor_max(const arrow_tensor_t* tensor, int axis, arrow_tensor_t* result);
arrow_error_t arrow_tensor_min(const arrow_tensor_t* tensor, int axis, arrow_tensor_t* result);

// Advanced operations
arrow_error_t arrow_tensor_matmul(const arrow_tensor_t* a, const arrow_tensor_t* b, arrow_tensor_t* result);
arrow_error_t arrow_tensor_conv2d(const arrow_tensor_t* input, const arrow_tensor_t* kernel, 
                                 int stride, int padding, arrow_tensor_t* result);
arrow_error_t arrow_tensor_pool2d(const arrow_tensor_t* input, int pool_size, int stride, 
                                 const char* mode, arrow_tensor_t* result);

// Activation functions
arrow_error_t arrow_tensor_relu(const arrow_tensor_t* input, arrow_tensor_t* output);
arrow_error_t arrow_tensor_sigmoid(const arrow_tensor_t* input, arrow_tensor_t* output);
arrow_error_t arrow_tensor_tanh(const arrow_tensor_t* input, arrow_tensor_t* output);
arrow_error_t arrow_tensor_softmax(const arrow_tensor_t* input, int axis, arrow_tensor_t* output);

// Utility functions
bool arrow_tensor_equal(const arrow_tensor_t* a, const arrow_tensor_t* b, float tolerance);
void arrow_tensor_print(const arrow_tensor_t* tensor, const char* name);
arrow_error_t arrow_tensor_save(const arrow_tensor_t* tensor, const char* filename);
arrow_tensor_t* arrow_tensor_load(const char* filename);

// Broadcasting utilities
bool arrow_tensor_can_broadcast(const arrow_tensor_t* a, const arrow_tensor_t* b);
arrow_error_t arrow_tensor_broadcast_shapes(int* shape_a, int ndim_a, int* shape_b, int ndim_b, 
                                          int* result_shape, int* result_ndim);

#endif // ARROW_TENSOR_H
