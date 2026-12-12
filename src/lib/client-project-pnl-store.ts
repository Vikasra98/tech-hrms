// ─────────────────────────────────────────────────────────────────────────────
// Client Master, Multi-Project Architecture, and Monthly Profit & Loss Engine
// Tech Refresh Solution — Multi-Vendor & Client HRMS
// ─────────────────────────────────────────────────────────────────────────────

export interface ClientMaster {
  id: string;
  code: string;
  name: string;
  contact_person: string;
  mobile: string;
  email: string;
  address: string; // Office Address
  city: string;
  district: string; // District (Required by client master specifications)
  state: string; // State
  pincode: string;
  gst_number: string; // GSTIN
  pan_number: string;
  bank_account_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  contract_start_date: string; // Start Date in client details
  contract_end_date: string; // End Date in client details
  status: "active" | "inactive";
  created_at: string;
  updated_at: string;
}

export interface ClientProject {
  id: string;
  client_id: string; // Links to parent Client
  client_name: string;
  code: string; // e.g. PRJ-ROH-04
  name: string; // e.g. "Construction Block Rohilkhand-04"
  district?: string; // e.g. "Bareilly"
  state?: string;
  site_location?: string; // e.g. "Second Floor, Commercial Complex, Shivaji Chowk Rajendra Nagar Barely"
  official_email?: string; // e.g. "bareillycd@gmail.com"
  start_date?: string;
  end_date?: string;
  billing_rate?: number;
  status: "active" | "completed" | "on_hold";
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface MonthlyProfitLoss {
  id: string;
  bill_no: string; // e.g. "VMART/25-26/051"
  client_id: string;
  client_name: string;
  project_id?: string;
  project_name?: string;
  gstin?: string;
  office_address?: string;
  state?: string;
  district?: string;
  month: string; // "2026-03-01" or "2026-03"
  bill_date: string; // "2026-03-26"
  billing_period: string; // "01/03/2026 - 31/03/2026"
  
  // Invoicing & Net Receivable
  bill_amount: number; // Base invoice amount e.g. 104856
  igst: number;
  cgst: number; // e.g. 9437
  sgst: number; // e.g. 9437
  total_bill: number; // 123730
  tds: number; // 2097
  deductions: number; // Other deductions
  net_receivable: number; // 121633

  // Direct Staffing & Operating Expenditure
  salary: number; // Distributed net salary to employees
  epf: number; // Employer + Employee EPF contribution
  esic: number; // ESIC contribution
  pt: number; // Professional Tax
  lef: number; // Labour Welfare Fund / Leave Encashment Fee
  site_maintenance: number; // Site Maintenance
  other_expenses: number; // Other miscellaneous expenses
  total_expenditure: number; // Salary + EPF + ESIC + PT + LEF + Site + Other
  
  // Profitability
  profit_after_all_expenses: number; // Net Receivable - Total Expenditure (or Bill Amount - Total Exp)
  profit_margin_pct: number;
  remarks?: string;
  created_at: string;
}

// ─── Default Sample Data ───────────────────────────────────────────────────────
const INITIAL_CLIENTS: ClientMaster[] = [
  {
    id: "clt-upavp-01",
    code: "CLT-UPAVP",
    name: "Uttar Pradesh Awash Evam Vikash Parishad",
    contact_person: "Harish Kumar",
    mobile: "+91 98765 43210",
    email: "upavp.bareilly@gov.in",
    address: "Second Floor, Commercial Complex, Shivaji Chowk Rajendra Nagar",
    city: "Bareilly",
    district: "Bareilly",
    state: "Uttar Pradesh",
    pincode: "243122",
    gst_number: "09AAACU9876F1Z3",
    pan_number: "AAACU9876F",
    bank_account_name: "Uttar Pradesh Housing Development Board",
    bank_account_number: "50200012345678",
    bank_ifsc: "HDFC0000243",
    contract_start_date: "2024-07-01",
    contract_end_date: "2027-06-30",
    status: "active",
    created_at: "2024-07-01T00:00:00.000Z",
    updated_at: "2026-03-01T00:00:00.000Z",
  },
  {
    id: "clt-vmart-02",
    code: "CLT-VMART",
    name: "VMART Retail Ltd",
    contact_person: "R. K. Sharma",
    mobile: "+91 98390 12345",
    email: "accounts@vmartretail.com",
    address: "Corporate Plaza, Vibhuti Khand, Gomti Nagar",
    city: "Lucknow",
    district: "Lucknow",
    state: "Uttar Pradesh",
    pincode: "226010",
    gst_number: "09AAACV5555M1Z2",
    pan_number: "AAACV5555M",
    bank_account_name: "VMART Retail Limited",
    bank_account_number: "918020055443322",
    bank_ifsc: "ICIC0000007",
    contract_start_date: "2025-01-01",
    contract_end_date: "2028-03-31",
    status: "active",
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2026-03-01T00:00:00.000Z",
  },
  {
    id: "clt-bluepeak-03",
    code: "BP-001",
    name: "BluePeak Facility Services",
    contact_person: "Vikram Malhotra",
    mobile: "+91 98765 43210",
    email: "contact@bluepeakfacility.demo",
    address: "B-Wing, Lotus Corporate Park, Goregaon East",
    city: "Mumbai",
    district: "Mumbai Suburban",
    state: "Maharashtra",
    pincode: "400063",
    gst_number: "27AAACB2233D1Z1",
    pan_number: "AAACB2233D",
    bank_account_name: "BluePeak Facility Services Pvt Ltd",
    bank_account_number: "918020011223344",
    bank_ifsc: "HDFC0001234",
    contract_start_date: "2025-01-01",
    contract_end_date: "2027-12-31",
    status: "active",
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "clt-northstar-04",
    code: "NW-002",
    name: "NorthStar Workforce Solutions",
    contact_person: "Anjali Gupta",
    mobile: "+91 98111 22334",
    email: "support@northstarwork.demo",
    address: "Level 4, Barakhamba Road, Connaught Place",
    city: "New Delhi",
    district: "Central Delhi",
    state: "Delhi",
    pincode: "110001",
    gst_number: "07AABCN5566E1Z5",
    pan_number: "AABCN5566E",
    bank_account_name: "NorthStar Workforce Solutions LLP",
    bank_account_number: "40900019283746",
    bank_ifsc: "ICIC0000409",
    contract_start_date: "2025-03-01",
    contract_end_date: "2028-02-28",
    status: "active",
    created_at: "2025-03-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  },
];

const INITIAL_PROJECTS: ClientProject[] = [
  {
    id: "prj-upavp-roh04",
    client_id: "clt-upavp-01",
    client_name: "Uttar Pradesh Awash Evam Vikash Parishad",
    code: "PRJ-UP-ROH04",
    name: "Construction Block Rohilkhand-04",
    district: "Bareilly",
    state: "Uttar Pradesh",
    site_location: "Second Floor, Commercial Complex, Shivaji Chowk Rajendra Nagar Barely",
    official_email: "cd-23 Bareilly <bareillycd@gmail.com>",
    start_date: "2024-07-01",
    end_date: "2027-06-30",
    billing_rate: 185000,
    status: "active",
    description: "Outsourced skilled manpower deployment for Rohilkhand-04 construction oversight.",
    created_at: "2024-07-01T00:00:00.000Z",
    updated_at: "2026-03-01T00:00:00.000Z",
  },
  {
    id: "prj-upavp-hs12",
    client_id: "clt-upavp-01",
    client_name: "Uttar Pradesh Awash Evam Vikash Parishad",
    code: "PRJ-UP-HS12",
    name: "Housing Sector 12 Bareilly",
    district: "Bareilly",
    state: "Uttar Pradesh",
    site_location: "Sector 12, Pilibhit Bypass Road, Bareilly",
    official_email: "hs12.bareilly@gov.in",
    start_date: "2024-10-01",
    end_date: "2026-12-31",
    billing_rate: 140000,
    status: "active",
    description: "Civil infrastructure and facility maintenance staffing.",
    created_at: "2024-10-01T00:00:00.000Z",
    updated_at: "2026-03-01T00:00:00.000Z",
  },
  {
    id: "prj-upavp-avy01",
    client_id: "clt-upavp-01",
    client_name: "Uttar Pradesh Awash Evam Vikash Parishad",
    code: "PRJ-UP-AVY01",
    name: "Awadh Vihar Yojna Lucknow",
    district: "Lucknow",
    state: "Uttar Pradesh",
    site_location: "Sultanpur Road, Awadh Vihar, Lucknow",
    official_email: "avy.lko@gov.in",
    start_date: "2025-02-01",
    end_date: "2027-01-31",
    billing_rate: 220000,
    status: "active",
    description: "Multistory township maintenance and administrative operations.",
    created_at: "2025-02-01T00:00:00.000Z",
    updated_at: "2026-03-01T00:00:00.000Z",
  },
  {
    id: "prj-vmart-bly01",
    client_id: "clt-vmart-02",
    client_name: "VMART Retail Ltd",
    code: "PRJ-VM-BLY01",
    name: "VMART Bareilly Retail Hub",
    district: "Bareilly",
    state: "Uttar Pradesh",
    site_location: "Civil Lines Main Market, Bareilly",
    official_email: "bareilly.store@vmart.co.in",
    start_date: "2025-01-01",
    end_date: "2028-03-31",
    billing_rate: 104856,
    status: "active",
    description: "Store floor management, billing cashiers, and security associate workforce.",
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2026-03-01T00:00:00.000Z",
  },
  {
    id: "prj-vmart-lko01",
    client_id: "clt-vmart-02",
    client_name: "VMART Retail Ltd",
    code: "PRJ-VM-LKO01",
    name: "VMART Lucknow Superstore",
    district: "Lucknow",
    state: "Uttar Pradesh",
    site_location: "Alambagh Commercial Zone, Lucknow",
    official_email: "alambagh.store@vmart.co.in",
    start_date: "2025-04-01",
    end_date: "2028-03-31",
    billing_rate: 155000,
    status: "active",
    description: "Superstore inventory, floor supervisors and logistics staffing.",
    created_at: "2025-04-01T00:00:00.000Z",
    updated_at: "2026-03-01T00:00:00.000Z",
  },
];

const INITIAL_PNL_RECORDS: MonthlyProfitLoss[] = [
  {
    id: "pnl-vmart-202603",
    bill_no: "VMART/25-26/051",
    client_id: "clt-vmart-02",
    client_name: "VMART Retail Ltd",
    project_id: "prj-vmart-bly01",
    project_name: "VMART Bareilly Retail Hub",
    gstin: "09AAACV5555M1Z2",
    office_address: "Corporate Plaza, Vibhuti Khand, Gomti Nagar",
    state: "Uttar Pradesh",
    district: "Lucknow",
    month: "2026-03-01",
    bill_date: "2026-03-26",
    billing_period: "01/03/2026 - 26/03/2026",
    bill_amount: 104856,
    igst: 0,
    cgst: 9437,
    sgst: 9437,
    total_bill: 123730,
    tds: 2097,
    deductions: 0,
    net_receivable: 121633,
    salary: 75000,
    epf: 9000,
    esic: 2438,
    pt: 400,
    lef: 150,
    site_maintenance: 3500,
    other_expenses: 1500,
    total_expenditure: 91988,
    profit_after_all_expenses: 29645,
    profit_margin_pct: 28.27,
    remarks: "March 2026 billing for VMART Bareilly hub after full salary and statutory disbursement.",
    created_at: "2026-03-26T10:00:00.000Z",
  },
  {
    id: "pnl-upavp-202603",
    bill_no: "UPAVP/25-26/108",
    client_id: "clt-upavp-01",
    client_name: "Uttar Pradesh Awash Evam Vikash Parishad",
    project_id: "prj-upavp-roh04",
    project_name: "Construction Block Rohilkhand-04",
    gstin: "09AAACU9876F1Z3",
    office_address: "Second Floor, Commercial Complex, Shivaji Chowk Rajendra Nagar",
    state: "Uttar Pradesh",
    district: "Bareilly",
    month: "2026-03-01",
    bill_date: "2026-03-25",
    billing_period: "01/03/2026 - 31/03/2026",
    bill_amount: 185000,
    igst: 0,
    cgst: 16650,
    sgst: 16650,
    total_bill: 218300,
    tds: 3700,
    deductions: 0,
    net_receivable: 214600,
    salary: 135000,
    epf: 16200,
    esic: 4388,
    pt: 800,
    lef: 300,
    site_maintenance: 4200,
    other_expenses: 2100,
    total_expenditure: 162988,
    profit_after_all_expenses: 51612,
    profit_margin_pct: 27.9,
    remarks: "Rohilkhand-04 technical team wages and EPF/ESIC remitted.",
    created_at: "2026-03-25T11:30:00.000Z",
  },
  {
    id: "pnl-vmart-202602",
    bill_no: "VMART/25-26/040",
    client_id: "clt-vmart-02",
    client_name: "VMART Retail Ltd",
    project_id: "prj-vmart-bly01",
    project_name: "VMART Bareilly Retail Hub",
    gstin: "09AAACV5555M1Z2",
    office_address: "Corporate Plaza, Vibhuti Khand, Gomti Nagar",
    state: "Uttar Pradesh",
    district: "Lucknow",
    month: "2026-02-01",
    bill_date: "2026-02-26",
    billing_period: "01/02/2026 - 28/02/2026",
    bill_amount: 98500,
    igst: 0,
    cgst: 8865,
    sgst: 8865,
    total_bill: 116230,
    tds: 1970,
    deductions: 0,
    net_receivable: 114260,
    salary: 72000,
    epf: 8640,
    esic: 2340,
    pt: 400,
    lef: 150,
    site_maintenance: 3200,
    other_expenses: 1200,
    total_expenditure: 87930,
    profit_after_all_expenses: 26330,
    profit_margin_pct: 26.73,
    remarks: "February 2026 bill payment received and closed.",
    created_at: "2026-02-26T09:15:00.000Z",
  },
];

// ─── Storage Keys ─────────────────────────────────────────────────────────────
const STORAGE_KEY_CLIENTS = "trs_hrms_clients_master";
const STORAGE_KEY_PROJECTS = "trs_hrms_client_projects";
const STORAGE_KEY_PNL = "trs_hrms_monthly_pnl_records";

function getLocalStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function setLocalStorage<T>(key: string, data: T): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore
  }
}

