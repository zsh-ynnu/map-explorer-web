@echo off
chcp 65001 >nul
title 地图探险家 - 本地预览
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   没有找到 Node.js。
  echo   请先安装 Node.js ^(https://nodejs.org^) 再运行本脚本，
  echo   或者把整个文件夹上传到任意静态网站托管后再访问。
  echo.
  pause
  exit /b 1
)

echo.
echo   正在启动本地预览服务器...
echo   浏览器会自动打开 http://127.0.0.1:5173/
echo   关闭本窗口即可停止服务。
echo.

start "" http://127.0.0.1:5173/
node tools/serve.mjs 5173
pause
