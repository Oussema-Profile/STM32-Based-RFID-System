
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Activity,
  AlertCircle,
  Boxes,
  Cable,
  CheckCircle2,
  Clock3,
  DoorClosed,
  Package,
  Radio,
  Search,
  ShieldAlert,
  Wrench,
} from 'lucide-react'
import { usePolling } from '../services/usePolling'
import { useAuth } from '../auth/AuthContext'

type Tx = {
  id: number
  transaction_code: string
  operator_name: string
  tool_name: string
  tool_tag: string
  action: string
  occurred_at: string
}

type ActiveCheckout = {
  transaction_id: number
  tool_name: string
  tool_reference: string
  employee_name: string
  purpose: string
  checkout_time: string
  expected_return_time: string | null
}

type OperationalAlert = {
  alert_id: number
  tool_id: number
  transaction_id: number | null
  alert_type: string
  message: string
  created_at: string
  resolved_at: string | null
  tool_reference: string | null
  tool_name: string | null
}

type MaintenanceRecord = {
  maintenance_id: number
  tool_id: number
  performed_by: number
  start_time: string
  completion_time: string | null
  description: string | null
  tool_reference: string | null
  tool_name: string | null
  performed_by_name: string | null
}

type Person = {
  id: number
  username: string
  full_name: string
  employee_id: string
  role: string
  is_active: boolean
  last_login: string | null
}

type Summary = {
  source: string
  total_tools: number
  available_tools: number
  checked_out_tools: number
  attention_count: number
  active_transactions: number
  cabinet: {
    door_status: string
    controller_status: string
    rfid_status: string
    last_activity: string
  }
  total_users: number
  total_transactions: number
}

type Tool = {
  tool_id: number
  tool_reference: string
  tool_name: string
  status: string
  accumulated_work_hours: number
  hours_since_maintenance: number
  maintenance_interval_hours: number | null
  last_maintenance_date: string | null
}

function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="page-title-row">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  )
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string
  value: string | number
  detail: string
  icon: typeof Boxes
  tone: string
}) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span>{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon size={19} />
        </span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  )
}

function StatusPill({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: string
}) {
  return (
    <span className={`status-pill ${tone}`}>
      <i />
      {children}
    </span>
  )
}

