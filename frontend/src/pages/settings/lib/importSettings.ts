export interface SettingsImportResult {
  cancelled: boolean
  imported: number
  skipped: number
}

interface SettingsImportDependencies {
  importSettings: () => Promise<SettingsImportResult>
  loadProfiles: () => Promise<void>
  notifySuccess: () => void
  notifyFailure: (error: unknown) => void
}

export async function runSettingsImport({
  importSettings,
  loadProfiles,
  notifySuccess,
  notifyFailure,
}: SettingsImportDependencies): Promise<void> {
  try {
    const result = await importSettings()
    if (result.cancelled || result.imported === 0) return

    await loadProfiles()
    notifySuccess()
  } catch (error) {
    notifyFailure(error)
  }
}
