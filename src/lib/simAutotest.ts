/** Simulator/TestFlight hook. Only runs when ?autotest=plate or window.__meallensStartAutotest(). */

function findLibraryInput(): HTMLInputElement | null {
  const inputs = Array.from(document.querySelectorAll('input[type="file"]'))
  return (
    inputs.find(
      (el): el is HTMLInputElement =>
        el instanceof HTMLInputElement && !el.hasAttribute('capture'),
    ) ?? null
  )
}

async function feedPlate(): Promise<void> {
  const input = findLibraryInput()
  if (!input) throw new Error('library file input not mounted')
  const res = await fetch('/test-plate.jpg')
  if (!res.ok) throw new Error(`test-plate.jpg HTTP ${res.status}`)
  const blob = await res.blob()
  const file = new File([blob], 'test-plate.jpg', {
    type: blob.type || 'image/jpeg',
  })
  const dt = new DataTransfer()
  dt.items.add(file)
  input.files = dt.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

export async function startSimAutotest(): Promise<void> {
  console.info('MEALLENS_AUTOTEST start')
  const deadline = Date.now() + 15_000
  while (Date.now() < deadline) {
    if (findLibraryInput()) {
      await feedPlate()
      console.info('MEALLENS_AUTOTEST fed')
      return
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('library file input never appeared')
}

export function installSimAutotest(): void {
  const w = window as unknown as { __meallensStartAutotest?: () => Promise<void> }
  w.__meallensStartAutotest = startSimAutotest
  const params = new URLSearchParams(window.location.search)
  if (params.get('autotest') === 'plate') {
    void startSimAutotest().catch((err) => {
      console.error('MEALLENS_AUTOTEST fail', err)
    })
  }
}
