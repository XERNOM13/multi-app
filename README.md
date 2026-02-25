# Local conversion server

This project now includes a minimal Flask server to perform real conversions (Word ↔ PDF, JPG → PDF).

Requirements

Install required Python packages:

```powershell
python -m pip install -r requirements.txt
```

Notes:

- `docx2pdf` is optional and works on Windows when MS Word is installed. If not available, the server will try to use LibreOffice (`soffice`) CLI to convert between formats.
- For PDF → DOCX the server uses LibreOffice (`soffice`). Make sure LibreOffice is installed and on PATH for best results.

Run the server:

```powershell
python index.py
```

Open http://localhost:5000 in your browser, drag files to the converter area, then click "Convert" to perform the conversion and download results.

PowerShell tip: to change directory to the project folder use:

```powershell
cd "d:\my app"
```
