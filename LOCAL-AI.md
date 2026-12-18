# BERT Dashboard 0.2.0 — local-first desktop

- All 21 assistant workflows are available without application credit balances or paywalls.
- Ollama is the default desktop provider. Only http://127.0.0.1:11434 is used; installed models marked as cloud are excluded. No model is downloaded automatically.
- The runtime panel shows actual /api/tags latency, installed model size and metadata, last request duration and, when returned by Ollama, generation speed.
- Gemini is an explicitly selected alternative. Set the key in the runtime panel (memory only) or set GEMINI_API_KEY before starting the app. Google may charge API usage independently. Image generation and live, grounded web research still require Gemini. No automatic cloud fallback.
- Local structured responses use JSON Schema; local chat displays a complete response when ready, rather than token streaming. Existing simulated workflow steps are not real model training or external research.
- Desktop API requests run in the main process through a restricted IPC bridge. Tailwind is bundled locally and desktop renderer network access is blocked by CSP.

## Rebuild on Windows (PowerShell 5.1+)
From a Git checkout, run the script below. It never changes branches, installs global programs, downloads models, installs the built application, or modifies user data. Node 24 recommended.
```powershell
powershell -NoProfile -File scripts/windows/build-local-ai.ps1
```
The unpacked app is placed in release\win-unpacked. Run BERT Dashboard.exe.
For the optional packaged GUI check, run the exe with --smoke-test; exit code 0 means the header and preload initialized.
