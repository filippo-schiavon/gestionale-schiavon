@echo off
echo ============================================
echo   Falegnameria Schiavon - Gestionale
echo ============================================
echo.

:: Controlla se node_modules esiste, se no fa npm install
IF NOT EXIST "node_modules\" (
    echo Prima installazione - scarico i pacchetti necessari...
    echo Attendere qualche minuto...
    echo.
    npm install
    echo.
    echo Installazione completata!
    echo.
)

echo Avvio il gestionale...
echo Il browser si aprira' automaticamente su http://localhost:3000
echo.
echo Per chiudere il programma premi CTRL+C in questa finestra.
echo.
npm run dev
pause
