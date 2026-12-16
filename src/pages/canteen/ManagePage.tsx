import { useState } from 'react'
import { tr } from '../../i18n'
import MenusTab from './MenusTab'
import CaterersTab from './CaterersTab'
import OrdersTab from './OrdersTab'
import ReportsTab from './ReportsTab'
import SettingsTab from './SettingsTab'

const TABS = ['orders', 'menus', 'caterers', 'reports', 'settings'] as const
type Tab = typeof TABS[number]

export default function ManagePage() {
  const [tab, setTab] = useState<Tab>('orders')
  return <div className="mx-auto max-w-5xl space-y-5">
    <h1 className="text-2xl font-semibold tracking-tight">{tr('k.manageTitle')}</h1>
    <div className="seg flex-wrap">{TABS.map(k => <button key={k} className={`seg-btn ${k === tab ? 'seg-btn-on' : ''}`} onClick={() => setTab(k)}>{tr('k.tab.' + k)}</button>)}</div>
    {tab === 'orders' && <OrdersTab />}{tab === 'menus' && <MenusTab />}{tab === 'caterers' && <CaterersTab />}{tab === 'reports' && <ReportsTab />}{tab === 'settings' && <SettingsTab />}
  </div>
}
