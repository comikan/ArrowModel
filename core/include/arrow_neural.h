#ifndef ARROW_NEURAL_H
#define ARROW_NEURAL_H

#include <stdint.h>
#include <stdbool.h>

// Forward declarations
typedef struct arrow_matrix arrow_matrix_t;
typedef struct arrow_tensor arrow_tensor_t;

// Neural layer types
typedef enum {
    ARROW_LAYER_DENSE = 0,
    ARROW_LAYER_CONV2D,
    ARROW_LAYER_POOL2D,
    ARROW_LAYER_DROPOUT,
    ARROW_LAYER_BATCH_NORM,
    ARROW_LAYER_LSTM,
    ARROW_LAYER_GRU
} arrow_layer_type_t;

// Neural layer structure
typedef struct arrow_neural_layer {
    arrow_layer_type_t type;        // Layer type
    int input_size;                 // Input dimension
    int output_size;                // Output dimension
    arrow_activation_t activation;  // Activation function
    
    // Layer parameters
    arrow_matrix_t* weights;        // Weight matrix
    arrow_matrix_t* biases;         // Bias vector
    arrow_matrix_t* weight_grads;   // Weight gradients
    arrow_matrix_t* bias_grads;     // Bias gradients
    
    // Layer state
    arrow_matrix_t* last_input;     // Last input (for backprop)
    arrow_matrix_t* last_output;    // Last output
    arrow_matrix_t* last_activation; // Last activation
    
    // Layer-specific parameters
    union {
        struct {
            float dropout_rate;
            bool training_mode;
        } dropout;
        
        struct {
            int kernel_size;
            int stride;
            int padding;
            int channels_in;
            int channels_out;
        } conv2d;
        
        struct {
            int pool_size;
            int stride;
            char mode[16]; // "max" or "avg"
        } pool2d;
        
        struct {
            float momentum;
            float epsilon;
            arrow_matrix_t* running_mean;
            arrow_matrix_t* running_var;
        } batch_norm;
    } params;
    
    char name[64];                  // Layer name
} arrow_neural_layer_t;

// Neural network structure
typedef struct arrow_neural_network {
    arrow_neural_layer_t** layers;  // Array of layers
    int num_layers;                 // Number of layers
    int capacity;                   // Layer array capacity
    
    // Training parameters
    float learning_rate;            // Learning rate
    float momentum;                 // Momentum coefficient
    float weight_decay;             // Weight decay (L2 regularization)
    
    // Optimizer state
    arrow_matrix_t** velocity;      // Momentum velocity for each layer
    arrow_matrix_t** adam_m;        // Adam first moment
    arrow_matrix_t** adam_v;        // Adam second moment
    int adam_t;                     // Adam time step
    
    // Network state
    bool training_mode;             // Training vs inference mode
    float last_loss;                // Last computed loss
    int epoch;                      // Current epoch
    
    char name[64];                  // Network name
} arrow_neural_network_t;

// Layer creation and destruction
arrow_neural_layer_t* arrow_layer_create_dense(int input_size, int output_size, arrow_activation_t activation);
arrow_neural_layer_t* arrow_layer_create_conv2d(int channels_in, int channels_out, int kernel_size, int stride, int padding);
arrow_neural_layer_t* arrow_layer_create_pool2d(int pool_size, int stride, const char* mode);
arrow_neural_layer_t* arrow_layer_create_dropout(float dropout_rate);
arrow_neural_layer_t* arrow_layer_create_batch_norm(int size, float momentum, float epsilon);
void arrow_layer_destroy(arrow_neural_layer_t* layer);

// Layer operations
arrow_error_t arrow_layer_forward(arrow_neural_layer_t* layer, const arrow_matrix_t* input, arrow_matrix_t* output);
arrow_error_t arrow_layer_backward(arrow_neural_layer_t* layer, const arrow_matrix_t* grad_output, arrow_matrix_t* grad_input);
arrow_error_t arrow_layer_update_weights(arrow_neural_layer_t* layer, float learning_rate);
arrow_error_t arrow_layer_zero_gradients(arrow_neural_layer_t* layer);

// Network creation and destruction
arrow_neural_network_t* arrow_network_create(const char* name);
void arrow_network_destroy(arrow_neural_network_t* network);

// Network building
arrow_error_t arrow_network_add_layer(arrow_neural_network_t* network, arrow_neural_layer_t* layer);
arrow_error_t arrow_network_compile(arrow_neural_network_t* network, float learning_rate);

// Network operations
arrow_error_t arrow_network_forward(arrow_neural_network_t* network, const arrow_matrix_t* input, arrow_matrix_t* output);
arrow_error_t arrow_network_backward(arrow_neural_network_t* network, const arrow_matrix_t* target, const arrow_matrix_t* output);
arrow_error_t arrow_network_update_weights(arrow_neural_network_t* network);
arrow_error_t arrow_network_zero_gradients(arrow_neural_network_t* network);

// Training functions
arrow_error_t arrow_network_train_batch(arrow_neural_network_t* network, 
                                       const arrow_matrix_t* inputs, 
                                       const arrow_matrix_t* targets,
                                       float* loss);
arrow_error_t arrow_network_train_epoch(arrow_neural_network_t* network,
                                       const arrow_matrix_t* train_inputs,
                                       const arrow_matrix_t* train_targets,
                                       int batch_size,
                                       float* avg_loss);

// Evaluation functions
arrow_error_t arrow_network_predict(arrow_neural_network_t* network, const arrow_matrix_t* input, arrow_matrix_t* output);
float arrow_network_evaluate(arrow_neural_network_t* network, 
                             const arrow_matrix_t* test_inputs, 
                             const arrow_matrix_t* test_targets);

// Loss functions
float arrow_loss_mse(const arrow_matrix_t* predictions, const arrow_matrix_t* targets);
float arrow_loss_cross_entropy(const arrow_matrix_t* predictions, const arrow_matrix_t* targets);
arrow_error_t arrow_loss_mse_gradient(const arrow_matrix_t* predictions, const arrow_matrix_t* targets, arrow_matrix_t* gradient);
arrow_error_t arrow_loss_cross_entropy_gradient(const arrow_matrix_t* predictions, const arrow_matrix_t* targets, arrow_matrix_t* gradient);

// Activation functions
arrow_error_t arrow_activation_forward(arrow_activation_t type, const arrow_matrix_t* input, arrow_matrix_t* output);
arrow_error_t arrow_activation_backward(arrow_activation_t type, const arrow_matrix_t* input, const arrow_matrix_t* grad_output, arrow_matrix_t* grad_input);

// Utility functions
arrow_error_t arrow_network_save(const arrow_neural_network_t* network, const char* filename);
arrow_neural_network_t* arrow_network_load(const char* filename);
void arrow_network_print_summary(const arrow_neural_network_t* network);
arrow_error_t arrow_network_set_training_mode(arrow_neural_network_t* network, bool training);

// Weight initialization
arrow_error_t arrow_layer_init_weights_xavier(arrow_neural_layer_t* layer);
arrow_error_t arrow_layer_init_weights_he(arrow_neural_layer_t* layer);
arrow_error_t arrow_layer_init_weights_random(arrow_neural_layer_t* layer, float min, float max);

#endif // ARROW_NEURAL_H
