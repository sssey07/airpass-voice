@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 마음On 안드로이드 PWA + IR 브릿지 서버
echo.
echo  마음On 안드로이드 PWA + IR 브릿지 서버를 시작합니다...
echo  창에 표시되는 http://192.168.x.x:8765 주소를 폰 크롬에 입력하세요.
echo.
where python >nul 2>nul
if %errorlevel%==0 (
  python bridge_server.py --port 8765
) else (
  echo  [!] Python 3 이 설치되어 있지 않습니다.
  echo      https://www.python.org/downloads/ 에서 설치하시거나,
  echo      v2.3 패키지의 bridge_server.exe 를 사용하세요.
)
echo.
pause
