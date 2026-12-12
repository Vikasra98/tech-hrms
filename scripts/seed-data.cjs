const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://lgrqxibvuoghuntbggkl.supabase.co";
const SUPABASE_KEY = "sb_publishable_ChaP2dwDuOOiFemsZl0S4Q_mhpskkVt";

const client = createClient(SUPABASE_URL, SUPABASE_KEY);

async function seed() {
  console.log("Signing in as Superadmin...");
  const { data: auth, error: authErr } = await client.auth.signInWithPassword({
    email: "superadmin@techrefresh.demo",
    password: "TRSDemo@2026!",
  });

  if (authErr || !auth.user) {
    console.error("Superadmin login failed:", authErr);
    process.exit(1);
  }
  console.log("Logged in as Superadmin successfully. User ID:", auth.user.id);

  // 1. Get existing vendors
  const { data: vendors } = await client.from("vendors").select("id, code, name");
  const vendorMap = {};
  for (const v of (vendors || [])) {
    vendorMap[v.code] = v.id;
  }
  console.log("Loaded vendors:", vendorMap);

  // 2. Get existing employees
  const { data: employees } = await client.from("employees").select("id, employee_code, vendor_id, full_name, user_id");
  console.log("Loaded employees count:", employees?.length);

  const empMap = {};
  for (const e of (employees || [])) {
    empMap[e.employee_code] = e;
  }

  const rahul = empMap["EMP-BP-101"];
  const bpVendorId = vendorMap["BP-001"];

  // 3. Seed Attendance for all 15 employees for today and recent days
  console.log("Seeding attendance records...");
  const todayStr = new Date().toISOString().split("T")[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];

  for (const emp of (employees || [])) {
    // Yesterday attendance
    await client.from("attendance").upsert({
      employee_id: emp.id,
      vendor_id: emp.vendor_id,
      work_date: yesterday,
      status: "present",
      check_in: "09:00:00",
      check_out: "18:00:00",
      working_hours: 9.0,
      remarks: "Regular biometric punch",
    }, { onConflict: "employee_id,work_date" });

    // Today attendance
    const isSpecial = emp.employee_code === "EMP-BP-102";
    const status = isSpecial ? "leave" : "present";
    await client.from("attendance").upsert({
      employee_id: emp.id,
      vendor_id: emp.vendor_id,
      work_date: todayStr,
      status,
      check_in: status === "present" ? "09:05:00" : null,
      check_out: null,
      working_hours: status === "present" ? 8.5 : 0,
      remarks: status === "present" ? "On duty" : "Approved medical leave",
    }, { onConflict: "employee_id,work_date" });
  }
  console.log("Attendance seeded.");

  // 4. Seed Salary Structures for all employees
  console.log("Seeding salary structures...");
  for (const emp of (employees || [])) {
    const { error: salErr } = await client.from("salary_structures").upsert({
      employee_id: emp.id,
      vendor_id: emp.vendor_id,
      effective_from: "2025-01-01",
      basic: 25000,
      hra: 10000,
      other_allowances: 5000,
      pf_deduction: 1800,
      esic_deduction: 300,
      tds: 500,
      advance_recovery: 0,
      other_deductions: 200,
    }, { onConflict: "employee_id,effective_from" });
    if (salErr) {
      console.error("Salary structure error for", emp.employee_code, ":", salErr.message);
    }
  }
  console.log("Salary structures seeded.");

  // 5. Seed Payrolls
  console.log("Seeding payrolls...");
  if (bpVendorId) {
    // September approved payroll
    let { data: sepPr } = await client
      .from("payrolls")
      .select("id")
      .eq("vendor_id", bpVendorId)
      .eq("payroll_month", "2026-09-01")
      .maybeSingle();

    if (!sepPr) {
      const { data: insertedPr, error: prErr } = await client
        .from("payrolls")
        .insert({
          vendor_id: bpVendorId,
          payroll_month: "2026-09-01",
          working_days: 26,
          status: "approved",
          approved_by: auth.user.id,
          approved_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (prErr) {
        console.error("Sep payroll insert error:", prErr.message);
      } else {
        sepPr = insertedPr;
      }
    }

    if (sepPr && rahul) {
      const { error: piErr } = await client.from("payroll_items").upsert({
        payroll_id: sepPr.id,
        employee_id: rahul.id,
        vendor_id: bpVendorId,
        working_days: 26,
        paid_days: 26,
        unpaid_days: 0,
        monthly_gross: 40000,
        prorated_gross: 40000,
        net_salary: 37200,
        additional_earnings: 0,
        pf: 1800,
        esic: 300,
        tds: 500,
        advance_recovery: 0,
        other_deductions: 200,
        payment_status: "paid",
        payment_date: "2026-10-05",
        payment_mode: "bank_transfer",
        payment_reference: "NEFT-TRS-20261005-01",
      }, { onConflict: "payroll_id,employee_id" });
      if (piErr) {
        console.error("Payroll item insert error:", piErr.message);
      }
    }

    // October submitted payroll (awaiting Superadmin signoff)
    let { data: octPr } = await client
      .from("payrolls")
      .select("id")
      .eq("vendor_id", bpVendorId)
      .eq("payroll_month", "2026-10-01")
      .maybeSingle();

    if (!octPr) {
      const { data: insertedOct, error: octErr } = await client
        .from("payrolls")
        .insert({
          vendor_id: bpVendorId,
          payroll_month: "2026-10-01",
          working_days: 26,
          status: "submitted",
          submitted_by: auth.user.id,
          submitted_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (octErr) {
        console.error("Oct payroll insert error:", octErr.message);
      } else {
        octPr = insertedOct;
      }
    }

    if (octPr && rahul) {
      await client.from("payroll_items").upsert({
        payroll_id: octPr.id,
        employee_id: rahul.id,
        vendor_id: bpVendorId,
        working_days: 26,
        paid_days: 26,
        unpaid_days: 0,
        monthly_gross: 40000,
        prorated_gross: 40000,
        net_salary: 37200,
        additional_earnings: 0,
        pf: 1800,
        esic: 300,
        tds: 500,
        advance_recovery: 0,
        other_deductions: 200,
        payment_status: "pending",
      });
    }
  }
  console.log("Payrolls seeded.");

  // 6. Seed Inventory Items & Assignment to Rahul
  console.log("Seeding inventory...");
  const items = [
    {
      item_code: "HW-001",
      item_name: "Dell Latitude 5420 Laptop",
      category: "Hardware",
      serial_number: "DL-LAT-5420-9921",
      quantity: 10,
      available_quantity: 8,
      cost: 65000,
      condition: "good",
    },
    {
      item_code: "TL-002",
      item_name: "Digital Multimeter Fluke 117",
      category: "Tools",
      serial_number: "FLK-117-48821",
      quantity: 5,
      available_quantity: 4,
      cost: 14000,
      condition: "good",
    },
    {
      item_code: "SF-003",
      item_name: "Safety Helmet & Harness Kit",
      category: "Safety Gear",
      serial_number: "SAF-HRN-2025-01",
      quantity: 20,
      available_quantity: 15,
      cost: 3500,
      condition: "good",
    },
  ];

  for (const it of items) {
    let { data: existingIt } = await client
      .from("inventory_items")
      .select("id")
      .eq("item_code", it.item_code)
      .maybeSingle();

    if (!existingIt) {
      const { data: insIt, error: itErr } = await client
        .from("inventory_items")
        .insert(it)
        .select("id")
        .single();
      if (itErr) {
        console.error("Inventory insert error:", itErr.message);
      } else {
        existingIt = insIt;
      }
    }

    if (existingIt && rahul && it.category === "Hardware") {
      const { data: existingAss } = await client
        .from("inventory_assignments")
        .select("id")
        .eq("item_id", existingIt.id)
        .eq("employee_id", rahul.id)
        .maybeSingle();

      if (!existingAss) {
        await client.from("inventory_assignments").insert({
          item_id: existingIt.id,
          employee_id: rahul.id,
          vendor_id: rahul.vendor_id,
          quantity: 1,
          issue_date: "2025-01-16",
          status: "issued",
          acknowledgement: "Received in good working condition",
        });
      }
    }
  }
  console.log("Inventory seeded.");

  // 7. Seed Job Openings
  console.log("Seeding recruitment openings...");
  if (bpVendorId) {
    const { data: existingJob } = await client
      .from("job_openings")
      .select("id")
      .eq("vendor_id", bpVendorId)
      .eq("title", "Senior HVAC Engineer")
      .maybeSingle();

    if (!existingJob) {
      await client.from("job_openings").insert({
        title: "Senior HVAC Engineer",
        vendor_id: bpVendorId,
        positions: 2,
        location: "Mumbai",
        salary_min: 35000,
        salary_max: 50000,
        required_skills: "Chiller maintenance, AHU, VRV, Electrical troubleshooting",
        description: "Responsible for commercial building HVAC preventative and corrective maintenance.",
        approval_status: "approved",
        publication_status: "open",
      });
    }
  }
  console.log("Job openings seeded.");

  console.log("=== COMPREHENSIVE SEED COMPLETE ===");
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
