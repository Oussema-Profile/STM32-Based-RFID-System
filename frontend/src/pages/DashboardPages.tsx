import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Activity, AlertCircle, ArrowDownLeft, ArrowUpRight, Boxes, Cable,
  CheckCircle2, Clock3, DoorClosed, Package, Radio, Search, ShieldAlert,
  UserRound, Users, Wrench,
} from 'lucide-react'
import { apiRequest } from '../services/api'
import { useAuth } from '../auth/AuthContext'

type Tx = { id: number; transaction_code: string; operator_name: string; tool_name: string; tool_tag: string; action: string; occurred_at: string }
type Person = { id: number; username: string; full_name: string; employee_id: string; role: string; is_active: boolean; last_login: string | null }
type Summary = { source: string; total_tools: number; available_tools: number; checked_out_tools: number; attention_count: number; cabinet: { door_status: string; controller_status: string; rfid_status: string; last_activity: string }; total_users: number; total_transactions: number }

const demoTransactions: Tx[] = [
  { id: 1, transaction_code: 'TX-1048', operator_name: 'Ahmed Ben Ali', tool_name: 'Digital Multimeter', tool_tag: 'TOOL-001', action: 'Checkout', occurred_at: new Date().toISOString() },
  { id: 2, transaction_code: 'TX-1047', operator_name: 'Mohamed Trabelsi', tool_name: 'Cordless Drill', tool_tag: 'TOOL-004', action: 'Return', occurred_at: new Date(Date.now() - 11 * 60000).toISOString() },
  { id: 3, transaction_code: 'TX-1046', operator_name: 'Sami Gharbi', tool_name: 'Insulation Tester', tool_tag: 'TOOL-009', action: 'Checkout', occurred_at: new Date(Date.now() - 24 * 60000).toISOString() },
  { id: 4, transaction_code: 'TX-1045', operator_name: 'Ahmed Ben Ali', tool_name: 'Cabinet access', tool_tag: 'USER-012', action: 'Access', occurred_at: new Date(Date.now() - 31 * 60000).toISOString() },
]

const demoTools = [
  { id: 'TOOL-001', name: 'Digital Multimeter', category: 'Measurement', status: 'Checked out', assigned: 'Ahmed Ben Ali' },
  { id: 'TOOL-002', name: 'Voltage Tester', category: 'Measurement', status: 'Available', assigned: '—' },
  { id: 'TOOL-004', name: 'Cordless Drill', category: 'Power tools', status: 'Available', assigned: '—' },
  { id: 'TOOL-009', name: 'Insulation Tester', category: 'Measurement', status: 'Checked out', assigned: 'Sami Gharbi' },
  { id: 'TOOL-012', name: 'Precision Screwdriver Set', category: 'Hand tools', status: 'Verification', assigned: 'Unknown' },
]

