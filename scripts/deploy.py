#!/usr/bin/env python3
"""听文（tingwen）→ 华为云部署脚本

前置：
  - 已在本地执行 `VITE_BASE=/tw/ npm run build` 生成 web/dist（PowerShell：$env:VITE_BASE='/tw/'; npm run build）
  - 已设置环境变量 SSH_PASSWORD（root 密码）或 SSH_KEY（私钥路径）
说明：
  - 同机端口：8787 主站 peigexing、8788 卧底、8789 找茬、8790 挖矿、8791 资讯、8792 fitness、8793 jz、听文 = 8794
  - 线上路径 /opt/tingwen，systemd 服务 tingwen.service，Nginx 在 443 站点加 location /tw/
  - 语音合成需要服务器能访问 speech.platform.bing.com（部署末尾会自动探测一次）
用法：
  python scripts/deploy.py            # 全量：上传 + 依赖 + systemd + Nginx + 验证
  python scripts/deploy.py inspect    # 只看远程现状
  python scripts/deploy.py nginx      # 只配置并重载 Nginx
"""
import os
import sys
import tarfile
import time

import paramiko

HOST = "123.249.108.2"
PORT = 22
USER = "root"
APP_PORT = 8794
APP = "/opt/tingwen"
STAMP = time.strftime("%Y%m%d-%H%M%S")
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TMP_TAR = os.path.join(os.environ.get("TEMP", "/tmp"), f"tingwen-upload-{STAMP}.tar.gz")
REMOTE_TAR = f"/tmp/tingwen-upload-{STAMP}.tar.gz"

NGINX_BLOCK = f"""
    # ===== 听文 /tw/（tingwen）前端静态 + /tw/api 全部交给 :{APP_PORT} 托管 =====
    location = /tw {{
        return 301 /tw/;
    }}
    location /tw/ {{
        proxy_pass http://127.0.0.1:{APP_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }}
    # ===== /tw/ end =====
"""


def connect():
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    key_path = os.environ.get("SSH_KEY", "").strip()
    kwargs = dict(hostname=HOST, port=PORT, username=USER, timeout=25, banner_timeout=25, auth_timeout=25, allow_agent=False, look_for_keys=False)
    if key_path:
        kwargs["key_filename"] = key_path
    else:
        pw = os.environ.get("SSH_PASSWORD", "")
        if not pw:
            print("ERROR: 请先设置环境变量 SSH_PASSWORD 或 SSH_KEY", file=sys.stderr)
            sys.exit(2)
        kwargs["password"] = pw
    client.connect(**kwargs)
    return client


def run(client, cmd, timeout=240, check=True):
    _, out, err = client.exec_command(cmd, timeout=timeout)
    o = out.read().decode("utf-8", "replace")
    e = err.read().decode("utf-8", "replace")
    code = out.channel.recv_exit_status()
    if o.strip():
        print(o.rstrip())
    if e.strip():
        print("ERR:", e.rstrip(), file=sys.stderr)
    if check and code != 0:
        raise RuntimeError(f"remote command failed ({code}): {cmd[:80]}")
    return code


def build_tar():
    if not os.path.isdir(os.path.join(ROOT, "web", "dist")):
        raise SystemExit("缺少 web/dist，请先执行 VITE_BASE=/tw/ npm run build")
    with tarfile.open(TMP_TAR, "w:gz") as tar:
        for rel in ["package.json", "package-lock.json"]:
            p = os.path.join(ROOT, rel)
            if os.path.exists(p):
                tar.add(p, arcname=rel)
        for base in ["server/package.json", "server/src", "web/package.json", "web/dist"]:
            tar.add(os.path.join(ROOT, base), arcname=base)
    print(f"打包完成 {TMP_TAR} ({os.path.getsize(TMP_TAR) // 1024} KB)")