// ─── Client Master Service ────────────────────────────────────────────────────
export function getClients(): ClientMaster[] {
  return getLocalStorage<ClientMaster[]>(STORAGE_KEY_CLIENTS, INITIAL_CLIENTS);
}

export function saveClient(client: Partial<ClientMaster> & { name: string }): ClientMaster {
  const clients = getClients();
  const existingIdx = client.id ? clients.findIndex((c) => c.id === client.id) : -1;

  if (existingIdx >= 0) {
    const updated: ClientMaster = {
      ...clients[existingIdx],
      ...client,
      updated_at: new Date().toISOString(),
    };
    clients[existingIdx] = updated;
    setLocalStorage(STORAGE_KEY_CLIENTS, clients);
    return updated;
  } else {
    const newClient: ClientMaster = {
      id: client.id || `clt-${Date.now()}`,
      code: client.code || `CLT-${Math.floor(100 + Math.random() * 900)}`,
      name: client.name,
      contact_person: client.contact_person || "",
      mobile: client.mobile || "",
      email: client.email || "",
      address: client.address || "",
      city: client.city || "",
      district: client.district || client.city || "Headquarters",
      state: client.state || "Uttar Pradesh",
      pincode: client.pincode || "",
      gst_number: client.gst_number || "",
      pan_number: client.pan_number || "",
      bank_account_name: client.bank_account_name || client.name,
      bank_account_number: client.bank_account_number || "",
      bank_ifsc: client.bank_ifsc || "",
      contract_start_date: client.contract_start_date || new Date().toISOString().split("T")[0],
      contract_end_date: client.contract_end_date || new Date(Date.now() + 365 * 86400000).toISOString().split("T")[0],
      status: client.status || "active",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    clients.unshift(newClient);
    setLocalStorage(STORAGE_KEY_CLIENTS, clients);
    return newClient;
  }
}

export function toggleClientStatus(clientId: string, newStatus: "active" | "inactive"): void {
  const clients = getClients();
  const target = clients.find((c) => c.id === clientId);
  if (target) {
    target.status = newStatus;
    target.updated_at = new Date().toISOString();
    setLocalStorage(STORAGE_KEY_CLIENTS, clients);
  }
}

// ─── Multi-Project Service ────────────────────────────────────────────────────
export function getProjects(clientId?: string): ClientProject[] {
  const all = getLocalStorage<ClientProject[]>(STORAGE_KEY_PROJECTS, INITIAL_PROJECTS);
  if (clientId && clientId !== "all") {
    return all.filter((p) => p.client_id === clientId);
  }
  return all;
}

export function saveProject(project: Partial<ClientProject> & { client_id: string; name: string }): ClientProject {
  const projects = getProjects();
  const clients = getClients();
  const parentClient = clients.find((c) => c.id === project.client_id);
  const clientName = parentClient?.name || project.client_name || "Unknown Client";

  const existingIdx = project.id ? projects.findIndex((p) => p.id === project.id) : -1;

  if (existingIdx >= 0) {
    const updated: ClientProject = {
      ...projects[existingIdx],
      ...project,
      client_name: clientName,
      updated_at: new Date().toISOString(),
    };
    projects[existingIdx] = updated;
    setLocalStorage(STORAGE_KEY_PROJECTS, projects);
    return updated;
  } else {
    const newPrj: ClientProject = {
      id: project.id || `prj-${Date.now()}`,
      client_id: project.client_id,
      client_name: clientName,
      code: project.code || `PRJ-${Math.floor(100 + Math.random() * 900)}`,
      name: project.name,
      district: project.district || parentClient?.district || "",
      state: project.state || parentClient?.state || "",
      site_location: project.site_location || "",
      official_email: project.official_email || "",
      start_date: project.start_date || parentClient?.contract_start_date || new Date().toISOString().split("T")[0],
      end_date: project.end_date || parentClient?.contract_end_date || "",
      billing_rate: Number(project.billing_rate) || 0,
      status: project.status || "active",
      description: project.description || "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    projects.unshift(newPrj);
    setLocalStorage(STORAGE_KEY_PROJECTS, projects);
    return newPrj;
  }
}

export function deleteProject(projectId: string): void {
  const projects = getProjects().filter((p) => p.id !== projectId);
  setLocalStorage(STORAGE_KEY_PROJECTS, projects);
}

// ─── Monthly Profit & Loss Engine ─────────────────────────────────────────────
export interface PnLInput {
  bill_no: string;
  client_id: string;
  project_id?: string;
  month: string;
  bill_date: string;
  billing_period?: string;
  bill_amount: number;
  igst?: number;
  cgst?: number;
  sgst?: number;
  tds?: number;
  deductions?: number;
  salary: number;
  epf?: number;
  esic?: number;
  pt?: number;
  lef?: number;
  site_maintenance?: number;
  other_expenses?: number;
  remarks?: string;
}

export function computeProfitLoss(input: PnLInput, clientDetails?: ClientMaster, projectDetails?: ClientProject): MonthlyProfitLoss {
  const billAmount = Number(input.bill_amount) || 0;
  
  // Tax calculations: Default 9% CGST + 9% SGST if intra-state, or 18% IGST if inter-state
  const igst = Number(input.igst) || 0;
  let cgst = Number(input.cgst) || 0;
  let sgst = Number(input.sgst) || 0;

  if (igst === 0 && cgst === 0 && sgst === 0 && billAmount > 0) {
    cgst = Math.round(billAmount * 0.09);
    sgst = Math.round(billAmount * 0.09);
  }

  const totalBill = billAmount + igst + cgst + sgst;
  const tds = input.tds !== undefined ? Number(input.tds) : Math.round(billAmount * 0.02); // Standard 2% TDS
  const deductions = Number(input.deductions) || 0;
  const netReceivable = Math.max(0, totalBill - tds - deductions);

  // Expenditure distribution
  const salary = Number(input.salary) || 0;
  const epf = Number(input.epf) || 0;
  const esic = Number(input.esic) || 0;
  const pt = Number(input.pt) || 0;
  const lef = Number(input.lef) || 0;
  const siteMaintenance = Number(input.site_maintenance) || 0;
  const otherExpenses = Number(input.other_expenses) || 0;

  const totalExpenditure = salary + epf + esic + pt + lef + siteMaintenance + otherExpenses;
  const profitAfterAllExpenses = netReceivable - totalExpenditure;
  const profitMarginPct = billAmount > 0 ? Number(((profitAfterAllExpenses / billAmount) * 100).toFixed(2)) : 0;

  return {
    id: `pnl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    bill_no: input.bill_no,
    client_id: input.client_id,
    client_name: clientDetails?.name || "Client",
    project_id: input.project_id || "",
    project_name: projectDetails?.name || "",
    gstin: clientDetails?.gst_number || "",
    office_address: clientDetails?.address || "",
    state: clientDetails?.state || "",
    district: clientDetails?.district || "",
    month: input.month,
    bill_date: input.bill_date,
    billing_period: input.billing_period || `${input.month} Billing Cycle`,
    bill_amount: billAmount,
    igst,
    cgst,
    sgst,
    total_bill: totalBill,
    tds,
    deductions,
    net_receivable: netReceivable,
    salary,
    epf,
    esic,
    pt,
    lef,
    site_maintenance: siteMaintenance,
    other_expenses: otherExpenses,
    total_expenditure: totalExpenditure,
    profit_after_all_expenses: profitAfterAllExpenses,
    profit_margin_pct: profitMarginPct,
    remarks: input.remarks || "",
    created_at: new Date().toISOString(),
  };
}

export function getMonthlyPnL(filters?: { month?: string; clientId?: string; projectId?: string }): MonthlyProfitLoss[] {
  let list = getLocalStorage<MonthlyProfitLoss[]>(STORAGE_KEY_PNL, INITIAL_PNL_RECORDS);

  if (filters?.month && filters.month !== "all") {
    // Compare YYYY-MM
    const targetMonthPrefix = filters.month.slice(0, 7);
    list = list.filter((r) => r.month.slice(0, 7) === targetMonthPrefix);
  }
  if (filters?.clientId && filters.clientId !== "all") {
    list = list.filter((r) => r.client_id === filters.clientId);
  }
  if (filters?.projectId && filters.projectId !== "all") {
    list = list.filter((r) => r.project_id === filters.projectId);
  }

  return list.sort((a, b) => new Date(b.bill_date).getTime() - new Date(a.bill_date).getTime());
}

export function saveMonthlyPnLRecord(record: MonthlyProfitLoss): MonthlyProfitLoss {
  const records = getMonthlyPnL();
  const existingIdx = records.findIndex((r) => r.id === record.id || r.bill_no === record.bill_no);

  if (existingIdx >= 0) {
    records[existingIdx] = record;
  } else {
    records.unshift(record);
  }

  setLocalStorage(STORAGE_KEY_PNL, records);
  return record;
}

export function deleteMonthlyPnLRecord(id: string): void {
  const records = getMonthlyPnL().filter((r) => r.id !== id);
  setLocalStorage(STORAGE_KEY_PNL, records);
}

// ─── CSV Export Function (Matches User's Snippet 1 Schema) ────────────────────
export function generateMonthlyPnLCSV(records: MonthlyProfitLoss[]): string {
  const headers = [
    "S No.",
    "Client Name",
    "GSTIN",
    "Office Address",
    "State",
    "Bill No.",
    "Month",
    "Bill Date",
    "Billing Period",
    "Bill Amount",
    "IGST",
    "CGST",
    "SGST",
    "Total",
    "TDS",
    "Ded.",
    "Net Receiable",
    "Salary",
    "EPF",
    "ESIC ",
    "PT ",
    "LEF",
    "Site Maintainance ",
    "Other Expen.",
    "Profit after All Expen.",
  ];

  const rows = records.map((r, index) => [
    index + 1,
    `"${(r.client_name || "").replace(/"/g, '""')}"`,
    `"${r.gstin || ""}"`,
    `"${(r.office_address || "").replace(/"/g, '""')}"`,
    `"${r.state || ""}"`,
    `"${r.bill_no || ""}"`,
    r.month,
    r.bill_date,
    `"${r.billing_period || ""}"`,
    r.bill_amount,
    r.igst || "",
    r.cgst || "",
    r.sgst || "",
    r.total_bill,
    r.tds || "",
    r.deductions || "",
    r.net_receivable,
    r.salary,
    r.epf,
    r.esic,
    r.pt,
    r.lef,
    r.site_maintenance,
    r.other_expenses,
    r.profit_after_all_expenses,
  ]);

  return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
}
