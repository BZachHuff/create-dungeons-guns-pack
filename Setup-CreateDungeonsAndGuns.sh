#!/usr/bin/env bash
set -euo pipefail

# ============================================================================
# EDIT THESE LINES BEFORE SHARING WITH FRIENDS
# ============================================================================
PACK_URL="https://raw.githubusercontent.com/BZachHuff/create-dungeons-guns-pack/main/pack.toml"
LAN_IP="192.168.1.48"
INTERNET_IP="75.185.204.43"
# ============================================================================

INSTANCE_NAME="Create Dungeons and Guns"
FLATPAK_ID="org.prismlauncher.PrismLauncher"
FLATPAK_PRISM_DIR="$HOME/.var/app/$FLATPAK_ID/data/PrismLauncher"
NATIVE_PRISM_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/PrismLauncher"

pause_if_tty() {
    if [ -t 0 ]; then
        echo ""
        read -rp "Press Enter to exit..." _
    fi
}

echo "============================================================"
echo "  Create Dungeons & Guns - Automated Prism Client Setup"
echo "============================================================"
echo ""

# [1/4] Check Prism Launcher & Java (auto-install Flatpak Prism if missing)
echo "[1/4] Checking Prism Launcher and Java..."
PRISM_DIR=""

if [ -d "$FLATPAK_PRISM_DIR" ] || (command -v flatpak >/dev/null 2>&1 && flatpak info "$FLATPAK_ID" >/dev/null 2>&1); then
    PRISM_DIR="$FLATPAK_PRISM_DIR"
    echo "Found Flatpak Prism Launcher: $PRISM_DIR"
elif [ -d "$NATIVE_PRISM_DIR" ] || command -v prismlauncher >/dev/null 2>&1; then
    PRISM_DIR="$NATIVE_PRISM_DIR"
    echo "Found native Prism Launcher: $PRISM_DIR"
else
    echo "Prism Launcher not found."
    if command -v flatpak >/dev/null 2>&1; then
        echo "Installing Prism Launcher via Flatpak (user scope)..."
        flatpak remote-add --user --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo
        if ! flatpak install --user -y flathub "$FLATPAK_ID"; then
            echo "[ERROR] Flatpak installation failed. Please install Prism Launcher from https://prismlauncher.org and re-run."
            pause_if_tty
            exit 1
        fi
        PRISM_DIR="$FLATPAK_PRISM_DIR"
    else
        echo "[ERROR] Prism Launcher is not installed and Flatpak is unavailable."
        echo "        Please install Prism Launcher from https://prismlauncher.org/download/linux/ and re-run."
        pause_if_tty
        exit 1
    fi
fi

INST_DIR="$PRISM_DIR/instances/$INSTANCE_NAME"
MC_DIR="$INST_DIR/.minecraft"
mkdir -p "$PRISM_DIR/instances"

if ! command -v java >/dev/null 2>&1; then
    echo "[WARN] System Java not found on PATH; Prism's built-in Java will be used when launching."
fi

# Choose 8 GB max RAM by default (matches Windows setup), or 6 GB on <=12 GB systems
MAX_MEM=8192
MIN_MEM=4096
if [ -r /proc/meminfo ]; then
    TOTAL_KB="$(awk '/^MemTotal:/ {print $2}' /proc/meminfo || echo 0)"
    if [ "${TOTAL_KB:-0}" -gt 0 ] && [ "$TOTAL_KB" -lt 12582912 ]; then
        MAX_MEM=6144
    fi
fi

# [2/4] Create Prism Instance (Minecraft 1.20.1 + Forge 47.4.32)
echo "[2/4] Creating Prism Launcher instance \"$INSTANCE_NAME\"..."
mkdir -p "$MC_DIR"

cat > "$INST_DIR/instance.cfg" <<EOF
[General]
ConfigVersion=1.3
InstanceType=OneSix
name=$INSTANCE_NAME
iconKey=default
AutomaticJava=true
OverrideMemory=true
MinMemAlloc=$MIN_MEM
MaxMemAlloc=$MAX_MEM
OverrideCommands=true
PreLaunchCommand="\"\$INST_JAVA\" -jar packwiz-installer-bootstrap.jar $PACK_URL"
JvmArgs=-XX:+UseG1GC -XX:+UnlockExperimentalVMOptions -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M
EOF

cat > "$INST_DIR/mmc-pack.json" <<'EOF'
{"components":[{"cachedName":"LWJGL 3","cachedVersion":"3.3.1","cachedVolatile":true,"dependencyOnly":true,"uid":"org.lwjgl3","version":"3.3.1"},{"cachedName":"Minecraft","cachedRequires":[{"suggests":"3.3.1","uid":"org.lwjgl3"}],"cachedVersion":"1.20.1","important":true,"uid":"net.minecraft","version":"1.20.1"},{"cachedName":"Forge","cachedRequires":[{"equals":"1.20.1","uid":"net.minecraft"}],"cachedVersion":"47.4.32","uid":"net.minecraftforge","version":"47.4.32"}],"formatVersion":1}
EOF