def inspect(client):
    run(client, "hostname; node -v; systemctl is-active peigexing nginx 2>&1; ls -d /opt/peigexing /opt/shared-auth /opt/fitness 2>&1; ss -lntp | grep -E ':87[0-9][0-9] ' || true")
    run(client, "grep -n 'listen 443\\|location = /tw\\|location /tw/' /etc/nginx/sites-available/peigexing || true")
    run(client, "curl -s -m 15 -o /dev/null -w 'speech.platform.bing.com -> %{http_code}\\n' 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/voices/list?trustedclienttoken=6A5AA1D4EAFF4E9FB37E23D68491D6F4' || true")


def deploy(client):
    build_tar()
    sftp = client.open_sftp()
    sftp.put(TMP_TAR, REMOTE_TAR)
    sftp.close()
    print("上传完成", REMOTE_TAR)

    script = f"""
set -e
APP={APP}
BK=/tmp/tingwen-backup-{STAMP}
mkdir -p "$BK"
if [ -d "$APP" ]; then cp -a "$APP" "$BK/tingwen" || true; fi
mkdir -p "$APP"
tar xzf {REMOTE_TAR} -C "$APP"

# .env：复用主站 /opt/peigexing/.env 里的 MySQL 与内网验票密钥，只写听文自己的端口与验票地址
python3 - <<'PY'
import re
# 听文自己的可选配置（v1.7 真人音色 / 硅基流动 CosyVoice2）：线上已配置的优先保留，其次沿用主站同名变量
REAL_KEYS = ["SILICONFLOW_API_KEY", "SILICONFLOW_BASE_URL", "TTS_REAL_MODEL"]
keys = ["MYSQL_HOST","MYSQL_PORT","MYSQL_USER","MYSQL_PASSWORD","MYSQL_DATABASE","MYSQL_POOL_LIMIT","AUTH_INTERNAL_SECRET"]
vals = {{}}
try:
    for line in open("/opt/peigexing/.env", encoding="utf-8"):
        m = re.match(r"^([A-Z0-9_]+)=(.*)$", line.strip())
        if m and (m.group(1) in keys or m.group(1) in REAL_KEYS):
            vals[m.group(1)] = line.strip()
except FileNotFoundError:
    pass
try:
    for line in open("/opt/tingwen/.env", encoding="utf-8"):
        m = re.match(r"^([A-Z0-9_]+)=(.*)$", line.strip())
        if m and m.group(1) in REAL_KEYS:
            vals[m.group(1)] = line.strip()
except FileNotFoundError:
    pass
out = ["# 由 deploy.py 自动生成：与主站共用 MySQL peigexing 库（只建 tw_* 表）", "PORT={APP_PORT}",
       "AUTH_VERIFY_URL=http://127.0.0.1:8787/api/auth/verify", "TTS_CONCURRENCY=1"]
for k in keys + REAL_KEYS:
    if k in vals:
        out.append(vals[k])
if "MYSQL_DATABASE" not in vals:
    out.append("MYSQL_DATABASE=peigexing")
open("/opt/tingwen/.env", "w", encoding="utf-8").write("\\n".join(out) + "\\n")
print("env keys:", [x.split("=")[0] for x in out if "=" in x and not x.startswith("#")])
PY

# 不把 tts-cache 打进发布包，但线上保留历史缓存
mkdir -p "$APP/server/tts-cache"

cd "$APP"
npm install --omit=dev --no-audit --no-fund
echo "auth-kit link: $(readlink -f node_modules/@peigexing/auth-kit || echo missing)"

NODE_BIN=$(command -v node)
cat > /etc/systemd/system/tingwen.service <<UNIT
[Unit]
Description=Tingwen (tw) article reader + TTS service
After=network.target mysql.service

[Service]
Type=simple
WorkingDirectory={APP}/server
ExecStart=$NODE_BIN src/index.js
Restart=always
RestartSec=3
Environment=NODE_ENV=production
Environment=TTS_CONCURRENCY=1

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable tingwen >/dev/null 2>&1 || true
systemctl restart tingwen
sleep 3
echo "tingwen.service: $(systemctl is-active tingwen)"
curl -s -m 8 http://127.0.0.1:{APP_PORT}/tw/api/health || true
echo
echo "tts probe: $(curl -s -m 40 -o /dev/null -w '%{{http_code}}' 'http://127.0.0.1:{APP_PORT}/tw/api/tts?voice=yujie&text=%E4%BD%A0%E5%A5%BD%EF%BC%8C%E6%AC%A2%E8%BF%8E%E6%9D%A5%E5%88%B0%E5%90%AC%E6%96%87')"
echo "backup=$BK"
"""
    run(client, "bash -s <<'EOS'\n" + script + "\nEOS", timeout=480)
    os.remove(TMP_TAR)


