import { useState, useRef, useEffect, useCallback } from 'react'
import { ChevronRight, ChevronLeft, Server } from 'lucide-react'

import { IconButton } from '@/shared/ui/icon-button'
import { useI18n } from '@/shared/lib/i18n'
import { ResourceTree } from './ResourceTree'

const LS_WIDTH = 'sidebar-width'
const LS_COLLAPSED = 'sidebar-collapsed'

function readWidth(): number {
  const v = localStorage.getItem(LS_WIDTH)
  const n = v ? Number(v) : NaN
  return Number.isFinite(n) && n >= 240 && n <= 520 ? n : 288
}

function readCollapsed(): boolean {
  return localStorage.getItem(LS_COLLAPSED) === 'true'
}

interface Props {
  profileId: string | null
  profileName: string | null
  selectedTenant: string | null
  selectedNamespace: string | null
  onNamespaceSelect: (tenant: string, namespace: string) => void
}

export function Sidebar({
  profileId,
  profileName,
  selectedTenant,
  selectedNamespace,
  onNamespaceSelect,
}: Props) {
  const { t } = useI18n()

  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [width, setWidth] = useState(readWidth)
  const isDragging = useRef(false)
  const dragStartX = useRef(0)
  const dragStartWidth = useRef(0)
  const widthRef = useRef(width)

  const toggleCollapsed = useCallback((value: boolean) => {
    setCollapsed(value)
    localStorage.setItem(LS_COLLAPSED, String(value))
  }, [])

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return
      const delta = e.clientX - dragStartX.current
      const newWidth = Math.min(520, Math.max(240, dragStartWidth.current + delta))
      widthRef.current = newWidth
      setWidth(newWidth)
    }
    const onMouseUp = () => {
      if (!isDragging.current) return
      isDragging.current = false
      localStorage.setItem(LS_WIDTH, String(widthRef.current))
    }
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    return () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }
  }, [])

  return (
    <aside
      className="relative flex h-full flex-col border-r border-border shrink-0"
      style={{ width: collapsed ? 40 : width, transition: 'width 150ms' }}
    >
      {collapsed ? (
        <div className="flex h-full items-center justify-center">
          <IconButton
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => toggleCollapsed(false)}
            tooltip={t('Expand sidebar')}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-3 py-2">
            <div className="min-w-0">
              <span className="block text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t('Resources')}
              </span>
              {profileName && (
                <span className="block truncate text-[10px] text-muted-foreground/70">
                  {profileName}
                </span>
              )}
            </div>
            <div className="flex items-center gap-0.5">
              <IconButton
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => toggleCollapsed(true)}
                tooltip={t('Collapse sidebar')}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          </div>

          <div className="min-h-0 flex-1">
            {profileId && profileName ? (
              <ResourceTree
                profileId={profileId}
                profileName={profileName}
                selectedTenant={selectedTenant}
                selectedNamespace={selectedNamespace}
                onNamespaceSelect={onNamespaceSelect}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-muted-foreground">
                <Server className="h-5 w-5" />
                <p>{t('Select a config from the top bar to browse resources.')}</p>
              </div>
            )}
          </div>
        </>
      )}

      {/* Drag handle for resize */}
      {!collapsed && (
        <div
          className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/30 transition-colors"
          onMouseDown={(e) => {
            isDragging.current = true
            dragStartX.current = e.clientX
            dragStartWidth.current = width
          }}
        />
      )}

    </aside>
  )
}
