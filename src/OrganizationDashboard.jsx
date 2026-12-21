import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "./api.js";
import "./admin.css";
import "./organization.css";

const roleOptions = ["Owner", "Admin", "Agent", "Viewer"];
const navigation = [
  { id: "overview", label: "Overview", icon: "⌂" },
  { id: "shared-data", label: "Shared data", icon: "▤" },
  { id: "members", label: "Team members", icon: "♧" },
  { id: "roles", label: "Roles & access", icon: "◇" }
];

const sharedDataViews = [
  { id: "salesLeads", label: "Sales leads" },
  { id: "properties", label: "Properties" },
  { id: "enquiries", label: "Enquiries" },
  { id: "owners", label: "Owner submissions" }
];

const roleDescriptions = {
  Owner: "Workspace owner role label; dashboard permissions are assigned separately.",
  Admin: "Administrator role label for organization records and day-to-day work.",
  Agent: "Agent role label for sales and customer-facing work.",
  Viewer: "Viewer role label for read-only access expectations."
};

function RoleCards({ members }) {
  return <div className="org-role-grid">
    {roleOptions.map((role, index) => {
      const count = members.filter(member => member.role === role && member.status !== "Inactive").length;
      return <article className="org-role-card" key={role}>
        <div className="org-role-card-top"><span className="org-role-icon">{["♛", "◇", "⌂", "◉"][index]}</span><span className="org-role-count">{count} assigned</span></div>
        <h3>{role}</h3>
        <p>{roleDescriptions[role]}</p>
        <span className="org-role-demo">Directory role label</span>
      </article>;
    })}
  </div>;
}

function MemberTable({ members, onRoleChange, onStatusChange }) {
  if (!members.length) return <div className="admin-empty">No team members match these filters.</div>;
  return <div className="admin-table-scroll">
    <table className="admin-table org-member-table">
      <thead><tr><th>Member</th><th>Team</th><th>Role</th><th>Status</th><th>Last active</th><th>Action</th></tr></thead>
      <tbody>{members.map(member => (
        <tr key={member.id}>
          <td><div className="org-member-cell"><span className="org-avatar">{member.name.split(" ").map(part => part[0]).slice(0, 2).join("")}</span><span><strong>{member.name}</strong><small>{member.email}</small></span></div></td>
          <td>{member.team}</td>
          <td><select className="org-role-select" value={member.role} aria-label={`Role for ${member.name}`} onChange={event => onRoleChange(member.id, event.target.value)}>
            {roleOptions.map(role => <option key={role}>{role}</option>)}
          </select></td>
          <td><span className={`admin-record-status ${member.status.toLowerCase()}`}>{member.status}</span></td>
          <td>{member.lastActive}</td>
          <td><button className="admin-row-action" type="button" onClick={() => onStatusChange(member.id)}>
            {member.status === "Invited" ? "Mark joined" : member.status === "Inactive" ? "Activate" : "Deactivate"}
          </button></td>
        </tr>
      ))}</tbody>
    </table>
  </div>;
}

function formatSharedBudget(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "Not provided";
  return amount >= 1 ? `₹${amount.toFixed(2)} Cr` : `₹${Math.round(amount * 100)} L`;
}

function formatSharedDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function SharedContact({ record }) {
  return <div className="org-shared-contact">
    <strong>{record.name}</strong>
    {record.email && <a href={`mailto:${record.email}`}>{record.email}</a>}
  </div>;
}

function SharedPhone({ phone }) {
  return phone ? <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> : "—";
}

const sharedDataColumns = {
  salesLeads: [
    { label: "Contact", render: record => <SharedContact record={record} /> },
    { label: "Phone", render: record => <SharedPhone phone={record.phone} /> },
    { label: "Property", render: record => record.property },
    { label: "Budget", render: record => formatSharedBudget(record.budget) },
    { label: "Stage", render: record => record.stage },
    { label: "Assigned to", render: record => record.agent },
    { label: "Follow-up", render: record => formatSharedDate(record.followUp) }
  ],
  properties: [
    { label: "Property", render: record => <><strong>{record.title}</strong><small>{record.location} · {record.bedrooms}</small></> },
    { label: "Type", render: record => record.type },
    { label: "Listing", render: record => record.mode },
    { label: "Price", render: record => record.priceLabel },
    { label: "Status", render: record => record.status }
  ],
  enquiries: [
    { label: "Contact", render: record => <SharedContact record={record} /> },
    { label: "Phone", render: record => <SharedPhone phone={record.phone} /> },
    { label: "Interest", render: record => record.interest },
    { label: "Property", render: record => record.property },
    { label: "Message", render: record => <span className="org-shared-message" title={record.message}>{record.message}</span> },
    { label: "Received", render: record => formatSharedDate(record.receivedAt) },
    { label: "Status", render: record => record.status }
  ],
  owners: [
    { label: "Owner", render: record => <SharedContact record={record} /> },
    { label: "Phone", render: record => <SharedPhone phone={record.phone} /> },
    { label: "Property", render: record => record.property },
    { label: "Location", render: record => record.location },
    { label: "Expected price", render: record => record.expectedPrice },
    { label: "Submitted", render: record => formatSharedDate(record.submittedAt) },
    { label: "Status", render: record => record.status }
  ]
};