def config_nginx(client):
    """在 443 server 块的 location / 之前插入 /tw/ 反代（幂等，自动备份）"""
    py = f"""
import glob, os, re, shutil, sys
block = {NGINX_BLOCK!r}
targets = []
for p in ["/etc/nginx/sites-enabled/peigexing"] + glob.glob("/etc/nginx/conf.d/*.conf"):
    if os.path.isfile(p):
        real = os.path.realpath(p)
        txt = open(real, encoding="utf-8", errors="ignore").read()
        if "listen 443" in txt and real not in targets:
            targets.append(real)
if not targets:
    print("no nginx 443 conf found")
    sys.exit(1)
for real in targets:
    txt = open(real, encoding="utf-8").read()
    if "location /tw/" in txt:
        # 已配置过：只把 /tw/ 块里的反代端口同步成当前 APP_PORT（幂等）
        new_txt, n = re.subn(r"(location /tw/ \\{{[^}}]*?proxy_pass http://127\\.0\\.0\\.1:)\\d+(;)", lambda m: m.group(1) + "{APP_PORT}" + m.group(2), txt, count=1, flags=re.S)
        if n and new_txt != txt:
            shutil.copy2(real, "/tmp/tingwen-backup-{STAMP}-" + os.path.basename(real))
            open(real, "w", encoding="utf-8").write(new_txt)
            print("updated /tw/ proxy port ->", "{APP_PORT}", "in", real)
        else:
            print("already configured:", real)
        continue
    i443 = txt.find("listen 443")
    m = re.search(r"location\\s+/\\s*\\{{", txt[i443:])
    if not m:
        print("cannot locate 'location / {{' after listen 443 in", real)
        sys.exit(1)
    pos = i443 + m.start()
    shutil.copy2(real, "/tmp/tingwen-backup-{STAMP}-" + os.path.basename(real))
    new = txt[:pos] + block.strip("\\n") + "\\n\\n" + txt[pos:]
    open(real, "w", encoding="utf-8").write(new)
    print("inserted /tw/ block into", real)
"""
    run(client, "python3 - <<'PYEOF'\n" + py + "\nPYEOF")
    run(client, "nginx -t && systemctl reload nginx && echo 'nginx reloaded'")
    run(
        client,
        "curl -s -o /dev/null -w 'local https /tw/ -> %{http_code}\\n' -k https://127.0.0.1/tw/; "
        f"curl -s -m 8 -k https://127.0.0.1/tw/api/health; echo; "
        "curl -s -m 8 -k -o /dev/null -w 'main site /api/health -> %{http_code}\\n' https://127.0.0.1/api/health",
    )


def main():
    action = sys.argv[1] if len(sys.argv) > 1 else "deploy"
    client = connect()
    try:
        if action == "inspect":
            inspect(client)
        elif action == "deploy":
            inspect(client)
            deploy(client)
            config_nginx(client)
        elif action == "nginx":
            config_nginx(client)
        else:
            raise SystemExit(f"未知操作: {action}")
    finally:
        client.close()


if __name__ == "__main__":
    main()
