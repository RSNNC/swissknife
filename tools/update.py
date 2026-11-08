#!/usr/bin/env python3
"""Native Vibe Next installation/update entry point for both hosts."""
import runpy
from pathlib import Path

if __name__ == "__main__":
    runpy.run_path(str(Path(__file__).resolve().parents[1] / "plugin/scripts/plugin_update.py"), run_name="__main__")
