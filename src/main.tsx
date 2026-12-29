import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { cloudPullAndRestore, loadCloudSession } from './utils/cloudVaultSync'
import { getActiveAccountId, setActiveAccountId } from './utils/storage'

async function start() {
  const root = document.getElementById('root')!
  const accountId = getActiveAccountId()
  if (accountId && loadCloudSession(accountId)) {
    root.textContent = '正在同步学习进度…'
    try {
      const result = await cloudPullAndRestore(accountId)
      if (!result.ok) setActiveAccountId(null)
    } catch {
      setActiveAccountId(null)
    }
  }
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
void start()
