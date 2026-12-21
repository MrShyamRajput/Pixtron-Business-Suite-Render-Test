from pathlib import Path
import shutil
import subprocess
import sys


def test_failure_report_omits_exception_locals_and_captured_output(tmp_path):
    shutil.copyfile(Path(__file__).with_name("conftest.py"), tmp_path / "conftest.py")
    probe = tmp_path / "test_report_probe.py"
    probe.write_text(
        "def test_report_probe():\n"
        "    password = 'synthetic-password-probe'\n"
        "    token = 'synthetic-bearer-probe'\n"
        "    print(token)\n"
        "    assert False, password\n",
        encoding="utf-8",
    )
    result = subprocess.run(
        [
            sys.executable, "-B", "-m", "pytest", "-p", "no:cacheprovider", "-q",
            "--showlocals", "-rA", "--confcutdir", str(tmp_path), str(probe),
        ],
        cwd=Path(__file__).resolve().parents[1],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    output = result.stdout + result.stderr
    assert result.returncode == 1
    assert "AssertionError during call" in output
    assert "synthetic-password-probe" not in output
    assert "synthetic-bearer-probe" not in output
