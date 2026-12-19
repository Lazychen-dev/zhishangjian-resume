#!/bin/zsh
cd "${0:A:h}" || exit 1

resume_address="http://127.0.0.1:5173/"
resume_is_ready() {
  /usr/bin/curl --silent --fail --max-time 2 "$resume_address" | /usr/bin/grep -q '<title>纸上见'
}
if resume_is_ready; then
  /usr/bin/open "$resume_address"
  exit 0
fi
resume_node="$(command -v node)"
if [[ ! -x "$resume_node" ]]; then
  for candidate in /opt/homebrew/bin/node /usr/local/bin/node; do
    if [[ -x "$candidate" ]]; then
      resume_node="$candidate"
      break
    fi
  done
fi
if [[ ! -x "$resume_node" || ! -d node_modules/vite || ! -d node_modules/vue || ! -d node_modules/playwright-core ]]; then
  if [[ -f dist/app.js ]]; then
    print "缺少本机运行环境，将打开已构建的离线版。离线版的草稿单独保存。"
    /usr/bin/open index.html
    exit 0
  fi
  print "请先安装 Node.js 22.19 或更高版本，在项目目录运行 npm ci，然后重新打开。"
  exit 1
fi
print "正在启动纸上见。使用期间请保留这个窗口，按 Control + C 可以停止服务。"
(
  for attempt in {1..35}; do
    sleep 0.3
    if resume_is_ready; then
      /usr/bin/open "$resume_address"
      break
    fi
  done
) &
PORT=5173 exec "$resume_node" server.js
