"""Small synchronous bridge for CHAY_GAME.cmd startup-step markers.

The server uses its own bounded asynchronous logger after process startup. This
helper only records the four short batch-file milestones before Node starts.
"""
from __future__ import annotations

import argparse
import datetime as dt
import os
import re
import sys
from pathlib import Path

MAX_FILE_BYTES = 20 * 1024 * 1024
MAX_FILES = 20
RUN_NAME = re.compile(r"^run-\d{8}-\d{6}\.log$")


def local_now() -> dt.datetime:
    return dt.datetime.now().astimezone()


def line(level: str, message: str) -> str:
    return f"{local_now().isoformat(timespec='milliseconds')} [{level}] {message}\n"


def timestamp(value: dt.datetime) -> str:
    return value.strftime("run-%Y%m%d-%H%M%S.log")


def prune(log_dir: Path) -> None:
    candidates = sorted(
        (path for path in log_dir.iterdir() if path.is_file() and RUN_NAME.fullmatch(path.name)),
        key=lambda path: path.name,
        reverse=True,
    )
    for path in candidates[MAX_FILES:]:
        path.unlink()


def begin(data_dir: Path) -> Path | None:
    if os.environ.get("QUIZ_RUN_LOG") == "0":
        return None
    root = data_dir.resolve()
    log_dir = (root / "logs").resolve()
    if log_dir.parent != root:
        raise OSError("Thư mục log nằm ngoài QUIZ_DATA_DIR.")
    log_dir.mkdir(parents=True, exist_ok=True)
    now = local_now()
    for offset in range(0, 24 * 60 * 60):
        candidate = log_dir / timestamp(now + dt.timedelta(seconds=offset))
        try:
            with candidate.open("x", encoding="utf-8", newline="") as stream:
                stream.write(line("INFO", "RUN_BEGIN source=CHAY_GAME"))
            prune(log_dir)
            return candidate
        except FileExistsError:
            continue
    raise OSError("Không tạo được tên file log duy nhất trong ngày.")


def mark(data_dir: Path, log_file: Path, message: str) -> None:
    root = data_dir.resolve()
    log_dir = (root / "logs").resolve()
    path = log_file.resolve()
    if path.parent != log_dir or not RUN_NAME.fullmatch(path.name):
        raise OSError("Đường dẫn run log không hợp lệ.")
    payload = line("INFO", message).encode("utf-8")
    if len(payload) > MAX_FILE_BYTES:
        raise OSError("Dòng log vượt giới hạn file.")
    if path.stat().st_size + len(payload) > MAX_FILE_BYTES:
        # Startup markers are tiny; reaching this means a caller reused a stale
        # path. Refuse to grow it rather than violating the per-file cap.
        raise OSError("File log đã chạm giới hạn 20 MiB.")
    with path.open("a", encoding="utf-8", newline="") as stream:
        stream.write(payload.decode("utf-8"))


def main() -> int:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    start = sub.add_parser("begin")
    start.add_argument("--data-dir", required=True)
    step = sub.add_parser("mark")
    step.add_argument("--data-dir", required=True)
    step.add_argument("--file", required=True)
    step.add_argument("--message", required=True)
    args = parser.parse_args()
    try:
        data_dir = Path(args.data_dir)
        if args.command == "begin":
            path = begin(data_dir)
            if path:
                print(path)
        else:
            if os.environ.get("QUIZ_RUN_LOG") != "0":
                mark(data_dir, Path(args.file), args.message)
    except OSError as error:
        print(f"[run-log] không ghi được log runtime; tắt ghi log: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
