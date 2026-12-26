@echo off
chcp 65001 >nul
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Нужны права администратора. Сейчас появится запрос UAC - нажмите "Да".
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
echo Добавляю правило брандмауэра для порта 3000...
netsh advfirewall firewall delete rule name="Football Analyzer TCP 3000" >nul 2>&1
netsh advfirewall firewall add rule name="Football Analyzer TCP 3000" dir=in action=allow protocol=TCP localport=3000 profile=any
if %errorlevel%==0 (
  echo Готово: порт 3000 открыт для входящих подключений.
) else (
  echo Не удалось добавить правило. Возможно, запрещает политика организации.
)
echo.
pause
