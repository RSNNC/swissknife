#!/usr/bin/env python3
"""Native Swissknife installation/update entry point for both hosts."""
import runpy
import sys
from pathlib import Path

if __name__ == "__main__":
    scripts = Path(__file__).resolve().parents[1] / "plugin/scripts"
    sys.path.insert(0, str(scripts))
    runpy.run_path(str(scripts / "plugin_update.py"), run_name="__main__")
