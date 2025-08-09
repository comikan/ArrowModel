# Arrow Core - C Base Models Makefile
# Builds high-performance C components for Arrow AI system

CC = gcc
CFLAGS = -Wall -Wextra -O3 -std=c99 -fPIC
LDFLAGS = -lm -lpthread
SRCDIR = src
OBJDIR = obj
LIBDIR = lib
INCDIR = include

# Source files
SOURCES = $(wildcard $(SRCDIR)/*.c)
OBJECTS = $(SOURCES:$(SRCDIR)/%.c=$(OBJDIR)/%.o)
HEADERS = $(wildcard $(INCDIR)/*.h)

# Library name
LIBNAME = libarrow_core.so
STATIC_LIB = libarrow_core.a

# Default target
all: directories $(LIBDIR)/$(LIBNAME) $(LIBDIR)/$(STATIC_LIB) tests

# Create necessary directories
directories:
	@mkdir -p $(OBJDIR) $(LIBDIR)

# Shared library
$(LIBDIR)/$(LIBNAME): $(OBJECTS)
	@echo "Building shared library: $@"
	$(CC) -shared -o $@ $^ $(LDFLAGS)

# Static library
$(LIBDIR)/$(STATIC_LIB): $(OBJECTS)
	@echo "Building static library: $@"
	ar rcs $@ $^

# Object files
$(OBJDIR)/%.o: $(SRCDIR)/%.c $(HEADERS)
	@echo "Compiling: $<"
	$(CC) $(CFLAGS) -I$(INCDIR) -c $< -o $@

# Test executables
tests: $(LIBDIR)/$(LIBNAME)
	@echo "Building tests..."
	$(CC) $(CFLAGS) -I$(INCDIR) tests/test_matrix.c -L$(LIBDIR) -larrow_core $(LDFLAGS) -o tests/test_matrix
	$(CC) $(CFLAGS) -I$(INCDIR) tests/test_neural.c -L$(LIBDIR) -larrow_core $(LDFLAGS) -o tests/test_neural
	$(CC) $(CFLAGS) -I$(INCDIR) tests/test_tensor.c -L$(LIBDIR) -larrow_core $(LDFLAGS) -o tests/test_tensor

# Clean build files
clean:
	@echo "Cleaning build files..."
	rm -rf $(OBJDIR) $(LIBDIR) tests/test_*

# Install (optional)
install: all
	@echo "Installing Arrow Core library..."
	sudo cp $(LIBDIR)/$(LIBNAME) /usr/local/lib/
	sudo cp $(LIBDIR)/$(STATIC_LIB) /usr/local/lib/
	sudo cp -r $(INCDIR)/* /usr/local/include/
	sudo ldconfig

# Uninstall
uninstall:
	@echo "Uninstalling Arrow Core library..."
	sudo rm -f /usr/local/lib/$(LIBNAME)
	sudo rm -f /usr/local/lib/$(STATIC_LIB)
	sudo rm -f /usr/local/include/arrow_*.h

# Run tests
test: tests
	@echo "Running tests..."
	LD_LIBRARY_PATH=$(LIBDIR) ./tests/test_matrix
	LD_LIBRARY_PATH=$(LIBDIR) ./tests/test_neural
	LD_LIBRARY_PATH=$(LIBDIR) ./tests/test_tensor

# Debug build
debug: CFLAGS += -g -DDEBUG
debug: all

# Profile build
profile: CFLAGS += -pg
profile: LDFLAGS += -pg
profile: all

.PHONY: all clean install uninstall test debug profile directories tests
