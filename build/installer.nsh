; Extra steps for the Clawd installer (electron-builder NSIS).
; On uninstall, take Clawd's hooks out of Claude Code's settings. Skipped when an update replaces the old version,
; because the new Clawd puts them back on its first start anyway.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --uninstall-hooks'
  ${endIf}
!macroend
