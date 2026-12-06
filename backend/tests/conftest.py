import os
import sys
import tempfile

_tmp = tempfile.mkdtemp(prefix="dfc-test-")
os.environ["DFC_DATA_DIR"] = _tmp  # tests never touch the real data dir
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