function formatTime(value: string) {
  return new Date(value).toLocaleString([], {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}


function TransactionTable({ rows }: { rows: Tx[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>EMPLOYEE</th>
            <th>TOOL</th>
            <th>TRANSACTION</th>
            <th>DATE & TIME</th>
          </tr>
        </thead>

        <tbody>
          {rows.map(row => (
            <tr key={row.id}>
              <td>
                <span className="table-person">
                  <span className="mini-avatar">
                    {row.operator_name
                      .split(' ')
                      .map(x => x[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                  {row.operator_name}
                </span>
              </td>

              <td>
                <div className="cell-strong">{row.tool_name}</div>
                <span className="mono">{row.tool_tag}</span>
              </td>

              <td>
                <StatusPill
                  tone={
                    row.action.startsWith('RETURN')
                      ? 'green'
                      : row.action.startsWith('CHECKOUT')
                        ? 'amber'
                        : 'blue'
                  }
                >
                  {row.action}
                </StatusPill>
              </td>

              <td className="time-cell">
                {formatTime(row.occurred_at)}
              </td>
            </tr>
          ))}

          {rows.length === 0 && (
            <tr>
              <td colSpan={4} className="empty-table">
                No transactions to display.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// ============================================================
// OVERVIEW
// ============================================================

export function OverviewPage() {
  const { user } = useAuth()

  const [summary, setSummary] = useState<Summary | null>(null)
  const [summaryError, setSummaryError] = useState('')

  const [activeCheckouts, setActiveCheckouts] = useState<ActiveCheckout[]>([])
  const [checkoutError, setCheckoutError] = useState('')

  usePolling<Summary>(
    '/api/dashboard/summary',
    data => {
      setSummary(data)
      setSummaryError('')
    },
    err => {
      setSummaryError(err.message || 'Unable to load dashboard summary.')
    },
  )

  usePolling<ActiveCheckout[]>(
    '/api/active-checkouts',
    data => {
      setActiveCheckouts(data)
      setCheckoutError('')
    },
    err => {
      setCheckoutError(err.message || 'Unable to load outstanding transactions.')
    },
  )

  return (
    <>
      <PageTitle
        eyebrow="MAINTENANCE OPERATIONS"
        title={`Good day, ${user?.full_name ?? 'Operator'}`}
        description="Current figures from the STM32 operational database."
        action={
          <StatusPill tone={summary ? 'green' : 'neutral'}>
            {summary ? 'LIVE DATABASE' : 'CONNECTING'}
          </StatusPill>
        }
      />

      {summaryError && (
        <div className="inline-warning">
          Unable to load dashboard data: {summaryError}
        </div>
      )}

      <section className="stats-grid">
        <StatCard
          label="Total registered tools"
          value={summary?.total_tools ?? '?'}
          detail="Registered inventory"
          icon={Boxes}
          tone="blue"
        />

        <StatCard
          label="Available tools"
          value={summary?.available_tools ?? '?'}
          detail="Ready for use"
          icon={CheckCircle2}
          tone="green"
        />

        <StatCard
          label="Currently checked out"
          value={summary?.checked_out_tools ?? '?'}
          detail="Tools outside the cabinet"
          icon={Package}
          tone="amber"
        />

        <StatCard
          label="Unresolved alerts"
          value={summary?.attention_count ?? '?'}
          detail="Open operational alerts"
          icon={ShieldAlert}
          tone="red"
        />
      </section>

      <section className="dashboard-grid">
        <article className="surface-card checkout-card">
          <div className="card-heading">
            <div>
              <h2>Outstanding transactions</h2>
              <p>Tools not yet returned to the cabinet</p>
            </div>

            <span className="subtle-count">
              {activeCheckouts.length} OPEN
            </span>
          </div>

          {checkoutError && (
            <div className="inline-warning">
              Unable to load outstanding transactions: {checkoutError}
            </div>
          )}

          {!checkoutError && activeCheckouts.length === 0 && (
            <div className="checkout-note">
              <CheckCircle2 size={18} />
              No outstanding transactions
            </div>
          )}

          {activeCheckouts.length > 0 && (
            <div className="active-checkout-list">
              {activeCheckouts.map(checkout => (
                <div
                  className="checkout-row"
                  key={checkout.transaction_id}
                >
                  <span className="tool-avatar">
                    <Wrench size={18} />
                  </span>

                  <div className="checkout-details">
                    <strong>
                      {checkout.tool_reference} · {checkout.tool_name}
                    </strong>

                    <small>
                      Assigned to: {checkout.employee_name}
                    </small>

                    <small>
                      Purpose: {checkout.purpose.replaceAll('_', ' ')}
                    </small>

                    <small>
                      Checked out: {formatTime(checkout.checkout_time)}
                    </small>

                    <small>
                      Expected return:{' '}
                      {checkout.expected_return_time
                        ? formatTime(checkout.expected_return_time)
                        : 'Not specified'}
                    </small>
                  </div>

                  <StatusPill tone="amber">
                    OPEN
                  </StatusPill>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
    </>
  )
}

// ============================================================
// TRANSACTIONS
// ============================================================

export function TransactionsPage() {
  const [rows, setRows] = useState<Tx[]>([])
  const [query, setQuery] = useState('')

  usePolling<Tx[]>('/api/transactions?limit=100', setRows)

  const filtered = useMemo(
    () =>
      rows.filter(row =>
        [
          row.transaction_code,
          row.operator_name,
          row.tool_name,
          row.tool_tag,
          row.action,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [rows, query],
  )

  return (
    <>
      <PageTitle
        eyebrow="AUDIT TRAIL"
        title="Transactions"
        description="Review who accessed the cabinet and which tools moved."
      />

      <section className="surface-card page-card">
        <div className="list-toolbar">
          <div>
            <h2>Transaction history</h2>
            <p>Recorded RFID activity</p>
          </div>

          <div className="search-input">
            <Search size={16} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search transactions..."
            />
          </div>
        </div>

        <TransactionTable rows={filtered} />
      </section>
    </>
  )
}

// ============================================================
// INVENTORY AND MAINTENANCE
// ============================================================

export function InventoryPage() {
  const [rows, setRows] = useState<Tool[]>([])
  const [maintenanceRows, setMaintenanceRows] = useState<MaintenanceRecord[]>([])
  const [query, setQuery] = useState('')

  const [loading, setLoading] = useState(true)
  const [maintenanceLoading, setMaintenanceLoading] = useState(true)

  const [error, setError] = useState('')
  const [maintenanceError, setMaintenanceError] = useState('')

  usePolling<Tool[]>(
    '/api/tools',
    data => {
      setRows(data)
      setError('')
      setLoading(false)
    },
    err => {
      setError(err.message || 'Unable to load STM32 inventory.')
      setLoading(false)
    },
  )

  usePolling<MaintenanceRecord[]>(
    '/api/maintenance?limit=100',
    data => {
      setMaintenanceRows(data)
      setMaintenanceError('')
      setMaintenanceLoading(false)
    },
    err => {
      setMaintenanceError(err.message || 'Unable to load maintenance history.')
      setMaintenanceLoading(false)
    },
  )

  const filtered = useMemo(
    () =>
      rows.filter(tool =>
        [
          tool.tool_reference,
          tool.tool_name,
          tool.status,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [rows, query],
  )

  function statusLabel(status: string) {
    return status.replace(/_/g, ' ')
  }

  function statusTone(status: string) {
    if (status === 'AVAILABLE') return 'green'
    if (status === 'CHECKED_OUT') return 'amber'
    return 'red'
  }

  return (
    <>
      <PageTitle
        eyebrow="ASSET CONTROL"
        title="Tools inventory"
        description="Live inventory from the STM32 tool cabinet."
      />

      <section className="surface-card page-card">
        <div className="list-toolbar">
          <div>
            <h2>Registered tools</h2>
            <p>STM32 operational database</p>
          </div>

          <div className="search-input">
            <Search size={16} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search tool or tag..."
            />
          </div>
        </div>

        {error && (
          <div className="inline-warning">
            {error}
          </div>
        )}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>TOOL ID</th>
                <th>TOOL</th>
                <th>STATUS</th>
                <th>ACCUMULATED HOURS</th>
                <th>HOURS SINCE MAINTENANCE</th>
                <th>MAINTENANCE INTERVAL</th>
                <th>LAST MAINTENANCE</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="empty-table">
                    Loading STM32 inventory...
                  </td>
                </tr>
              ) : (
                filtered.map(tool => (
                  <tr key={tool.tool_id}>
                    <td className="mono">
                      {tool.tool_reference}
                    </td>

                    <td className="cell-strong">
                      {tool.tool_name}
                    </td>

                    <td>
                      <StatusPill tone={statusTone(tool.status)}>
                        {statusLabel(tool.status)}
                      </StatusPill>
                    </td>

                    <td>
                      {tool.accumulated_work_hours.toFixed(2)} h
                    </td>

                    <td>
                      {tool.hours_since_maintenance.toFixed(2)} h
                    </td>

                    <td>
                      {tool.maintenance_interval_hours == null
                        ? 'Not configured'
                        : `${tool.maintenance_interval_hours} h`}
                    </td>

                    <td>
                      {tool.last_maintenance_date ?? 'Not recorded'}
                    </td>
                  </tr>
                ))
              )}

              {!loading && !error && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-table">
                    No tools found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surface-card page-card">
        <div className="list-toolbar">
          <div>
            <h2>Maintenance history</h2>
            <p>Recorded maintenance activity from the STM32 database.</p>
          </div>

          <span className="subtle-count">
            {maintenanceRows.length} RECORDS
          </span>
        </div>

        {maintenanceError && (
          <div className="inline-warning">
            {maintenanceError}
          </div>
        )}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>RECORD</th>
                <th>TOOL</th>
                <th>PERFORMED BY</th>
                <th>START TIME</th>
                <th>COMPLETION TIME</th>
                <th>DURATION</th>
                <th>STATUS</th>
                <th>DESCRIPTION</th>
              </tr>
            </thead>

            <tbody>
              {maintenanceLoading ? (
                <tr>
                  <td colSpan={8} className="empty-table">
                    Loading maintenance history...
                  </td>
                </tr>
              ) : (
                maintenanceRows.map(record => {
                  const completed = Boolean(record.completion_time)

                  const startMs = new Date(record.start_time).getTime()

                  const completionMs = record.completion_time
                    ? new Date(record.completion_time).getTime()
                    : null

                  const durationSeconds = completionMs === null
                    ? null
                    : Math.round((completionMs - startMs) / 1000)

                  const validDuration =
                    durationSeconds !== null &&
                    Number.isFinite(durationSeconds) &&
                    durationSeconds >= 0

                  const durationLabel = validDuration
                    ? durationSeconds! < 60
                      ? `${durationSeconds} sec`
                      : `${Math.floor(durationSeconds! / 60)} min ${durationSeconds! % 60} sec`
                    : completionMs === null
                      ? 'In progress'
                      : 'Invalid timestamps'

                  return (
                    <tr key={record.maintenance_id}>
                      <td className="mono">
                        #{record.maintenance_id}
                      </td>

                      <td className="cell-strong">
                        {record.tool_reference ?? `Tool ${record.tool_id}`}
                        {record.tool_name ? ` - ${record.tool_name}` : ''}
                      </td>

                      <td>
                        {record.performed_by_name ?? `User ${record.performed_by}`}
                      </td>

                      <td>
                        {formatTime(record.start_time)}
                      </td>

                      <td>
                        {record.completion_time
                          ? formatTime(record.completion_time)
                          : 'Not completed'}
                      </td>

                      <td>{durationLabel}</td>

                      <td>
                        <StatusPill tone={completed ? 'green' : 'amber'}>
                          {completed ? 'COMPLETED' : 'IN PROGRESS'}
                        </StatusPill>
                      </td>

                      <td>
                        {record.description?.trim() || 'No description provided'}
                      </td>
                    </tr>
                  )
                })
              )}

              {!maintenanceLoading &&
                !maintenanceError &&
                maintenanceRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="empty-table">
                      No maintenance records found.
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

// ============================================================
// USERS
// ============================================================

export function UsersPage() {
  const [rows, setRows] = useState<Person[]>([])
  const [error, setError] = useState('')

  usePolling<Person[]>(
    '/api/users',
    data => {
      setRows(data)
      setError('')
    },
    err => {
      setError(err.message || 'Unable to load user accounts.')
    },
  )

  return (
    <>
      <PageTitle
        eyebrow="ACCESS CONTROL"
        title="User accounts"
        description="Review personnel accounts and their assigned access roles."
      />

      <section className="surface-card page-card">
        <div className="list-toolbar">
          <div>
            <h2>Personnel accounts</h2>
            <p>Accounts are created by an administrator.</p>
          </div>

          <span className="subtle-count">
            {rows.length} ACCOUNTS
          </span>
        </div>

        {error && (
          <div className="inline-warning">
            {error}
          </div>
        )}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>PERSON</th>
                <th>USERNAME</th>
                <th>EMPLOYEE ID</th>
                <th>ROLE</th>
                <th>STATUS</th>
                <th>LAST LOGIN</th>
              </tr>
            </thead>

            <tbody>
              {rows.map(person => (
                <tr key={person.id}>
                  <td className="cell-strong">
                    {person.full_name}
                  </td>

                  <td className="mono">
                    {person.username}
                  </td>

                  <td className="mono">
                    {person.employee_id}
                  </td>

                  <td>
                    <span className="role-tag">
                      {person.role}
                    </span>
                  </td>

                  <td>
                    <StatusPill tone={person.is_active ? 'green' : 'red'}>
                      {person.is_active ? 'Active' : 'Disabled'}
                    </StatusPill>
                  </td>

                  <td>
                    {person.last_login
                      ? formatTime(person.last_login)
                      : 'Never'}
                  </td>
                </tr>
              ))}

              {rows.length === 0 && !error && (
                <tr>
                  <td colSpan={6} className="empty-table">
                    No user accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

// ============================================================
// ALERTS
// ============================================================

export function AlertsPage() {
  const [alerts, setAlerts] = useState<OperationalAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  usePolling<OperationalAlert[]>(
    '/api/alerts',
    data => {
      setAlerts(data)
      setError('')
      setLoading(false)
    },
    err => {
      setError(err.message || 'Unable to load operational alerts.')
      setLoading(false)
    },
  )

  const unresolvedCount = alerts.filter(
    alert => !alert.resolved_at,
  ).length

  return (
    <>
      <PageTitle
        eyebrow="EXCEPTIONS & FOLLOW-UP"
        title="Alerts"
        description="Live alerts from the STM32 operational database."
        action={
          <StatusPill tone={unresolvedCount > 0 ? 'red' : 'green'}>
            {unresolvedCount} OPEN
          </StatusPill>
        }
      />

      {error && (
        <div className="inline-warning">
          Unable to load operational alerts: {error}
        </div>
      )}

      <section className="surface-card page-card">
        {loading && (
          <p>Loading operational alerts...</p>
        )}

        {!loading && !error && alerts.length === 0 && (
          <div className="alert-record">
            <span className="alert-record-icon muted">
              <CheckCircle2 size={20} />
            </span>

            <div>
              <StatusPill tone="green">
                All clear
              </StatusPill>

              <h3>No operational alerts</h3>

              <p>
                There are currently no recorded alerts in the STM32 database.
              </p>
            </div>
          </div>
        )}

        {alerts.map(alert => {
          const resolved = Boolean(alert.resolved_at)
          const alertLabel = alert.alert_type.replaceAll('_', ' ')

          return (
            <div className="alert-record" key={alert.alert_id}>
              <span className={`alert-record-icon ${resolved ? 'muted' : ''}`}>
                <AlertCircle size={20} />
              </span>

              <div>
                <StatusPill tone={resolved ? 'green' : 'red'}>
                  {resolved ? 'RESOLVED' : 'OPEN'}
                </StatusPill>

                <h3>{alertLabel}</h3>

                <p>
                  {alert.tool_reference ?? `Tool ID ${alert.tool_id}`}
                  {alert.tool_name ? ` - ${alert.tool_name}` : ''}
                </p>

                <small>{alert.message}</small>

                {resolved && (
                  <small>
                    Resolved: {formatTime(alert.resolved_at!)}
                  </small>
                )}
              </div>

              <span className="alert-time">
                {formatTime(alert.created_at)}
              </span>
            </div>
          )
        })}
      </section>
    </>
  )
}

// ============================================================
// SETTINGS
// ============================================================

export function SettingsPage() {
  return (
    <>
      <PageTitle
        eyebrow="CONFIGURATION"
        title="System settings"
        description="Application configuration and integration status."
      />

      <section className="surface-card page-card settings-list">
        <div>
          <div>
            <strong>Application language</strong>
            <small>Interface language</small>
          </div>
          <span>English</span>
        </div>

        <div>
          <div>
            <strong>Authentication</strong>
            <small>Individual username and password accounts</small>
          </div>
          <StatusPill tone="green">
            Enabled
          </StatusPill>
        </div>

        <div>
          <div>
            <strong>Data source</strong>
            <small>STM32 operational database</small>
          </div>
          <StatusPill tone="green">
            Connected
          </StatusPill>
        </div>

        <div>
          <div>
            <strong>Database</strong>
            <small>Local SQLite operational database</small>
          </div>
          <StatusPill tone="green">
            Configured
          </StatusPill>
        </div>
      </section>
    </>
  )
}
