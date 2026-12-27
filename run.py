"""Start BalanceRehab locally: python run.py

Creates the backend virtual environment and installs frontend packages when needed,
then runs the API (port 8010) and the web app (port 5173) until Ctrl+C.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.request
import venv
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
VENV = BACKEND / ".venv"
API_PORT = 8010
WEB_PORT = 5173
SIMULATOR_PORT = 7700
# Live trials then score around 65-75, the range of the demo clinic, rather than a healthy adult's 90+.
DEFAULT_SIMULATED_SWAY_CM = 3.5
MIN_PYTHON = (3, 11)
MIN_NODE = 20


def main() -> int:
    parser = argparse.ArgumentParser(description="Run the BalanceRehab API and web app.")
    parser.add_argument("--reset-data", action="store_true", help="replace the local database with a fresh demo cohort")
    parser.add_argument("--no-browser", action="store_true", help="do not open the app in a browser")
    parser.add_argument("--board-simulator", action="store_true", help="also run a simulated ESP32 balance board (see Settings)")
    parser.add_argument(
        "--board-sway-cm",
        type=float,
        default=DEFAULT_SIMULATED_SWAY_CM,
        help=f"simulated board tilt per axis, in cm (default {DEFAULT_SIMULATED_SWAY_CM}: a patient in rehabilitation; 0.5: a steady adult)",
    )
    args = parser.parse_args()

    try:
        npm = check_prerequisites(args.board_simulator)
        python = prepare_backend()
        prepare_frontend(npm)
        if args.reset_data:
            step("Loading a fresh demo cohort")
            run([python, "-m", "app.services.demo_data", "--reset"], cwd=BACKEND)
        board_sway = args.board_sway_cm if args.board_simulator else None
        return serve(python, npm, open_browser=not args.no_browser, board_sway_cm=board_sway)
    except SetupError as error:
        print(f"\n[run.py] {error}", file=sys.stderr)
        return 1


class SetupError(RuntimeError):
    pass


def check_prerequisites(board_simulator: bool) -> str:
    if sys.version_info < MIN_PYTHON:
        raise SetupError(f"Python {MIN_PYTHON[0]}.{MIN_PYTHON[1]}+ is required (found {sys.version.split()[0]}).")
    npm = shutil.which("npm")
    node = shutil.which("node")
    if not npm or not node:
        raise SetupError(f"Node.js {MIN_NODE}+ with npm is required: https://nodejs.org")
    version = subprocess.run([node, "--version"], capture_output=True, text=True).stdout.strip()
    if int(version.lstrip("v").split(".")[0]) < MIN_NODE:
        raise SetupError(f"Node.js {MIN_NODE}+ is required (found {version}).")
    for port in (API_PORT, WEB_PORT, *([SIMULATOR_PORT] if board_simulator else [])):
        if port_in_use(port):
            raise SetupError(f"Port {port} is already in use. Stop the process using it and try again.")
    return npm


def prepare_backend() -> str:
    python = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not python.exists():
        step("Creating the Python virtual environment (backend/.venv)")
        venv.create(VENV, with_pip=True)
    requirements = BACKEND / "requirements-dev.txt"
    if is_stale(VENV / ".requirements.sha256", BACKEND / "requirements.txt", requirements):
        step("Installing backend dependencies")
        run([str(python), "-m", "pip", "install", "--disable-pip-version-check", "-q", "-r", str(requirements)], cwd=BACKEND)
        mark_fresh(VENV / ".requirements.sha256", BACKEND / "requirements.txt", requirements)
    return str(python)


def prepare_frontend(npm: str) -> None:
    stamp = FRONTEND / "node_modules" / ".package-lock.sha256"
    if is_stale(stamp, FRONTEND / "package-lock.json"):
        step("Installing frontend dependencies (npm ci)")
        run([npm, "ci", "--no-audit", "--no-fund"], cwd=FRONTEND)
        mark_fresh(stamp, FRONTEND / "package-lock.json")


def serve(python: str, npm: str, open_browser: bool, board_sway_cm: float | None) -> int:
    signal.signal(signal.SIGTERM, _interrupt)
    step("Starting the API and the web app")
    env = dict(os.environ)
    processes = []
    board_simulator = board_sway_cm is not None
    if board_simulator:
        simulator = [python, "-m", "app.services.board_simulator", "--port", str(SIMULATOR_PORT), "--sway-cm", str(board_sway_cm)]
        processes.append(start(simulator, cwd=BACKEND))
        env["BALANCEREHAB_BOARD_SIMULATOR"] = f"socket://127.0.0.1:{SIMULATOR_PORT}"
    processes.append(start([python, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(API_PORT)], cwd=BACKEND, env=env))
    processes.append(start([npm, "run", "dev"], cwd=FRONTEND))
    try:
        wait_for(f"http://127.0.0.1:{API_PORT}/api/health", processes)
        wait_for(f"http://127.0.0.1:{WEB_PORT}/", processes)
        url = f"http://127.0.0.1:{WEB_PORT}"
        print(f"\n  BalanceRehab is running at {url}\n  API documentation: http://127.0.0.1:{API_PORT}/docs")
        if board_simulator:
            print("  Simulated board: Settings > ESP32 USB serial > Scan ports > Connect")
        print("  Press Ctrl+C to stop.\n")
        if open_browser:
            webbrowser.open(url)
        while all(process.poll() is None for process in processes):
            time.sleep(0.5)
        return 1
    except KeyboardInterrupt:
        return 0
    finally:
        for process in processes:
            stop(process)


def _interrupt(signum, frame) -> None:
    raise KeyboardInterrupt


def start(command: list[str], cwd: Path, env: dict[str, str] | None = None) -> subprocess.Popen:
    if os.name == "nt":
        return subprocess.Popen(command, cwd=cwd, env=env, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP)
    return subprocess.Popen(command, cwd=cwd, env=env, start_new_session=True)


def stop(process: subprocess.Popen) -> None:
    if process.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
    else:
        os.killpg(process.pid, signal.SIGTERM)
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        process.kill()


def wait_for(url: str, processes: list[subprocess.Popen], timeout: float = 90) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if any(process.poll() is not None for process in processes):
            raise SetupError("A server exited during startup; see the output above.")
        try:
            with urllib.request.urlopen(url, timeout=2):
                return
        except OSError:
            time.sleep(0.5)
    raise SetupError(f"Timed out waiting for {url}")


def run(command: list[str], cwd: Path) -> None:
    if subprocess.run(command, cwd=cwd).returncode != 0:
        raise SetupError(f"Command failed: {' '.join(command)}")


def port_in_use(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        return probe.connect_ex(("127.0.0.1", port)) == 0


def fingerprint(*files: Path) -> str:
    digest = hashlib.sha256()
    for file in files:
        digest.update(file.read_bytes())
    return digest.hexdigest()


def is_stale(stamp: Path, *files: Path) -> bool:
    return not stamp.exists() or stamp.read_text() != fingerprint(*files)


def mark_fresh(stamp: Path, *files: Path) -> None:
    stamp.write_text(fingerprint(*files))


def step(message: str) -> None:
    print(f"[run.py] {message}", flush=True)


if __name__ == "__main__":
    sys.exit(main())
