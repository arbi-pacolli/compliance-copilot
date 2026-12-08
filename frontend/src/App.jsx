import { useEffect, useMemo, useState } from "react";
import {
  createCase,
  getCases,
  getCase,
  getDashboardSummary,
  updateCase,
} from "./api/client";
import "./App.css";

const navigation = [
  { label: "Dashboard", icon: "◫" },
  { label: "Cases", icon: "▤" },
  { label: "Review Checklist", icon: "☑" },
  { label: "Knowledge Base", icon: "▧" },
];

const statusLabels = {
  pending: "Pending",
  in_review: "In Review",
  completed: "Completed",
};

function formatDate(value) {
  if (!value) return "Unknown";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function normalizeCase(record) {
  return {
    id: record.id,
    name: record.client_name,
    type: record.client_type === "business" ? "Business" : "Individual",
    purpose: record.account_purpose || "Not specified",
    rawStatus: record.status,
    status: statusLabels[record.status] || record.status,
    risk: "Unassessed",
    updated: formatDate(record.updated_at),
    missing: record.missing_information?.length || 0,
  };
}

function normalizeRecentCase(record) {
  return {
    id: record.id,
    name: record.client_name,
    purpose: record.account_purpose || "Not specified",
    rawStatus: record.status,
    status: statusLabels[record.status] || record.status,
    risk: "Unassessed",
    updated: formatDate(record.updated_at),
    missing: record.missing_information?.length || 0,
  };
}

function App() {
  const [cases, setCases] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [activePage, setActivePage] = useState("Dashboard");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedCase, setSelectedCase] = useState(null);
  const [newCaseOpen, setNewCaseOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [detailError, setDetailError] = useState("");

  async function refreshData() {
    const [caseRecords, summary] = await Promise.all([
      getCases(),
      getDashboardSummary(),
    ]);
    setCases(caseRecords.map(normalizeCase));
    setDashboard(summary);
  }

  useEffect(() => {
    let mounted = true;

    async function load() {
      setLoading(true);
      setApiError("");
      try {
        const [caseRecords, summary] = await Promise.all([
          getCases(),
          getDashboardSummary(),
        ]);
        if (!mounted) return;
        setCases(caseRecords.map(normalizeCase));
        setDashboard(summary);
      } catch (error) {
        if (!mounted) return;
        setApiError(error.message);
        setCases([]);
        setDashboard(null);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => {
      mounted = false;
    };
  }, []);

  const recentCases = useMemo(
    () => (dashboard?.recent_cases || []).map(normalizeRecentCase),
    [dashboard],
  );

  const sourceCases =
    activePage === "Dashboard" ? recentCases : cases;

  const filteredCases = useMemo(() => {
    return sourceCases.filter((item) => {
      const query = search.toLowerCase();
      const matchesSearch =
        item.name.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query) ||
        item.purpose.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [sourceCases, search, statusFilter]);

  const stats = [
    {
      label: "Total cases",
      value: dashboard?.total_cases ?? 0,
      detail: "All registered cases",
      icon: "▤",
      color: "blue",
    },
    {
      label: "Pending reviews",
      value: dashboard?.pending_reviews ?? 0,
      detail: "Awaiting review",
      icon: "◷",
      color: "amber",
    },
    {
      label: "Missing information",
      value: dashboard?.missing_information ?? 0,
      detail: "Cases requiring attention",
      icon: "!",
      color: "red",
    },
    {
      label: "Completed",
      value: dashboard?.completed ?? 0,
      detail: "Reviews marked complete",
      icon: "✓",
      color: "green",
    },
  ];

  async function changeStatus(caseId, statusLabel) {
    const rawStatus = Object.entries(statusLabels).find(
      ([, label]) => label === statusLabel,
    )?.[0];
    if (!rawStatus) return;

    setStatusSaving(true);
    setStatusError("");
    try {
      const updated = normalizeCase(await updateCase(caseId, { status: rawStatus }));
      setCases((previous) =>
        previous.map((item) => (item.id === caseId ? updated : item)),
      );
      setSelectedCase(updated);
      await refreshData();
    } catch (error) {
      setStatusError(error.message);
    } finally {
      setStatusSaving(false);
    }
  }

  async function handleCreateCase(payload) {
    setCreating(true);
    setCreateError("");
    try {
      const created = normalizeCase(await createCase(payload));
      setCases((previous) => [created, ...previous]);
      setNewCaseOpen(false);
      setDetailError("");
      setActivePage("Cases");
      setSelectedCase(created);
      await refreshData();
    } catch (error) {
      setCreateError(error.message);
    } finally {
      setCreating(false);
    }
  }

  function navigate(page) {
    setDetailError("");
    setActivePage(page);
    setSelectedCase(null);
    setStatusFilter("All");
    setSearch("");
  }

  async function openCase(item) {
    setDetailError("");
    try {
      const record = await getCase(item.id);
      setDetailError("");
      setSelectedCase(normalizeCase(record));
    } catch (error) {
      setDetailError(error.message);
    }
  }

  function retryLoad() {
    setLoading(true);
    setApiError("");
    refreshData()
      .then(() => setLoading(false))
      .catch((error) => {
        setApiError(error.message);
        setCases([]);
        setDashboard(null);
        setLoading(false);
      });
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">C</div>
          <div className="brand-copy">
            <strong>Compliance</strong>
            <span>Copilot</span>
          </div>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="navigation">
          {navigation.map((item) => (
            <button
              key={item.label}
              className={`nav-item ${activePage === item.label ? "active" : ""}`}
              onClick={() => navigate(item.label)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.label === "Cases" && (
                <span className="nav-count">{cases.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="environment-card">
            <span className="environment-dot" />
            <div>
              <strong>API workspace</strong>
              <span>Local backend connection</span>
            </div>
          </div>
          <button
            className={`nav-item ${activePage === "Settings" ? "active" : ""}`}
            onClick={() => navigate("Settings")}
          >
            <span className="nav-icon">⚙</span>
            <span>Settings</span>
          </button>
          <div className="profile">
            <div className="avatar">CC</div>
            <div className="profile-info">
              <strong>Compliance User</strong>
              <span>Local workspace</span>
            </div>
            <span className="profile-menu">···</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> {selectedCase ? selectedCase.id : activePage}
          </div>
          <div className="topbar-right">
            <span className="demo-badge"><span /> LOCAL API</span>
            <div className="top-avatar">CC</div>
          </div>
        </header>

        <div className="page-content">
          {loading ? (
            <section className="loading-state" role="status">
              <div className="loading-spinner" />
              <strong>Loading workspace data…</strong>
            </section>
          ) : apiError ? (
            <section className="api-error" role="alert">
              <strong>Unable to load compliance data</strong>
              <p>{apiError}</p>
              <button className="primary-button" onClick={retryLoad}>Retry</button>
            </section>
          ) : selectedCase ? (
            <CaseDetail
              selectedCase={selectedCase}
              onBack={() => {
                setDetailError("");
                setSelectedCase(null);
              }}
              onChangeStatus={changeStatus}
              statusSaving={statusSaving}
              statusError={statusError}
            />
          ) : activePage === "Dashboard" || activePage === "Cases" ? (
            <>
              {detailError && <p className="inline-error" role="alert">{detailError}</p>}
              <section className="page-heading">
                <div>
                  <div className="eyebrow">COMPLIANCE WORKSPACE</div>
                  <h1>{activePage === "Dashboard" ? "Review overview" : "KYC case management"}</h1>
                  <p>
                    {activePage === "Dashboard"
                      ? "Monitor review progress and identify cases requiring attention."
                      : "Search, filter, and inspect your KYC review cases."}
                  </p>
                </div>
                <button
                  className="primary-button"
                  onClick={() => setNewCaseOpen(true)}
                >
                  <span>＋</span> New case
                </button>
              </section>

              {activePage === "Dashboard" && (
                <section className="stats-grid">
                  {stats.map((stat) => (
                    <div className="stat-card" key={stat.label}>
                      <div className="stat-top">
                        <span>{stat.label}</span>
                        <span className={`stat-icon ${stat.color}`}>{stat.icon}</span>
                      </div>
                      <div className="stat-value">{stat.value}</div>
                      <div className="stat-detail">{stat.detail}</div>
                    </div>
                  ))}
                </section>
              )}

              <section className="section-heading">
                <div>
                  <h2>{activePage === "Dashboard" ? "Recent cases" : "All cases"}</h2>
                  <p>{filteredCases.length} case{filteredCases.length !== 1 ? "s" : ""} shown</p>
                </div>
                {activePage === "Dashboard" && (
                  <button className="text-button" onClick={() => navigate("Cases")}>
                    View all cases <span>→</span>
                  </button>
                )}
              </section>

              <section className="case-panel">
                <div className="table-toolbar">
                  <div className="search-box">
                    <span>⌕</span>
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search by client or case ID..."
                      aria-label="Search cases"
                    />
                    {search && <button onClick={() => setSearch("")}>×</button>}
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    aria-label="Filter by status"
                  >
                    <option value="All">All statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="In Review">In Review</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>CLIENT / CASE ID</th>
                        <th>PURPOSE</th>
                        <th>STATUS</th>
                        <th>RISK</th>
                        <th>MISSING INFO</th>
                        <th>LAST UPDATED</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCases.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <button className="client-cell" onClick={() => openCase(item)}>
                              <span className="client-avatar">
                                {item.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                              </span>
                              <span><strong>{item.name}</strong><small>{item.id}</small></span>
                            </button>
                          </td>
                          <td><span className="purpose-text">{item.purpose}</span></td>
                          <td><StatusBadge status={item.status} /></td>
                          <td><RiskBadge risk={item.risk} /></td>
                          <td>
                            {item.missing > 0
                              ? <span className="missing-count">{item.missing} item{item.missing !== 1 ? "s" : ""}</span>
                              : <span className="none-missing">None</span>}
                          </td>
                          <td className="date-cell">{item.updated}</td>
                          <td>
                            <button className="row-action" onClick={() => openCase(item)} aria-label={`Open ${item.id}`}>→</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredCases.length === 0 && (
                    <div className="empty-state">
                      <div>⌕</div>
                      <strong>{sourceCases.length === 0 ? "No cases found" : "No matching cases"}</strong>
                      <p>{sourceCases.length === 0 ? "Create a new case to begin." : "Try changing your search or status filter."}</p>
                    </div>
                  )}
                </div>
                <div className="table-footer">
                  <span>Showing {filteredCases.length} of {sourceCases.length} cases</span>
                </div>
              </section>

              <div className="notice">
                <span className="notice-icon">i</span>
                <p><strong>Decision support only.</strong> Compliance decisions require evidence and authorized human review.</p>
              </div>
            </>
          ) : (
            <PlaceholderPage page={activePage} />
          )}
        </div>
      </main>

      {newCaseOpen && (
        <NewCaseModal
          onClose={() => setNewCaseOpen(false)}
          onSubmit={handleCreateCase}
          creating={creating}
          error={createError}
        />
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const className = status.toLowerCase().replace(" ", "-");
  return <span className={`status-badge ${className}`}><span />{status}</span>;
}

function RiskBadge({ risk }) {
  return <span className={`risk-badge unassessed`}><span />{risk}</span>;
}

function NewCaseModal({ onClose, onSubmit, creating, error }) {
  const [name, setName] = useState("");
  const [clientType, setClientType] = useState("individual");
  const [purpose, setPurpose] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit({
      client_name: name.trim(),
      client_type: clientType,
      account_purpose: purpose.trim() || null,
      status: "pending",
    });
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="new-case-title">
        <h2 id="new-case-title">Create a new case</h2>
        <form onSubmit={handleSubmit}>
          <label>Client name
            <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} />
          </label>
          <label>Client type
            <select value={clientType} onChange={(event) => setClientType(event.target.value)}>
              <option value="individual">Individual</option>
              <option value="business">Business</option>
            </select>
          </label>
          <label>Account purpose
            <input value={purpose} onChange={(event) => setPurpose(event.target.value)} />
          </label>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose} disabled={creating}>Cancel</button>
            <button type="submit" className="primary-button" disabled={creating || !name.trim()}>
              {creating ? "Creating…" : "Create case"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function CaseDetail({ selectedCase, onBack, onChangeStatus, statusSaving, statusError }) {
  const checklist = [
    "Identity information verified",
    "Occupation and account purpose documented",
    "Source of funds assessed",
    "Screening results reviewed",
    "Expected account activity documented",
  ];

  return (
    <>
      <section className="page-heading">
        <div>
          <button className="back-button" onClick={onBack}>← Back to cases</button>
          <div className="eyebrow">CASE REVIEW / {selectedCase.id}</div>
          <h1>{selectedCase.name}</h1>
          <p>{selectedCase.type}</p>
        </div>
        <StatusBadge status={selectedCase.status} />
      </section>
      <div className="detail-grid">
        <section className="detail-card">
          <h2>Case information</h2>
          <p className="card-subtitle">Basic case details</p>
          <DetailRow label="Case ID" value={selectedCase.id} />
          <DetailRow label="Client type" value={selectedCase.type} />
          <DetailRow label="Account purpose" value={selectedCase.purpose} />
          <DetailRow label="Current status" value={selectedCase.status} />
          <DetailRow label="Risk assessment" value={selectedCase.risk} />
          <DetailRow label="Missing information" value={`${selectedCase.missing} item(s)`} />
          <div className="detail-divider" />
          <label className="field-label" htmlFor="case-status">Update case status</label>
          <select
            id="case-status"
            className="full-select"
            value={selectedCase.status}
            onChange={(event) => onChangeStatus(selectedCase.id, event.target.value)}
            disabled={statusSaving}
          >
            <option value="Pending">Pending</option>
            <option value="In Review">In Review</option>
            <option value="Completed">Completed</option>
          </select>
          <p className="field-help">{statusSaving ? "Saving status…" : "Status changes are persisted by the API."}</p>
          {statusError && <p className="inline-error" role="alert">{statusError}</p>}
        </section>

        <section className="detail-card">
          <h2>Review checklist</h2>
          <p className="card-subtitle">Evidence checklist persistence is unavailable; selections are not saved.</p>
          <div className="checklist">
            {checklist.map((item) => (
              <label className="checklist-item" key={item}>
                <input type="checkbox" checked={false} disabled readOnly />
                <span>{item}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="detail-card notes-card">
          <h2>Review notes</h2>
          <p className="card-subtitle">Notes are not editable because this API has no notes endpoint.</p>
          <textarea value="" readOnly rows={5} placeholder="Notes persistence is unavailable." />
        </section>
      </div>
    </>
  );
}

function DetailRow({ label, value }) {
  return <div className="detail-row"><span>{label}</span><strong>{value}</strong></div>;
}

function PlaceholderPage({ page }) {
  const descriptions = {
    "Review Checklist": "A reusable checklist for consistent KYC and AML reviews.",
    "Knowledge Base": "A future home for approved procedures, guidance, and internal reference material.",
    Settings: "Application preferences and environment configuration.",
  };
  return (
    <section className="placeholder-page">
      <div className="placeholder-icon">▧</div>
      <div className="eyebrow">COMPLIANCE WORKSPACE</div>
      <h1>{page}</h1>
      <p>{descriptions[page] || "This workspace is being prepared."}</p>
      <span className="coming-soon">PLANNED FEATURE</span>
    </section>
  );
}

export default App;
