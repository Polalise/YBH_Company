#!/usr/bin/env bash
# On Linux/WSL2 with mount privileges and Linux Node 24+: bash scripts/verify-volume-full.sh
set -euo pipefail
if [[ ${1:-} != --private ]]; then
  exec unshare --mount --propagation private bash "$0" --private
fi
[[ $(findmnt -n -o FSTYPE --target /dev/shm) == tmpfs ]]
root=$(mktemp -d /dev/shm/ybh-volume.XXXXXXXX)
image=$root/disk.img
volume=$root/volume
input=$(mktemp -d /tmp/ybh-input.XXXXXXXX)
mkdir "$volume"
cleanup() {
  if mountpoint -q "$volume"; then umount "$volume" || return 1; fi
  if [[ -f $image && -n $(losetup -j "$image") ]]; then
    echo "Image still attached: $image" >&2
    return 1
  fi
  rm -r -- "$root" "$input"
}
trap 'cleanup || exit 1' EXIT
fallocate -l 32M "$image"
mkfs.ext4 -q -F -m 0 -b 4096 "$image"
mount -o loop,nosuid,nodev,noexec "$image" "$volume"
device=$(findmnt -n -o SOURCE --mountpoint "$volume")
[[ $device =~ ^/dev/loop[0-9]+$ ]]
[[ $(losetup -n -O BACK-FILE "$device") == "$image" ]]
[[ $(blockdev --getsize64 "$device") == 33554432 ]]
echo "Verified $device, 32 MiB RAM-backed ext4 image"
node --experimental-transform-types "$(dirname "$0")/volume-full-recovery.mjs" "$volume" "$input"
