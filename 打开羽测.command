#!/bin/zsh
# Double-click from Finder, or reuse a server already running on this Mac.
set -eu
cd "${0:A:h}"
export PATH="$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://127.0.0.1:${ZHIHENG_PORT:-17640}/"
feather_ready() {
  curl --noproxy '*' -fsS --max-time 1 "${url}mark.svg" 2>/dev/null | cmp -s - web/mark.svg
}
if feather_ready; then
  open "$url"
  exit 0
fi
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'; then
  echo '请安装 Node.js 22 或更新版本后再打开羽测。'
  exit 1
fi
if ! node -e 'require.resolve("promptfoo"); require.resolve("@opentelemetry/api")' 2>/dev/null; then
  echo "请在项目文件夹中运行 npm install 安装依赖。"
  exit 1
fi
if curl --noproxy '*' --silent --max-time 1 -o /dev/null "$url"; then
  echo "端口已被其他服务使用，请检查 $url"
  exit 1
fi
(
  for try in {1..60}; do
    sleep 0.25
    if feather_ready; then open "$url"; exit 0; fi
  done
) &
echo '保持本窗口打开即可使用羽测。按 Control + C 停止本次服务。'
exec node server.cjs