function SharedDataPanel({ workspace }) {
  const [view, setView] = useState("salesLeads");
  const selectedView = sharedDataViews.find(item => item.id === view) || sharedDataViews[0];
  const rows = workspace[view] || [];
  const columns = sharedDataColumns[view];

  return <section className="admin-panel org-shared-panel">
    <div className="admin-panel-heading org-shared-heading">
      <div><p className="admin-eyebrow">SHARED WORKSPACE · READ ONLY</p><h2>{selectedView.label} <span>{rows.length}</span></h2></div>
      <div className="org-shared-tabs" role="group" aria-label="Shared data categories">
        {sharedDataViews.map(item => <button key={item.id} className={view === item.id ? "active" : ""} type="button" aria-pressed={view === item.id} onClick={() => setView(item.id)}>{item.label}</button>)}
      </div>
    </div>
    {rows.length ? <div className="admin-table-scroll">
      <table className="admin-table org-shared-table">
        <thead><tr>{columns.map(column => <th key={column.label}>{column.label}</th>)}</tr></thead>
        <tbody>{rows.map(record => <tr key={record.id}>{columns.map(column => <td key={column.label}>{column.render(record)}</td>)}</tr>)}</tbody>
      </table>
    </div> : <div className="admin-empty">No {selectedView.label.toLowerCase()} to show.</div>}
    <p className="admin-table-footnote">These Sales and Admin records are shared for viewing only.</p>
  </section>;
}

function InviteDialog({ onClose, onInvite, teams }) {
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError("");
    setIsSaving(true);
    try {
      await onInvite({
        name: String(formData.get("name")).trim(),
        email: String(formData.get("email")).trim().toLowerCase(),
        team: String(formData.get("team")),
        role: String(formData.get("role"))
      });
      onClose();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  }

  return <div className="admin-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="org-invite-title">
      <button className="admin-modal-close" type="button" aria-label="Close dialog" onClick={onClose}>×</button>
      <p className="admin-eyebrow">TEAM DIRECTORY</p>
      <h2 id="org-invite-title">Invite a teammate</h2>
      <p className="admin-modal-copy">Saves an invite record to MongoDB. No email is sent.</p>
      <form className="admin-property-form" onSubmit={submit}>
        <label>Full name<input name="name" required maxLength="100" placeholder="Enter a name" /></label>
        <label>Email address<input name="email" type="email" required maxLength="254" placeholder="name@example.invalid" /></label>
        <div className="admin-form-row">
          <label>Team<select name="team">{teams.map(team => <option key={team}>{team}</option>)}</select></label>
          <label>Role<select name="role">{roleOptions.map(role => <option key={role}>{role}</option>)}</select></label>
        </div>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <button className="admin-save-button" type="submit" disabled={isSaving}>{isSaving ? "Saving..." : "Save invite"} <span>→</span></button>
      </form>
    </section>
  </div>;
}

