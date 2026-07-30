export interface SettingsExportResult {
  cancelled: boolean
}

interface SettingsExportDependencies {
  exportSettings: () => Promise<SettingsExportResult>
  notifySuccess: () => void
  notifyFailure: (error: unknown) => void
}

export async function runSettingsExport({
  exportSettings,
  notifySuccess,
  notifyFailure,
}: SettingsExportDependencies): Promise<void> {
  try {
    const result = await exportSettings()
    if (result.cancelled) return

    notifySuccess()
  } catch (error) {
    notifyFailure(error)
  }
}
