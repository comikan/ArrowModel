#!/usr/bin/env python3
"""
Arrow Startup Script - Launches the complete Arrow AI Management System
"""

import asyncio
import subprocess
import sys
import os
import time
import logging
from pathlib import Path

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class ArrowLauncher:
    """Launcher for the complete Arrow system."""
    
    def __init__(self):
        self.project_root = Path(__file__).parent
        self.rust_backend_process = None
        self.python_process = None
        
    def check_dependencies(self):
        """Check if required dependencies are available."""
        logger.info("Checking dependencies...")
        
        # Check Python dependencies
        try:
            import fastapi
            import uvicorn
            import sqlalchemy
            logger.info("✓ Python dependencies found")
        except ImportError as e:
            logger.error(f"✗ Missing Python dependency: {e}")
            logger.info("Please run: pip install -r requirements.txt")
            return False
        
        # Check Rust/Cargo
        try:
            result = subprocess.run(['cargo', '--version'], capture_output=True, text=True)
            if result.returncode == 0:
                logger.info("✓ Rust/Cargo found")
            else:
                raise FileNotFoundError
        except FileNotFoundError:
            logger.error("✗ Rust/Cargo not found")
            logger.info("Please install Rust from: https://rustup.rs/")
            return False
        
        return True
    
    def build_rust_backend(self):
        """Build the Rust backend."""
        logger.info("Building Rust backend...")
        
        rust_dir = self.project_root / "rust-backend"
        if not rust_dir.exists():
            logger.error("Rust backend directory not found")
            return False
        
        try:
            result = subprocess.run(
                ['cargo', 'build', '--release'],
                cwd=rust_dir,
                capture_output=True,
                text=True
            )
            
            if result.returncode == 0:
                logger.info("✓ Rust backend built successfully")
                return True
            else:
                logger.error(f"✗ Rust build failed: {result.stderr}")
                return False
        except Exception as e:
            logger.error(f"✗ Error building Rust backend: {e}")
            return False
    
    def start_rust_backend(self):
        """Start the Rust backend server."""
        logger.info("Starting Rust backend server...")
        
        rust_dir = self.project_root / "rust-backend"
        
        try:
            self.rust_backend_process = subprocess.Popen(
                ['cargo', 'run', '--release'],
                cwd=rust_dir,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE
            )
            
            # Give it a moment to start
            time.sleep(3)
            
            if self.rust_backend_process.poll() is None:
                logger.info("✓ Rust backend server started")
                return True
            else:
                logger.error("✗ Rust backend server failed to start")
                return False
        except Exception as e:
            logger.error(f"✗ Error starting Rust backend: {e}")
            return False
    
    def start_python_core(self):
        """Start the Python core system."""
        logger.info("Starting Python core system...")
        
        try:
            # Import and start Arrow core
            sys.path.insert(0, str(self.project_root))
            from arrow.main import main
            
            # Run the main function in the background
            self.python_process = asyncio.create_task(main())
            logger.info("✓ Python core system started")
            return True
        except Exception as e:
            logger.error(f"✗ Error starting Python core: {e}")
            return False
    
    def create_directories(self):
        """Create necessary directories."""
        directories = [
            self.project_root / "data",
            self.project_root / "models",
            self.project_root / "logs"
        ]
        
        for directory in directories:
            directory.mkdir(exist_ok=True)
        
        logger.info("✓ Directories created")
    
    async def launch(self):
        """Launch the complete Arrow system."""
        logger.info("🚀 Launching Arrow AI Management System...")
        
        # Check dependencies
        if not self.check_dependencies():
            return False
        
        # Create directories
        self.create_directories()
        
        # Build Rust backend
        if not self.build_rust_backend():
            return False
        
        # Start Rust backend
        if not self.start_rust_backend():
            return False
        
        logger.info("🎉 Arrow system launched successfully!")
        logger.info("📊 Web interface: http://localhost:8080")
        logger.info("🔌 API endpoint: http://localhost:8080/api")
        logger.info("Press Ctrl+C to stop the system")
        
        try:
            # Keep the system running
            while True:
                await asyncio.sleep(1)
                
                # Check if Rust backend is still running
                if self.rust_backend_process and self.rust_backend_process.poll() is not None:
                    logger.error("Rust backend process died, restarting...")
                    if not self.start_rust_backend():
                        break
        
        except KeyboardInterrupt:
            logger.info("Received shutdown signal")
        
        finally:
            await self.shutdown()
        
        return True
    
    async def shutdown(self):
        """Gracefully shutdown the Arrow system."""
        logger.info("🛑 Shutting down Arrow system...")
        
        # Stop Rust backend
        if self.rust_backend_process:
            self.rust_backend_process.terminate()
            try:
                self.rust_backend_process.wait(timeout=10)
                logger.info("✓ Rust backend stopped")
            except subprocess.TimeoutExpired:
                self.rust_backend_process.kill()
                logger.info("✓ Rust backend force stopped")
        
        # Stop Python process
        if self.python_process:
            self.python_process.cancel()
            logger.info("✓ Python core stopped")
        
        logger.info("✅ Arrow system shutdown complete")

async def main():
    """Main entry point."""
    launcher = ArrowLauncher()
    success = await launcher.launch()
    
    if not success:
        logger.error("❌ Failed to launch Arrow system")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
