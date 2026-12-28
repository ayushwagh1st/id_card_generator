'use client'

import { useEffect, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import type { Driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import './model-head-walkthrough.css'

const dashboard = '/head/dashboard'
const volunteers = '/head/volunteers'
const seenKey = 'model-head-walkthrough-seen-v1'
const noModel = '[data-head-walkthrough="unassigned"]'

function hasSeenWalkthrough() {
  try {
    return localStorage.getItem(seenKey) === '1'
  } catch {
    return false
  }
}

function rememberWalkthrough() {
  try {
    localStorage.setItem(seenKey, '1')
  } catch {
    // The portal still works when the browser blocks storage.
  }
}

export function ModelHeadWalkthrough() {
  const pathname = usePathname()
  const router = useRouter()
  const started = useRef(false)
  const nextPage = useRef<{ href: string; step: number } | null>(null)

  useEffect(() => {
    const continuation = nextPage.current
    if (continuation && continuation.href !== pathname) {
      nextPage.current = null
      return
    }
    if (!continuation && (started.current || pathname !== dashboard || hasSeenWalkthrough())) return

    let cancelled = false
    let walkthrough: Driver | undefined

    function continueAt(activeWalkthrough: Driver, href: string, step: number) {
      nextPage.current = { href, step }
      activeWalkthrough.destroy()
      router.push(href)
    }

    void import('driver.js').then(({ driver }) => {
      if (cancelled) return
      nextPage.current = null
      started.current = true
      walkthrough = driver({
        popoverClass: 'model-head-walkthrough',
        showProgress: true,
        animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        overlayColor: 'rgb(8 20 29)',
        overlayOpacity: 0.6,
        overlayClickBehavior: 'none',
        stagePadding: 7,
        stageRadius: 7,
        disableActiveInteraction: true,
        waitForElement: 10_000,
        closeBtnLabel: 'Close walkthrough',
        onPopoverRender: (popover, { state, index }) => {
          if (state.activeElement?.matches(noModel)) {
            popover.description.textContent = index === 1
              ? 'Ask the Super Admin to assign your model. Then open My volunteers and select Add Volunteer to register someone.'
              : 'Once your model has volunteers, use the status filter in My volunteers to check Pending and Approved profiles.'
          }
        },
        onDestroyed: (element, _step, { reason }) => {
          if (!reason || reason === 'api' || reason === 'replaced') return
          rememberWalkthrough()
          if (element instanceof HTMLElement && element.isConnected) element.focus({ preventScroll: true })
        },
        steps: [
          {
            element: '[data-head-walkthrough="assignments"]',
            popover: {
              title: 'Check your assignments',
              description: 'Look under <strong>Your exhibition models</strong> to see which models you supervise. If a model is missing, ask the Super Admin to check your assignment.',
              side: 'bottom',
              onNextClick: (_element, _step, { driver }) => continueAt(driver, volunteers, 1),
            },
          },
          {
            element: `[data-head-walkthrough="registration"], ${noModel}`,
            popover: {
              title: 'Register a volunteer',
              description: 'Choose <strong>Add Volunteer</strong>. Enter the date of birth and contact details, select the languages spoken and the assigned model, then add a photo. <strong>Submit Volunteer</strong> sends the profile for approval.',
              side: 'left',
              onPrevClick: (_element, _step, { driver }) => continueAt(driver, dashboard, 0),
            },
          },
          {
            element: `[data-head-walkthrough="approvals"], ${noModel}`,
            popover: {
              title: 'Review volunteer approvals',
              description: 'Use the status filter to find <strong>Pending</strong> or <strong>Approved</strong> profiles. You can correct pending entries. After approval, ask the Super Admin to make any changes.',
              side: 'bottom',
            },
          },
        ],
      })
      walkthrough.drive(continuation?.step ?? 0)
    }).catch(error => {
      if (!cancelled) console.warn('Could not start the model-head walkthrough.', error)
    })

    return () => {
      cancelled = true
      if (walkthrough?.isActive()) walkthrough.destroy()
    }
  }, [pathname, router])

  return null
}
