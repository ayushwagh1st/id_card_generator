'use client'

import type { ReactNode } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { ModelHeadWalkthrough } from './_components/ModelHeadWalkthrough'

export default function HeadLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell role="MODEL_HEAD">
      {children}
      <ModelHeadWalkthrough />
    </AppShell>
  )
}