# [3/4] Download packwiz-installer-bootstrap.jar and sync mods if Java is available
echo "[3/4] Downloading packwiz-installer-bootstrap.jar..."
BOOTSTRAP_URL="https://github.com/packwiz/packwiz-installer-bootstrap/releases/latest/download/packwiz-installer-bootstrap.jar"
BOOTSTRAP_JAR="$MC_DIR/packwiz-installer-bootstrap.jar"

if command -v curl >/dev/null 2>&1; then
    if ! curl -fsSL "$BOOTSTRAP_URL" -o "$BOOTSTRAP_JAR"; then
        echo "[ERROR] Failed to download packwiz-installer-bootstrap.jar. Check your internet connection."
        pause_if_tty
        exit 1
    fi
elif command -v wget >/dev/null 2>&1; then
    if ! wget -qO "$BOOTSTRAP_JAR" "$BOOTSTRAP_URL"; then
        echo "[ERROR] Failed to download packwiz-installer-bootstrap.jar. Check your internet connection."
        pause_if_tty
        exit 1
    fi
else
    echo "[ERROR] Neither curl nor wget is installed. Please install curl and re-run."
    pause_if_tty
    exit 1
fi

if [[ "$PACK_URL" != *"YOUR_GITHUB_USER"* ]]; then
    if command -v java >/dev/null 2>&1; then
        echo "Syncing mods and KubeJS scripts from packwiz..."
        if ! (cd "$MC_DIR" && java -jar packwiz-installer-bootstrap.jar "$PACK_URL"); then
            echo "[WARN] Initial packwiz sync returned an error (possibly old system Java)."
            echo "       Prism Launcher will automatically re-run the sync with Java 17 on launch."
        fi
    fi
else
    echo "[NOTE] PACK_URL still has placeholder text; Prism will sync mods once you set PACK_URL."
fi

# [4/4] Pre-add LAN & Internet servers to servers.dat (uncompressed NBT)
echo "[4/4] Pre-adding Local LAN and Internet servers to servers.dat..."
write_servers_dat() {
    local out_file="$1"
    if command -v python3 >/dev/null 2>&1; then
        python3 - "$out_file" "$LAN_IP" "$INTERNET_IP" <<'PY'
import struct, sys

out_file, lan_ip, internet_ip = sys.argv[1], sys.argv[2], sys.argv[3]
servers = [
    ("Local Server (LAN)", f"{lan_ip}:25565"),
    ("Internet Server", f"{internet_ip}:25565"),
]

def w_str(s: str) -> bytes:
    b = s.encode("utf-8")
    return struct.pack(">H", len(b)) + b

def w_tag_str(name: str, val: str) -> bytes:
    return b"\x08" + w_str(name) + w_str(val)

buf = bytearray()
buf += b"\x0a" + w_str("")                       # Root TAG_Compound
buf += b"\x09" + w_str("servers") + b"\x0a"      # TAG_List of TAG_Compound
buf += struct.pack(">I", len(servers))
for name, ip in servers:
    buf += w_tag_str("name", name)
    buf += w_tag_str("ip", ip)
    buf += b"\x00"                               # End compound entry
buf += b"\x00"                                   # End root compound

with open(out_file, "wb") as f:
    f.write(buf)
PY
    else
        # Pure bash fallback if python3 is unavailable
        LC_ALL=C
        w_u16() {
            local v=$1
            printf "\\$(printf '%03o' $(( (v >> 8) & 255 )))\\$(printf '%03o' $(( v & 255 )))"
        }
        w_u32() {
            local v=$1
            printf "\\$(printf '%03o' $(( (v >> 24) & 255 )))\\$(printf '%03o' $(( (v >> 16) & 255 )))\\$(printf '%03o' $(( (v >> 8) & 255 )))\\$(printf '%03o' $(( v & 255 )))"
        }
        w_str() {
            w_u16 "${#1}"
            printf '%s' "$1"
        }
        w_tag_str() {
            printf '\010'
            w_str "$1"
            w_str "$2"
        }
        {
            printf '\012'
            w_str ""
            printf '\011'
            w_str "servers"
            printf '\012'
            w_u32 2
            w_tag_str "name" "Local Server (LAN)"
            w_tag_str "ip" "${LAN_IP}:25565"
            printf '\000'
            w_tag_str "name" "Internet Server"
            w_tag_str "ip" "${INTERNET_IP}:25565"
            printf '\000'
            printf '\000'
        } > "$out_file"
    fi
}

write_servers_dat "$MC_DIR/servers.dat"

echo ""
echo "============================================================"
echo "  FINISHED! Setup complete."
echo "  Instance: $INSTANCE_NAME ($((MAX_MEM / 1024)) GB RAM, MC 1.20.1 Forge)"
echo "  Location: $INST_DIR"
echo "  Pre-added servers: Local LAN ($LAN_IP:25565)"
echo "                     Internet  ($INTERNET_IP:25565)"
echo "  Open Prism Launcher and click Launch!"
echo "============================================================"
pause_if_tty