function PageTitle({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-title-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}

function StatCard({ label, value, detail, icon: Icon, tone }: { label: string; value: string | number; detail: string; icon: typeof Boxes; tone: string }) {
  return <article className="stat-card"><div className="stat-card-top"><span>{label}</span><span className={`stat-icon ${tone}`}><Icon size={19} /></span></div><strong className="stat-value">{value}</strong><span className="stat-detail">{detail}</span></article>
}

function StatusPill({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`status-pill ${tone}`}><i />{children}</span>
}

function formatTime(value: string) {
  return new Date(value).toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function TransactionTable({ rows }: { rows: Tx[] }) {
  return <div className="table-scroll"><table className="data-table"><thead><tr><th>REFERENCE</th><th>OPERATOR</th><th>TOOL / EVENT</th><th>TAG ID</th><th>EVENT</th><th>TIME</th></tr></thead><tbody>
    {rows.map(row => <tr key={row.id}><td className="mono">{row.transaction_code}</td><td><span className="table-person"><span className="mini-avatar">{row.operator_name.split(' ').map(x => x[0]).slice(0, 2).join('')}</span>{row.operator_name}</span></td><td className="cell-strong">{row.tool_name}</td><td className="mono">{row.tool_tag}</td><td><StatusPill tone={row.action === 'Return' ? 'green' : row.action === 'Checkout' ? 'amber' : 'blue'}>{row.action}</StatusPill></td><td className="time-cell">{formatTime(row.occurred_at)}</td></tr>)}
    {rows.length === 0 && <tr><td colSpan={6} className="empty-table">No transactions to display.</td></tr>}
  </tbody></table></div>
}

export function OverviewPage() {
  const { user } = useAuth()
  const [summary, setSummary] = useState<Summary | null>(null)
  const [transactions, setTransactions] = useState<Tx[]>(demoTransactions)

  useEffect(() => {
    apiRequest<Summary>('/api/dashboard/summary').then(setSummary).catch(() => setSummary(null))
    apiRequest<Tx[]>('/api/transactions?limit=6').then(data => { if (data.length) setTransactions(data) }).catch(() => undefined)
  }, [])

  return <>
    <PageTitle eyebrow="MAINTENANCE OPERATIONS" title={`Good day, ${user?.full_name.split(' ')[0] ?? 'Operator'}`} description="Here is the current operational status of your maintenance cabinet." action={<span className="demo-badge"><span /> DEMONSTRATION DATA</span>} />
    <section className="stats-grid">
      <StatCard label="Total registered tools" value={summary?.total_tools ?? 24} detail="Items in inventory" icon={Boxes} tone="blue" />
      <StatCard label="Available in cabinet" value={summary?.available_tools ?? 21} detail="Ready for use" icon={CheckCircle2} tone="green" />
      <StatCard label="Currently checked out" value={summary?.checked_out_tools ?? 2} detail="Outside the cabinet" icon={Package} tone="amber" />
      <StatCard label="Needs attention" value={summary?.attention_count ?? 1} detail="Requires operator review" icon={ShieldAlert} tone="red" />
    </section>

    <section className="dashboard-grid">
      <article className="surface-card cabinet-card">
        <div className="card-heading"><div><h2>Cabinet status</h2><p>Hardware and access monitoring</p></div><StatusPill tone="blue">SIMULATION</StatusPill></div>
        <div className="cabinet-status-banner"><div className="cabinet-emblem"><DoorClosed size={25} /></div><div><strong>{summary?.cabinet.door_status ?? 'Closed'}</strong><span>Cabinet door status</span></div><StatusPill tone="green">Secured</StatusPill></div>
        <div className="hardware-list">
          <div><span><Cable size={16} /> STM32 controller</span><StatusPill tone="amber">Simulation</StatusPill></div>
          <div><span><Radio size={16} /> RFID reader</span><StatusPill tone="amber">Simulation</StatusPill></div>
          <div><span><Activity size={16} /> API connection</span><StatusPill tone="green">Connected</StatusPill></div>
        </div>
        <div className="card-footnote"><Clock3 size={14} /> {summary?.cabinet.last_activity ?? 'Awaiting real hardware events'}</div>
      </article>

      <article className="surface-card checkout-card">
        <div className="card-heading"><div><h2>Tools outside cabinet</h2><p>Current outstanding checkouts</p></div><span className="subtle-count">02 ACTIVE</span></div>
        <div className="checkout-row"><span className="tool-avatar"><Wrench size={18} /></span><div><strong>Digital Multimeter</strong><small>Ahmed Ben Ali · TOOL-001</small></div><StatusPill tone="amber">Out</StatusPill></div>
        <div className="checkout-row"><span className="tool-avatar"><Activity size={18} /></span><div><strong>Insulation Tester</strong><small>Sami Gharbi · TOOL-009</small></div><StatusPill tone="amber">Out</StatusPill></div>
        <div className="checkout-note"><AlertCircle size={15} /> Confirm return when each tool is detected back in the cabinet.</div>
      </article>
    </section>

    <section className="surface-card recent-card">
      <div className="card-heading"><div><h2>Recent activity</h2><p>Latest recorded access and tool movement events</p></div><a className="inline-link" href="/transactions">View all transactions <ArrowUpRight size={14} /></a></div>
      <TransactionTable rows={transactions.slice(0, 5)} />
    </section>
    <section className="alert-strip"><span className="alert-strip-icon"><AlertCircle size={18} /></span><div><strong>One item requires verification</strong><p>Precision Screwdriver Set · TOOL-012 · Confirm its physical location before closing the alert.</p></div><a href="/alerts">Review alert <ArrowUpRight size={14} /></a></section>
  </>
}

export function TransactionsPage() {
  const [rows, setRows] = useState<Tx[]>(demoTransactions)
  const [query, setQuery] = useState('')
  useEffect(() => { apiRequest<Tx[]>('/api/transactions?limit=100').then(data => { if (data.length) setRows(data) }).catch(() => undefined) }, [])
  const filtered = useMemo(() => rows.filter(row => [row.transaction_code, row.operator_name, row.tool_name, row.tool_tag, row.action].join(' ').toLowerCase().includes(query.toLowerCase())), [rows, query])
  return <><PageTitle eyebrow="AUDIT TRAIL" title="Transactions" description="Review who accessed the cabinet and which tools moved." /><section className="surface-card page-card"><div className="list-toolbar"><div><h2>Transaction history</h2><p>Recorded RFID activity</p></div><div className="search-input"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search transactions..." /></div></div><TransactionTable rows={filtered} /></section></>
}

export function InventoryPage() {
  const [query, setQuery] = useState('')
  const rows = demoTools.filter(tool => [tool.id, tool.name, tool.category, tool.assigned].join(' ').toLowerCase().includes(query.toLowerCase()))
  return <><PageTitle eyebrow="ASSET CONTROL" title="Tools inventory" description="Find a tool and immediately understand its availability." /><section className="surface-card page-card"><div className="list-toolbar"><div><h2>Registered tools</h2><p>Prototype inventory · sample records</p></div><div className="search-input"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search tool or tag..." /></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>TOOL ID</th><th>TOOL</th><th>CATEGORY</th><th>STATUS</th><th>ASSIGNED TO</th></tr></thead><tbody>{rows.map(tool => <tr key={tool.id}><td className="mono">{tool.id}</td><td className="cell-strong">{tool.name}</td><td>{tool.category}</td><td><StatusPill tone={tool.status === 'Available' ? 'green' : tool.status === 'Checked out' ? 'amber' : 'red'}>{tool.status}</StatusPill></td><td>{tool.assigned}</td></tr>)}</tbody></table></div></section></>
}

export function UsersPage() {
  const [rows, setRows] = useState<Person[]>([])
  const [error, setError] = useState('')
  useEffect(() => { apiRequest<Person[]>('/api/users').then(setRows).catch(err => setError(err.message)) }, [])
  return <><PageTitle eyebrow="ACCESS CONTROL" title="User accounts" description="Review personnel accounts and their assigned access roles." /><section className="surface-card page-card"><div className="list-toolbar"><div><h2>Personnel accounts</h2><p>Accounts are created by an administrator.</p></div><span className="subtle-count">{rows.length} ACCOUNTS</span></div>{error && <div className="inline-warning">{error}</div>}<div className="table-scroll"><table className="data-table"><thead><tr><th>PERSON</th><th>USERNAME</th><th>EMPLOYEE ID</th><th>ROLE</th><th>STATUS</th><th>LAST LOGIN</th></tr></thead><tbody>{rows.map(person => <tr key={person.id}><td className="cell-strong">{person.full_name}</td><td className="mono">{person.username}</td><td className="mono">{person.employee_id}</td><td><span className="role-tag">{person.role}</span></td><td><StatusPill tone={person.is_active ? 'green' : 'red'}>{person.is_active ? 'Active' : 'Disabled'}</StatusPill></td><td>{person.last_login ? formatTime(person.last_login) : 'Never'}</td></tr>)}</tbody></table></div></section></>
}

export function AlertsPage() {
  return <><PageTitle eyebrow="EXCEPTIONS & FOLLOW-UP" title="Alerts" description="Issues that need an operator or supervisor decision." /><section className="surface-card page-card"><div className="alert-record"><span className="alert-record-icon"><AlertCircle size={20} /></span><div><StatusPill tone="red">Verification required</StatusPill><h3>Unverified tool movement</h3><p>Precision Screwdriver Set · TOOL-012</p><small>Demonstration alert · Verify the tool physically and compare the RFID event before resolving.</small></div><span className="alert-time">Today · 09:48</span></div><div className="alert-record"><span className="alert-record-icon muted"><Radio size={20} /></span><div><StatusPill tone="amber">Simulation</StatusPill><h3>Hardware integration pending</h3><p>STM32 controller and RFID reader are not yet connected to this dashboard.</p><small>Replace simulation status after serial gateway integration and connection checks.</small></div></div></section></>
}

export function SettingsPage() {
  return <><PageTitle eyebrow="CONFIGURATION" title="System settings" description="Current environment and integration status." /><section className="surface-card page-card settings-list"><div><div><strong>Application language</strong><small>Interface language</small></div><span>English</span></div><div><div><strong>Authentication</strong><small>Individual username and password accounts</small></div><StatusPill tone="green">Enabled</StatusPill></div><div><div><strong>Data source</strong><small>Dashboard values are illustrative until hardware integration</small></div><StatusPill tone="amber">Simulation</StatusPill></div><div><div><strong>Database</strong><small>Local SQLite prototype</small></div><StatusPill tone="green">Configured</StatusPill></div></section></>
}