export default function OrganizationDashboard({ onLogout }) {
  const [section, setSection] = useState("overview");
  const [members, setMembers] = useState([]);
  const [sharedWorkspace, setSharedWorkspace] = useState({ salesLeads: [], properties: [], enquiries: [], owners: [] });
  const [query, setQuery] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showInvite, setShowInvite] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [storageMessage, setStorageMessage] = useState("");
  const [sharedDataReady, setSharedDataReady] = useState(false);
  const [sharedDataMessage, setSharedDataMessage] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest("/dashboard/organization/members")
      .then(result => {
        if (active) setMembers(result.members);
      })
      .catch(error => {
        if (active) setStorageMessage(`Unable to load the team directory: ${error.message}`);
      })
      .finally(() => {
        if (active) setStorageReady(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/dashboard/organization/shared-data")
      .then(result => {
        const workspace = result.workspace;
        if (!workspace || !["salesLeads", "properties", "enquiries", "owners"].every(key => Array.isArray(workspace[key]))) {
          throw new Error("The API returned an invalid shared workspace.");
        }
        if (active) setSharedWorkspace(workspace);
      })
      .catch(error => {
        if (active) setSharedDataMessage(`Unable to load shared Sales and Admin data: ${error.message}`);
      })
      .finally(() => {
        if (active) setSharedDataReady(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.title = "Organization Dashboard | Elevate Realty";
  }, []);

  const teams = useMemo(() => [...new Set(members.map(member => member.team))].sort(), [members]);
  const visibleMembers = useMemo(() => {
    const search = query.trim().toLowerCase();
    return members.filter(member => {
      const matchesSearch = !search || [member.name, member.email, member.team, member.role].some(value => value.toLowerCase().includes(search));
      const matchesTeam = teamFilter === "all" || member.team === teamFilter;
      const matchesStatus = statusFilter === "all" || member.status === statusFilter;
      return matchesSearch && matchesTeam && matchesStatus;
    });
  }, [members, query, teamFilter, statusFilter]);

  const activeCount = members.filter(member => member.status === "Active").length;
  const inviteCount = members.filter(member => member.status === "Invited").length;
  const title = navigation.find(item => item.id === section)?.label || "Overview";

  async function updateMember(id, updates) {
    setStorageMessage("");
    try {
      await apiRequest(`/dashboard/organization/members/${id}`, { method: "PATCH", body: updates });
      setMembers(current => current.map(member => member.id === id ? { ...member, ...updates } : member));
      setNotice("Team changes saved to MongoDB.");
      window.setTimeout(() => setNotice(""), 2600);
    } catch (error) {
      setStorageMessage(`Unable to update team member: ${error.message}`);
    }
  }

  function changeMemberStatus(id) {
    const member = members.find(item => item.id === id);
    const status = member.status === "Invited" ? "Active" : member.status === "Inactive" ? "Active" : "Inactive";
    updateMember(id, { status, ...(status === "Active" ? { lastActive: "Just now" } : {}) });
  }

  async function inviteMember(member) {
    const result = await apiRequest("/dashboard/organization/members", { method: "POST", body: member });
    setMembers(current => [result.member, ...current]);
    setNotice("Invite saved to MongoDB. No email was sent.");
    window.setTimeout(() => setNotice(""), 2600);
  }

  return <div className="admin-shell org-shell">
    <aside className="admin-sidebar">
      <a className="admin-brand" href="/index.html" aria-label="Elevate Realty home">
        <img src="/elevate-realty-logo.png" alt="Elevate Realty" />
        <span>ORGANIZATION</span>
      </a>
      <div className="admin-nav-label">WORKSPACE</div>
      <nav className="admin-nav" aria-label="Organization sections">
        {navigation.map(item => <button key={item.id} className={section === item.id ? "active" : ""} type="button" onClick={() => setSection(item.id)} aria-current={section === item.id ? "page" : undefined}>
          <span className="admin-nav-icon" aria-hidden="true">{item.icon}</span>{item.label}
          {item.id === "members" && <span className="admin-nav-count">{members.length}</span>}
        </button>)}
      </nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-profile-mark">E</div>
        <div><strong>Elevate Realty</strong><span>Shared workspace</span></div>
      </div>
    </aside>

    <main className="admin-main">
      <header className="admin-topbar">
        <div className="admin-breadcrumb">ELEVATE REALTY <span>/</span> {title.toUpperCase()}</div>
        <div className="admin-topbar-links">
          <button className="dashboard-logout" type="button" onClick={onLogout}>Sign out</button>
        </div>
      </header>

      <div className="admin-content">
        <div className="admin-demo-banner"><span>CONNECTED WORKSPACE</span> Sales and Admin records are available here in read-only mode.</div>
        {!storageReady && !storageMessage && <div className="admin-alert" role="status"><span>…</span><p>Loading team data from MongoDB.</p></div>}
        {storageMessage && <div className="admin-alert" role="alert"><span>!</span><p>{storageMessage}</p></div>}
        {section === "shared-data" && !sharedDataReady && !sharedDataMessage && <div className="admin-alert" role="status"><span>…</span><p>Loading shared Sales and Admin data.</p></div>}
        {section === "shared-data" && sharedDataMessage && <div className="admin-alert" role="alert"><span>!</span><p>{sharedDataMessage}</p></div>}
        {notice && <div className="admin-toast" role="status">{notice}</div>}

        <section className="admin-page-heading">
          <div>
            <p className="admin-eyebrow">ELEVATE REALTY · HYDERABAD</p>
            <h1>{section === "overview" ? <>Your organization<span>.</span></> : title}</h1>
            <p className="admin-heading-copy">{section === "overview" ? "People, teams, and access in one clear view." : section === "members" ? "Manage the people in your organization." : section === "shared-data" ? "View Sales and Admin records in one shared workspace." : "Understand what each team role can access."}</p>
          </div>
          {(section === "overview" || section === "members") && <button className="admin-refresh" type="button" onClick={() => setShowInvite(true)}><span>＋</span> Invite member</button>}
        </section>

        {section === "overview" && <>
          <section className="admin-stats org-stats" aria-label="Organization overview">
            <article className="admin-stat-card"><span className="admin-stat-icon">♧</span><p>TEAM MEMBERS</p><strong>{members.length}</strong><small>In the shared directory</small></article>
            <article className="admin-stat-card"><span className="admin-stat-icon">✓</span><p>ACTIVE</p><strong>{activeCount}</strong><small>Active team members</small></article>
            <article className="admin-stat-card"><span className="admin-stat-icon">◇</span><p>TEAMS</p><strong>{teams.length}</strong><small>Across the organization</small></article>
            <article className="admin-stat-card"><span className="admin-stat-icon">✉</span><p>PENDING INVITES</p><strong>{inviteCount}</strong><small>Saved, not emailed</small></article>
          </section>

          <section className="admin-panel org-overview-panel">
            <div className="admin-panel-heading">
              <div><p className="admin-eyebrow">PEOPLE & ACCESS</p><h2>Team at a glance</h2></div>
              <button className="admin-text-button" type="button" onClick={() => setSection("members")}>Manage members <span>→</span></button>
            </div>
            <div className="org-team-cards">{teams.map(team => {
              const teamMembers = members.filter(member => member.team === team);
              const active = teamMembers.filter(member => member.status === "Active").length;
              return <button className="org-team-card" key={team} type="button" onClick={() => { setTeamFilter(team); setSection("members"); }}>
                <span className="org-team-mark">{team.slice(0, 1)}</span><span className="org-team-info"><strong>{team}</strong><small>{teamMembers.length} members · {active} active</small></span><span className="org-team-arrow">↗</span>
              </button>;
            })}</div>
          </section>
          <div className="org-role-summary"><div><p className="admin-eyebrow">ACCESS MODEL</p><strong>Four simple roles</strong><span>Owner · Admin · Agent · Viewer</span></div><button className="admin-text-button" type="button" onClick={() => setSection("roles")}>Review roles <span>→</span></button></div>
          <p className="admin-disclaimer">Invites are directory records only. Dashboard access is granted separately by the workspace owner.</p>
        </>}

        {section === "shared-data" && sharedDataReady && !sharedDataMessage && <SharedDataPanel workspace={sharedWorkspace} />}

        {section === "members" && <section className="admin-panel org-members-panel">
          <div className="admin-panel-heading org-members-heading">
            <div><p className="admin-eyebrow">TEAM DIRECTORY</p><h2>All members <span>{members.length}</span></h2></div>
            <div className="admin-property-tools">
              <label className="admin-search"><span aria-hidden="true">⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search people" aria-label="Search team members" /></label>
              <select value={teamFilter} onChange={event => setTeamFilter(event.target.value)} aria-label="Filter by team">
                <option value="all">All teams</option>{teams.map(team => <option key={team}>{team}</option>)}
              </select>
              <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)} aria-label="Filter by member status">
                <option value="all">All statuses</option><option>Active</option><option>Invited</option><option>Inactive</option>
              </select>
            </div>
          </div>
          <MemberTable members={visibleMembers} onRoleChange={(id, role) => updateMember(id, { role })} onStatusChange={changeMemberStatus} />
          <p className="admin-table-footnote">Changes are saved in MongoDB. Role labels do not change dashboard access; invites do not send email.</p>
        </section>}

        {section === "roles" && <section className="org-roles-section">
          <div className="org-roles-intro"><p className="admin-eyebrow">TEAM ROLE GUIDE</p><h2>Roles for every kind of teammate</h2><p>These are directory role labels. Dashboard permissions are assigned separately by the workspace owner.</p></div>
          <RoleCards members={members} />
          <div className="org-role-note"><span>i</span><p>Changing a team role does not grant dashboard access. Use the backend staff-access command to grant or remove dashboard permissions.</p></div>
        </section>}
      </div>
    </main>
    {showInvite && <InviteDialog onClose={() => setShowInvite(false)} onInvite={inviteMember} teams={teams.length ? teams : ["Sales"]} />}
  </div>;
}
