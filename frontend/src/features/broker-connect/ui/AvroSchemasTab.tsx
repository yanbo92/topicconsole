import { FolderOpen, Loader2 } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { IconButton } from '@/shared/ui/icon-button'
import { Input } from '@/shared/ui/input'
import { useI18n } from '@/shared/lib/i18n'
import { PickAvroSchemaFile } from '@shared/api'
import type { AvroSchemaMapping } from '@entities/profile'

export type AvroSchemaErrors = Record<number, string>

interface Props {
  mappings: AvroSchemaMapping[]
  errors: AvroSchemaErrors
  onChange: (mappings: AvroSchemaMapping[]) => void
  onErrorsChange: (errors: AvroSchemaErrors) => void
  onSave: () => void
  saving: boolean
}

export function validateAvroSchemaMappings(mappings: AvroSchemaMapping[], t: (key: string) => string): AvroSchemaErrors {
  const errors: AvroSchemaErrors = {}

  mappings.forEach((mapping, index) => {
    if (!mapping.topicPattern.trim()) {
      errors[index] = t('Topic pattern is missing in this config')
      return
    }
    if (!mapping.schemaPath.trim()) {
      errors[index] = t('Schema file is required')
    }
  })

  return errors
}

export function AvroSchemasTab({
  mappings,
  errors,
  onChange,
  onErrorsChange,
  onSave,
  saving,
}: Props) {
  const { t } = useI18n()

  const updateSchemaPath = (index: number, schemaPath: string) => {
    const next = mappings.map((mapping, itemIndex) => (
      itemIndex === index ? { ...mapping, schemaPath } : mapping
    ))
    onChange(next)
    if (errors[index]) {
      const rest = { ...errors }
      delete rest[index]
      onErrorsChange(rest)
    }
  }

  const browseSchema = async (index: number) => {
    const schemaPath = await PickAvroSchemaFile()
    if (!schemaPath) return
    updateSchemaPath(index, schemaPath)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-3 min-w-0">
        <p className="text-sm font-medium">{t('Local Avro schemas')}</p>
        <p className="text-xs text-muted-foreground">
          {t('Choose local Avro schema files for mappings already defined in this config.')}
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {mappings.length === 0 ? (
          <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            {t('No schema mappings. Add topic patterns in .topicconsole.json first.')}
          </p>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] gap-2 px-1 text-[11px] font-medium text-muted-foreground">
              <span>{t('Topic Pattern')}</span>
              <span>{t('Schema File')}</span>
              <span className="text-right">{t('Browse')}</span>
            </div>
            {mappings.map((mapping, index) => (
              <div key={`${mapping.topicPattern}-${index}`} className="space-y-1 rounded-md border border-border p-2">
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] gap-2">
                  <div className="flex h-8 min-w-0 items-center rounded-md border border-input bg-muted/30 px-2 text-xs">
                    <span className="truncate" title={mapping.topicPattern}>
                      {mapping.topicPattern || t('(missing topic pattern)')}
                    </span>
                  </div>
                  <Input
                    value={mapping.schemaPath}
                    onChange={(event) => updateSchemaPath(index, event.target.value)}
                    placeholder="/schemas/topic.avsc"
                    className="h-8 text-xs"
                  />
                  <IconButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => void browseSchema(index)}
                    tooltip={t('Browse for schema file')}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
                {errors[index] && (
                  <p className="text-xs text-destructive">{errors[index]}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex shrink-0 justify-end border-t pt-4">
        <Button type="button" onClick={onSave} disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="animate-spin" />
              {t('Saving...')}
            </>
          ) : (
            t('Save')
          )}
        </Button>
      </div>
    </div>
  )
}
