"""Linux x86_64/KVM: python3 scripts/verify-power-cut.py FIRECRACKER VMLINUX LINUX_NODE_24

Boot a private, NIC-less VM twice from one temporary ext4 image. Only the owned
VMM child receives SIGKILL. The guest has no host filesystem or device mounts.
"""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

repo = Path(__file__).resolve().parents[1]
vmm, kernel, node = (Path(p).resolve(strict=True) for p in sys.argv[1:])


def install_program(root, executable, dest):
    shutil.copy2(executable, root / dest)
    deps = subprocess.check_output(["ldd", executable], text=True)
    for lib in re.findall(r"(/[^\s]+) \(0x", deps):
        target = root / lib.lstrip("/")
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(lib, target)


def boot(directory, image, mode, marker):
    config = {
        "boot-source": {"kernel_image_path": str(kernel), "boot_args":
            f"quiet console=ttyS0 reboot=k panic=1 pci=off root=/dev/vda rw init=/init ybh_fixture={mode}"},
        "drives": [{"drive_id": "fixture", "path_on_host": str(image),
                    "is_root_device": True, "is_read_only": False, "cache_type": "Writeback"}],
        "machine-config": {"vcpu_count": 1, "mem_size_mib": 384},
    }
    cfg = directory / "vm.json"
    cfg.write_text(json.dumps(config))
    log = directory / (mode + ".log")
    with log.open("wb") as output:
        proc = subprocess.Popen([vmm, "--no-api", "--config-file", cfg], cwd=directory,
                                stdout=output, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
        try:
            deadline = time.monotonic() + 75
            while time.monotonic() < deadline and proc.poll() is None:
                lines = log.read_bytes().decode(errors="replace").splitlines()
                if marker in lines:
                    print(mode, *[line for line in lines if line.startswith("WAL bytes")], marker, flush=True)
                    break
                time.sleep(0.1)
            else:
                raise RuntimeError(log.read_bytes()[-4000:].decode(errors="replace"))
        finally:
            proc.kill()
            status = proc.wait(timeout=10)
        if status != -9:
            raise RuntimeError(f"Expected SIGKILL, got {status}")


with tempfile.TemporaryDirectory(prefix="ybh-vm-") as tmp:
    directory = Path(tmp)
    root = directory / "root"
    for sub in ("bin", "dev", "proc", "sys", "tmp", "app/scripts"):
        (root / sub).mkdir(parents=True)
    install_program(root, node, "bin/node")
    install_program(root, "/bin/sh", "bin/sh")
    install_program(root, shutil.which("mount"), "bin/mount")
    for sub in ("server", "shared"):
        shutil.copytree(repo / sub, root / "app" / sub)
    shutil.copy2(repo / "package.json", root / "app")
    shutil.copy2(repo / "scripts/power-cut-guest.mjs", root / "app/scripts")
    init = root / "init"
    init.write_text("#!/bin/sh\nset -e\n/bin/mount -t proc proc /proc\n[ -c /dev/null ] || /bin/mount -t devtmpfs devtmpfs /dev\nexec /bin/node --experimental-transform-types /app/scripts/power-cut-guest.mjs\n")
    init.chmod(0o755)
    image = directory / "fixture.ext4"
    with image.open("xb") as disk:
        disk.truncate(256 * 1024 * 1024)
    subprocess.run(["mkfs.ext4", "-q", "-F", "-d", root, image], check=True)
    boot(directory, image, "write", "YBH_CUT_READY")
    boot(directory, image, "recover", "YBH_RECOVERED")
