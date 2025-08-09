#ifndef ARROW_UTILS_H
#define ARROW_UTILS_H

#include <stdint.h>
#include <stdbool.h>
#include <time.h>

// Math utilities
float arrow_random_uniform(float min, float max);
float arrow_random_normal(float mean, float stddev);
float arrow_sigmoid(float x);
float arrow_tanh_activation(float x);
float arrow_relu(float x);
float arrow_leaky_relu(float x, float alpha);
float arrow_swish(float x);

// Array utilities
void arrow_array_fill(float* array, int size, float value);
void arrow_array_randomize(float* array, int size, float min, float max);
void arrow_array_add(const float* a, const float* b, float* result, int size);
void arrow_array_multiply(const float* a, const float* b, float* result, int size);
void arrow_array_scale(const float* array, float scalar, float* result, int size);
float arrow_array_sum(const float* array, int size);
float arrow_array_mean(const float* array, int size);
float arrow_array_max(const float* array, int size);
float arrow_array_min(const float* array, int size);

// String utilities
char* arrow_strdup(const char* str);
bool arrow_str_ends_with(const char* str, const char* suffix);
bool arrow_str_starts_with(const char* str, const char* prefix);
void arrow_str_to_lower(char* str);
void arrow_str_to_upper(char* str);

// File utilities
bool arrow_file_exists(const char* filename);
long arrow_file_size(const char* filename);
char* arrow_read_file(const char* filename);
arrow_error_t arrow_write_file(const char* filename, const char* content);

// Memory utilities
void arrow_memory_set(void* ptr, int value, size_t size);
void arrow_memory_copy(void* dest, const void* src, size_t size);
int arrow_memory_compare(const void* ptr1, const void* ptr2, size_t size);

// Time utilities
double arrow_get_time(void);
void arrow_sleep_ms(int milliseconds);
char* arrow_timestamp_string(void);

// Hash utilities
uint32_t arrow_hash_string(const char* str);
uint64_t arrow_hash_data(const void* data, size_t size);

// Logging utilities
typedef enum {
    ARROW_LOG_DEBUG = 0,
    ARROW_LOG_INFO,
    ARROW_LOG_WARNING,
    ARROW_LOG_ERROR,
    ARROW_LOG_FATAL
} arrow_log_level_t;

void arrow_log_set_level(arrow_log_level_t level);
void arrow_log_set_file(const char* filename);
void arrow_log(arrow_log_level_t level, const char* format, ...);

// Convenience macros
#define ARROW_LOG_DEBUG(...) arrow_log(ARROW_LOG_DEBUG, __VA_ARGS__)
#define ARROW_LOG_INFO(...) arrow_log(ARROW_LOG_INFO, __VA_ARGS__)
#define ARROW_LOG_WARNING(...) arrow_log(ARROW_LOG_WARNING, __VA_ARGS__)
#define ARROW_LOG_ERROR(...) arrow_log(ARROW_LOG_ERROR, __VA_ARGS__)
#define ARROW_LOG_FATAL(...) arrow_log(ARROW_LOG_FATAL, __VA_ARGS__)

// Configuration utilities
typedef struct {
    char* key;
    char* value;
} arrow_config_pair_t;

typedef struct {
    arrow_config_pair_t* pairs;
    int count;
    int capacity;
} arrow_config_t;

arrow_config_t* arrow_config_create(void);
void arrow_config_destroy(arrow_config_t* config);
arrow_error_t arrow_config_load_file(arrow_config_t* config, const char* filename);
arrow_error_t arrow_config_set(arrow_config_t* config, const char* key, const char* value);
const char* arrow_config_get(const arrow_config_t* config, const char* key, const char* default_value);
int arrow_config_get_int(const arrow_config_t* config, const char* key, int default_value);
float arrow_config_get_float(const arrow_config_t* config, const char* key, float default_value);
bool arrow_config_get_bool(const arrow_config_t* config, const char* key, bool default_value);

// Performance profiling
typedef struct {
    char name[64];
    double total_time;
    int call_count;
    double min_time;
    double max_time;
    double start_time;
    bool active;
} arrow_profile_t;

void arrow_profile_init(void);
void arrow_profile_cleanup(void);
arrow_profile_t* arrow_profile_start(const char* name);
void arrow_profile_end(arrow_profile_t* profile);
void arrow_profile_report(void);
void arrow_profile_reset(void);

// Convenience macros for profiling
#define ARROW_PROFILE_START(name) arrow_profile_t* _prof = arrow_profile_start(name)
#define ARROW_PROFILE_END() if(_prof) arrow_profile_end(_prof)

// Data structure utilities
typedef struct arrow_list_node {
    void* data;
    struct arrow_list_node* next;
} arrow_list_node_t;

typedef struct {
    arrow_list_node_t* head;
    arrow_list_node_t* tail;
    int size;
} arrow_list_t;

arrow_list_t* arrow_list_create(void);
void arrow_list_destroy(arrow_list_t* list, void (*free_func)(void*));
arrow_error_t arrow_list_append(arrow_list_t* list, void* data);
arrow_error_t arrow_list_prepend(arrow_list_t* list, void* data);
void* arrow_list_get(const arrow_list_t* list, int index);
arrow_error_t arrow_list_remove(arrow_list_t* list, int index, void (*free_func)(void*));
int arrow_list_size(const arrow_list_t* list);

// Hash table utilities
typedef struct arrow_hash_entry {
    char* key;
    void* value;
    struct arrow_hash_entry* next;
} arrow_hash_entry_t;

typedef struct {
    arrow_hash_entry_t** buckets;
    int bucket_count;
    int size;
} arrow_hash_table_t;

arrow_hash_table_t* arrow_hash_table_create(int initial_capacity);
void arrow_hash_table_destroy(arrow_hash_table_t* table, void (*free_func)(void*));
arrow_error_t arrow_hash_table_set(arrow_hash_table_t* table, const char* key, void* value);
void* arrow_hash_table_get(const arrow_hash_table_t* table, const char* key);
arrow_error_t arrow_hash_table_remove(arrow_hash_table_t* table, const char* key, void (*free_func)(void*));
bool arrow_hash_table_contains(const arrow_hash_table_t* table, const char* key);
int arrow_hash_table_size(const arrow_hash_table_t* table);

#endif // ARROW_UTILS_H
