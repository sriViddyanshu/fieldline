import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Component, OnInit, inject } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { FormsModule } from "@angular/forms";
import { TableScrollComponent } from "../../shared/table-scroll.component";
import { formatDateInput, formatDateOnly, formatTimestamp, formatTimestampInput } from "../../shared/date-display";

type FleetModule =
  | "customers" | "contracts" | "drivers" | "driver-assignments" | "toll-accounts" | "transponders"
  | "transactions" | "violations" | "payments" | "maintenance" | "trips"
  | "tasks" | "approvals" | "activity" | "toll-payment-history" | "toll-account-ledger" | "toll-account-balances";

type FleetRow = Record<string, unknown>;

interface FleetField {
  key: string;
  label: string;
  type?: string;
  min?: number;
  required?: boolean;
  options?: string[];
  lookup?: string;
  multiple?: boolean;
}

interface FleetPageDefinition {
  title: string;
  description: string;
  singular: string;
  endpoint: string;
  readOnly?: boolean;
  allowDelete?: boolean;
  fields: FleetField[];
  columns: { key: string; label: string; help?: string }[];
}

const PAYER_OPTIONS = ["Customer", "FMC", "Owner", "Other"];
const STATUS_OPTIONS = ["Active", "Inactive"];
const VEHICLE_FIELD: FleetField = { key: "vehicle_id", label: "Vehicle", lookup: "vehicles" };
const REQUIRED_VEHICLE_FIELD: FleetField = { ...VEHICLE_FIELD, required: true };

const PAGES: Record<FleetModule, FleetPageDefinition> = {
  customers: {
    title: "Customers", description: "Customer accounts, operating locations, and contacts.", singular: "customer", endpoint: "customers",
    fields: [
      { key: "account_number", label: "Customer account" }, { key: "name", label: "Customer name", required: true },
      { key: "operating_site_id", label: "Operating location (Geotab Site)", lookup: "sites" },
      { key: "contact_name", label: "Contact name" },
      { key: "email", label: "Email", type: "email" }, { key: "phone", label: "Phone" },
      { key: "status", label: "Status", options: ["Active", "Inactive"], required: true },
    ],
    columns: [{ key: "account_number", label: "Account" }, { key: "name", label: "Customer" }, { key: "operating_location", label: "Operating location" }, { key: "contact_name", label: "Contact" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "status", label: "Status" }],
  },
  contracts: {
    title: "Contracts", description: "Contract dates, covered vehicles, and who pays each charge type.", singular: "contract", endpoint: "contracts",
    fields: [
      { key: "customer_id", label: "Customer", lookup: "customers", required: true },
      { key: "contract_number", label: "Contract number", required: true },
      { key: "start_date", label: "Starts", type: "date" }, { key: "end_date", label: "Ends", type: "date" },
      { key: "covered_vehicle_ids", label: "Covered vehicles", lookup: "vehicles", multiple: true },
      { key: "toll_payer", label: "Tolls paid by", options: PAYER_OPTIONS, required: true },
      { key: "violation_payer", label: "Violations paid by", options: PAYER_OPTIONS, required: true },
      { key: "maintenance_payer", label: "Maintenance paid by", options: PAYER_OPTIONS, required: true },
      { key: "other_charge_payer", label: "Other charges paid by", options: PAYER_OPTIONS, required: true },
      { key: "rules_notes", label: "Rules and notes", type: "textarea" },
      { key: "status", label: "Status", options: ["Draft", "Active", "Expired", "Terminated"], required: true },
    ],
    columns: [{ key: "contract_number", label: "Contract" }, { key: "customer_name", label: "Customer" }, { key: "contract_period", label: "Contract period" }, { key: "contract_details", label: "Contract details" }, { key: "status", label: "Status" }],
  },
  drivers: {
    title: "Drivers", description: "Driver identity, customer or employer, contact details, and active status. License details are intentionally not collected here.", singular: "driver", endpoint: "drivers",
    fields: [
      { key: "driver_id", label: "Driver ID", required: true }, { key: "name", label: "Driver name", required: true },
      { key: "customer_id", label: "Customer", lookup: "customers" }, { key: "employer", label: "Employer" },
      { key: "email", label: "Email", type: "email" }, { key: "phone", label: "Phone" },
      { key: "status", label: "Status", options: ["Active", "Inactive", "Suspended"], required: true },
    ],
    columns: [{ key: "driver_id", label: "Driver ID" }, { key: "name", label: "Driver" }, { key: "customer_name", label: "Customer" }, { key: "assigned_vehicle_names", label: "Assigned vehicles" }, { key: "employer", label: "Employer" }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" }, { key: "status", label: "Status" }],
  },
  "driver-assignments": {
    title: "Driver assignments", description: "See which driver is using each vehicle, for which customer, and during what dates.", singular: "driver assignment", endpoint: "driver-assignments",
    fields: [
      REQUIRED_VEHICLE_FIELD, { key: "driver_id", label: "Driver", lookup: "drivers" },
      { key: "customer_id", label: "Customer", lookup: "customers" }, { key: "contract_id", label: "Contract", lookup: "contracts" },
      { key: "assignment_start", label: "Assignment starts", type: "datetime-local", required: true },
      { key: "assignment_end", label: "Assignment ends", type: "datetime-local" },
      { key: "status", label: "Status", options: ["Assigned", "Unassigned", "Ended", "Suspended"], required: true },
      { key: "handover_notes", label: "Notes for this assignment", type: "textarea" },
    ],
    columns: [{ key: "vehicle_name", label: "Vehicle" }, { key: "driver_name", label: "Driver" }, { key: "customer_name", label: "Customer" }, { key: "contract_number", label: "Contract" }, { key: "assignment_start", label: "From" }, { key: "assignment_end", label: "Through" }, { key: "status", label: "Status" }, { key: "handover_notes", label: "Notes" }],
  },
  "toll-accounts": {
    title: "Toll accounts", description: "Account ownership, toll program, billing, replenishment settings, and dated balance details.", singular: "toll account", endpoint: "toll-accounts",
    fields: [
      { key: "customer_id", label: "Customer", lookup: "customers" },
      { key: "provider", label: "Provider", required: true }, { key: "authority", label: "Toll authority" },
      { key: "account_reference", label: "Account reference", required: true }, { key: "account_display_name", label: "Account display name" },
      { key: "account_holder_legal_name", label: "Account holder legal name" },
      { key: "account_holder_type", label: "Account holder type", options: ["FMC", "Customer"] },
      { key: "account_opened", label: "Account opened", type: "date" },
      { key: "billing_method", label: "Billing method" },
      { key: "auto_replenishment", label: "Auto replenishment", options: ["Yes", "No"], required: true },
      { key: "auto_replenishment_threshold", label: "Replenishment threshold", type: "number" },
      { key: "last_known_balance", label: "Last known balance", type: "number" }, { key: "balance_as_of", label: "Balance as of", type: "datetime-local" },
      { key: "payment_method_status", label: "Payment method status" },
      { key: "fmc_branch", label: "FMC branch" }, { key: "service_region", label: "Service region" },
      { key: "portal_reference", label: "Portal reference" }, { key: "last_sync_at", label: "Last sync", type: "datetime-local" },
      { key: "status", label: "Status", options: ["Active", "Inactive", "Suspended", "Closed"], required: true },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
    columns: [
      { key: "customer_name", label: "Customer", help: "The customer record this toll account belongs to; use the Customer field when creating or editing an account." },
      { key: "account_reference", label: "Account reference", help: "The account identifier used to find the account in toll-provider records." },
      { key: "account_display_name", label: "Account", help: "A human-readable name for this account in Fieldline." },
      { key: "provider", label: "Toll program", help: "The toll network or provider that bills or processes this account." },
      { key: "account_holder_legal_name", label: "Account holder", help: "The legal person or organization responsible for the account." },
      { key: "account_holder_type", label: "Holder type", help: "Whether the account belongs to the customer or the fleet management company (FMC)." },
      { key: "status", label: "Status", help: "Whether the account is active, inactive, suspended, or closed." },
      { key: "billing_method", label: "Billing method", help: "How the provider collects charges, such as a prepaid balance or monthly invoice." },
      { key: "auto_replenishment", label: "Auto replenish", help: "Whether funds are automatically added when the balance reaches its threshold." },
      { key: "auto_replenishment_threshold", label: "Threshold", help: "The balance level that triggers an automatic top-up; only relevant when auto-replenishment is enabled." },
      { key: "last_known_balance", label: "Last balance", help: "The most recently recorded balance. It is not a live balance unless the provider has synced it." },
      { key: "balance_as_of", label: "Balance as of", help: "The date and time when the last known balance was reported." },
      { key: "payment_method_status", label: "Payment method", help: "A status or description of the payment method on file; do not enter card or bank details." },
      { key: "fmc_branch", label: "Branch", help: "The FMC branch or operations team responsible for administering the account." },
      { key: "service_region", label: "Service region", help: "The geographic area where this toll account is intended to be used." },
    ],
  },
  "toll-payment-history": {
    title: "Toll payment history", description: "Read-only source history of toll account payment events, including failed attempts and items awaiting reconciliation.", singular: "toll payment event", endpoint: "toll-payment-history", readOnly: true, fields: [],
    columns: [{ key: "payment_reference", label: "Payment record" }, { key: "transaction_reference", label: "Transaction" }, { key: "related_notice_number", label: "Related notice" }, { key: "vehicle_name", label: "Vehicle" }, { key: "account_reference", label: "Toll account" }, { key: "passage_at", label: "Passage time" }, { key: "payment_at", label: "Payment event" }, { key: "payment_status", label: "Payment status" }, { key: "amount", label: "Amount" }, { key: "provider_payment_reference", label: "Provider reference" }, { key: "exception_code", label: "Exception" }],
  },
  "toll-account-ledger": {
    title: "Toll account ledger", description: "Read-only account opening balances, toll debits, funding credits, and running balances from the source ledger.", singular: "ledger entry", endpoint: "toll-account-ledger", readOnly: true, fields: [],
    columns: [{ key: "ledger_reference", label: "Ledger entry" }, { key: "account_reference", label: "Toll account" }, { key: "occurred_at", label: "When" }, { key: "entry_type", label: "Entry type" }, { key: "transaction_reference", label: "Transaction" }, { key: "payment_reference", label: "Payment/funding ref" }, { key: "vehicle_name", label: "Vehicle" }, { key: "signed_amount", label: "Signed amount" }, { key: "running_balance", label: "Running balance" }, { key: "currency", label: "Currency" }],
  },
  "toll-account-balances": {
    title: "Toll account balances", description: "Review dated balances alongside the vehicles assigned to each toll account. Snapshots reconcile opening funds, replenishments, and settled toll debits; balances are historical, not live.", singular: "balance snapshot", endpoint: "toll-account-balances", allowDelete: false,
    fields: [
      { key: "toll_account_id", label: "Toll account", lookup: "toll-accounts", required: true },
      { key: "account_holder", label: "Account holder" }, { key: "account_status", label: "Account status", required: true },
      { key: "snapshot_at", label: "Snapshot time", type: "datetime-local", required: true },
      { key: "opening_balance", label: "Opening balance", type: "number", required: true },
      { key: "replenishment_credits", label: "Replenishment credits", type: "number", required: true },
      { key: "settled_toll_debits", label: "Settled toll debits", type: "number", required: true },
      { key: "calculated_ending_balance", label: "Calculated ending balance", type: "number", required: true },
      { key: "source_ending_balance", label: "Source ending balance", type: "number", required: true },
      { key: "balance_difference", label: "Balance difference", type: "number", min: -9999999999.99, required: true },
      { key: "reconciliation_result", label: "Reconciliation result", required: true },
      { key: "successful_toll_charges", label: "Successful toll charges", type: "number", required: true },
      { key: "failed_attempts", label: "Failed attempts", type: "number", required: true },
      { key: "currency", label: "Currency", required: true }, { key: "source_workbook", label: "Source workbook" },
    ],
    columns: [{ key: "account_reference", label: "Toll account" }, { key: "vehicle_names", label: "Vehicles" }, { key: "account_holder", label: "Account holder" }, { key: "account_status", label: "Status" }, { key: "snapshot_at", label: "As of" }, { key: "opening_balance", label: "Opening" }, { key: "replenishment_credits", label: "Credits" }, { key: "settled_toll_debits", label: "Settled toll debits" }, { key: "calculated_ending_balance", label: "Calculated balance" }, { key: "source_ending_balance", label: "Source balance" }, { key: "balance_difference", label: "Difference" }, { key: "reconciliation_result", label: "Reconciliation" }, { key: "successful_toll_charges", label: "Successful charges" }, { key: "failed_attempts", label: "Failed attempts" }, { key: "currency", label: "Currency" }, { key: "source_workbook", label: "Source workbook" }],
  },
  transponders: {
    title: "Transponders", description: "Effective-dated transponder-to-vehicle and plate assignments.", singular: "transponder assignment", endpoint: "transponders",
    fields: [
      { key: "toll_account_id", label: "Toll account", lookup: "toll-accounts", required: true },
      { key: "transponder_id", label: "Transponder ID", required: true }, VEHICLE_FIELD,
      { key: "plate_number", label: "Assigned plate" }, { key: "effective_start", label: "Effective from", type: "date", required: true },
      { key: "effective_end", label: "Effective through", type: "date" },
      { key: "status", label: "Status", options: ["Active", "Inactive", "Lost", "Returned"], required: true },
    ],
    columns: [{ key: "provider_name", label: "Account" }, { key: "transponder_id", label: "Transponder" }, { key: "vehicle_name", label: "Vehicle" }, { key: "plate_number", label: "Plate" }, { key: "effective_start", label: "From" }, { key: "effective_end", label: "Through" }, { key: "status", label: "Status" }],
  },
  transactions: {
    title: "Toll transactions", description: "Toll authority events, location, charge, and posting status.", singular: "toll transaction", endpoint: "transactions",
    fields: [
      { key: "authority", label: "Authority", required: true }, { key: "toll_account_id", label: "Toll account", lookup: "toll-accounts" },
      { key: "transponder_id", label: "Transponder ID" }, VEHICLE_FIELD, { key: "plate_number", label: "Plate at event" },
      { key: "transaction_reference", label: "Transaction ID", required: true },
      { key: "toll_at", label: "Toll timestamp", type: "datetime-local", required: true },
      { key: "location", label: "Toll location" }, { key: "amount", label: "Amount", type: "number", required: true },
      { key: "posting_status", label: "Posting status", options: ["Posted", "Pending", "Rejected", "Disputed"], required: true },
    ],
    columns: [{ key: "authority", label: "Authority" }, { key: "transaction_reference", label: "Transaction ID" }, { key: "vehicle_name", label: "Vehicle" }, { key: "plate_number", label: "Plate" }, { key: "toll_at", label: "Timestamp" }, { key: "location", label: "Location" }, { key: "amount", label: "Amount" }, { key: "posting_status", label: "Posting" }],
  },
  violations: {
    title: "Toll violations & disputes", description: "Review each notice against its vehicle and toll transaction, then track verification, evidence, approvals, deadlines, and authority outcomes. Duplicate notices are prevented per FMC and authority.", singular: "violation case", endpoint: "violations",
    fields: [
      { key: "managing_fmc", label: "Managing FMC", required: true }, { key: "authority", label: "Authority", required: true },
      { key: "notice_number", label: "Notice number", required: true }, VEHICLE_FIELD,
      { key: "transaction_id", label: "Related transaction", lookup: "transactions" },
      { key: "plate_shown", label: "Plate shown on notice" }, { key: "event_at", label: "Event time", type: "datetime-local" },
      { key: "event_details", label: "Event details", type: "textarea" }, { key: "amount", label: "Amount", type: "number" },
      { key: "deadline", label: "Response deadline", type: "date" },
      { key: "verification_status", label: "Verification", options: ["Pending", "Verified", "Mismatch", "Needs evidence"], required: true },
      { key: "evidence_link", label: "Evidence link", type: "url" },
      { key: "recommendation", label: "Recommendation", type: "textarea" },
      { key: "approval_status", label: "Approval", options: ["Pending", "Approved", "Rejected"], required: true },
      { key: "authority_outcome", label: "Authority outcome", options: ["", "Paid", "Dismissed", "Reduced", "Upheld", "Appealed"] },
      { key: "case_status", label: "Case status", options: ["Open", "In review", "Disputed", "Paid", "Closed"], required: true },
      { key: "case_owner", label: "Case owner" }, { key: "next_action", label: "Next action" },
    ],
    columns: [
      { key: "source_case_id", label: "Case ID" },
      { key: "notice_number", label: "Notice" },
      { key: "vehicle_name", label: "Vehicle" },
      { key: "authority", label: "Authority" },
      { key: "transaction_reference", label: "Transaction" },
      { key: "amount", label: "Amount" },
      { key: "case_status", label: "Case status" },
      { key: "case_details", label: "Review" },
    ],
  },
  payments: {
    title: "Payments & chargebacks", description: "Keep authority payments and customer chargebacks as separate, independently reconciled records.", singular: "payment or chargeback", endpoint: "payments",
    fields: [
      { key: "payment_type", label: "Payment type", options: ["Authority payment", "Customer chargeback"], required: true },
      { key: "violation_id", label: "Violation notice", lookup: "violations" }, VEHICLE_FIELD,
      { key: "customer_id", label: "Customer", lookup: "customers" }, { key: "paid_party", label: "Paid party" },
      { key: "payment_reference", label: "Payment reference" }, { key: "amount", label: "Amount", type: "number", required: true },
      { key: "status", label: "Status", options: ["Pending", "Paid", "Failed", "Reconciled", "Disputed"], required: true },
      { key: "paid_at", label: "Paid at", type: "datetime-local" }, { key: "receipt_link", label: "Receipt link", type: "url" },
      { key: "reconciliation_notes", label: "Reconciliation notes", type: "textarea" },
    ],
    columns: [{ key: "payment_type", label: "Type" }, { key: "notice_number", label: "Violation" }, { key: "vehicle_name", label: "Vehicle" }, { key: "customer_name", label: "Customer" }, { key: "paid_party", label: "Paid party" }, { key: "payment_reference", label: "Reference" }, { key: "amount", label: "Amount" }, { key: "status", label: "Status" }, { key: "paid_at", label: "Paid at" }],
  },
  maintenance: {
    title: "Maintenance & inspections", description: "Plan schedules by date or mileage; record vendors, repairs, costs, downtime, work orders, and inspection results.", singular: "maintenance record", endpoint: "maintenance",
    fields: [
      REQUIRED_VEHICLE_FIELD, { key: "work_order_id", label: "Work order", lookup: "work-orders" },
      { key: "service_type", label: "Service or inspection type", required: true },
      { key: "schedule_date", label: "Scheduled date", type: "date" }, { key: "due_date", label: "Due date", type: "date" },
      { key: "due_mileage", label: "Due odometer", type: "number" },
      { key: "mileage_unit", label: "Odometer unit", options: ["km", "mi"], required: true },
      { key: "vendor", label: "Vendor" }, { key: "repairs", label: "Repairs and work performed", type: "textarea" },
      { key: "cost", label: "Cost", type: "number" }, { key: "downtime_start", label: "Downtime start", type: "datetime-local" },
      { key: "downtime_end", label: "Downtime end", type: "datetime-local" },
      { key: "inspection_result", label: "Inspection result", options: ["", "Pass", "Fail", "Advisory"] },
      { key: "status", label: "Status", options: ["Scheduled", "In progress", "Completed", "Overdue", "Cancelled"], required: true },
    ],
    columns: [{ key: "vehicle_name", label: "Vehicle" }, { key: "work_order_title", label: "Work order" }, { key: "service_type", label: "Service" }, { key: "due_date", label: "Due date" }, { key: "due_mileage", label: "Due mileage" }, { key: "vendor", label: "Vendor" }, { key: "cost", label: "Cost" }, { key: "inspection_result", label: "Inspection" }, { key: "status", label: "Status" }],
  },
  trips: {
    title: "Telematics trips", description: "Record device-to-vehicle assignment windows, trip times, distance, and locations. This is a manual operational record, not a live telematics connection.", singular: "trip", endpoint: "trips",
    fields: [
      REQUIRED_VEHICLE_FIELD, { key: "device_id", label: "Device ID" },
      { key: "assignment_start", label: "Device assignment from", type: "datetime-local" },
      { key: "assignment_end", label: "Device assignment through", type: "datetime-local" },
      { key: "trip_start", label: "Trip start", type: "datetime-local", required: true },
      { key: "trip_end", label: "Trip end", type: "datetime-local" },
      { key: "distance", label: "Distance", type: "number" },
      { key: "distance_unit", label: "Distance unit", options: ["km", "mi"], required: true },
      { key: "start_location", label: "Start location" }, { key: "end_location", label: "End location" },
      { key: "evidence_link", label: "Trip evidence", type: "url" },
    ],
    columns: [{ key: "vehicle_name", label: "Vehicle" }, { key: "device_id", label: "Device" }, { key: "trip_start", label: "Trip start" }, { key: "trip_end", label: "Trip end" }, { key: "distance", label: "Distance" }, { key: "distance_unit", label: "Unit" }, { key: "start_location", label: "From" }, { key: "end_location", label: "To" }],
  },
  tasks: {
    title: "Tasks & evidence requests", description: "Assign owners, next actions, deadlines, and missing-evidence requests.", singular: "task", endpoint: "tasks",
    fields: [
      VEHICLE_FIELD, { key: "violation_id", label: "Violation case", lookup: "violations" },
      { key: "case_owner", label: "Owner" }, { key: "next_action", label: "Next action", type: "textarea", required: true },
      { key: "due_at", label: "Due at", type: "datetime-local" }, { key: "evidence_request", label: "Missing evidence request", type: "textarea" },
      { key: "status", label: "Status", options: ["Open", "In progress", "Waiting for evidence", "Completed", "Cancelled"], required: true },
    ],
    columns: [{ key: "vehicle_name", label: "Vehicle" }, { key: "notice_number", label: "Violation" }, { key: "case_owner", label: "Owner" }, { key: "next_action", label: "Next action" }, { key: "due_at", label: "Due" }, { key: "evidence_request", label: "Evidence needed" }, { key: "status", label: "Status" }],
  },
  approvals: {
    title: "Approvals", description: "Record decision-maker, approval outcome, decision time, and notes for cases and tasks.", singular: "approval", endpoint: "approvals",
    fields: [
      { key: "task_id", label: "Related task", lookup: "tasks" }, { key: "violation_id", label: "Violation case", lookup: "violations" },
      { key: "approver", label: "Approver", required: true },
      { key: "decision", label: "Decision", options: ["Pending", "Approved", "Rejected", "Needs changes"], required: true },
      { key: "decided_at", label: "Decision time", type: "datetime-local" }, { key: "notes", label: "Decision notes", type: "textarea" },
    ],
    columns: [{ key: "approver", label: "Approver" }, { key: "next_action", label: "Task" }, { key: "notice_number", label: "Violation" }, { key: "decision", label: "Decision" }, { key: "decided_at", label: "Decided at" }, { key: "notes", label: "Notes" }],
  },
  activity: {
    title: "Vehicle activity log", description: "Append-only history of who added, changed, or deleted vehicle and fleet records, with the before-and-after values.", singular: "activity entry", endpoint: "activity", readOnly: true, fields: [],
    columns: [{ key: "created_at", label: "When" }, { key: "actor_name", label: "Changed by" }, { key: "actor_type", label: "Actor" }, { key: "action", label: "Action" }, { key: "entity_type", label: "Record type" }, { key: "entity_id", label: "Record ID" }, { key: "vehicle_name", label: "Vehicle" }, { key: "change_data", label: "Changes" }],
  },
};

@Component({
  selector: "fieldline-fleet-module-page",
  standalone: true,
  imports: [CommonModule, FormsModule, TableScrollComponent],
  template: `
    <section class="page fleet-module-page">
      <header class="page-head">
        <div><p class="eyebrow">FLEET OPERATIONS</p><h1>{{ definition.title }}</h1><p class="lede">{{ definition.description }}</p></div>
        <span class="live-pill"><span class="status-dot"></span>{{ apiState }}</span>
      </header>
      <div class="toolbar">
        <label class="search"><span aria-hidden="true">⌕</span><input [(ngModel)]="filterText" [placeholder]="'Search ' + definition.title.toLowerCase()" [attr.aria-label]="'Search ' + definition.title"></label>
        <button *ngIf="!definition.readOnly" class="primary" type="button" (click)="openForm()">＋ Add {{ definition.singular }}</button>
      </div>
      <details *ngIf="module === 'toll-accounts'" class="panel toll-column-guide">
        <summary><strong>Toll account column guide</strong><span>What each table column means</span></summary>
        <dl>
          <div *ngFor="let column of definition.columns"><dt>{{ column.label }}</dt><dd>{{ column.help }}</dd></div>
          <div><dt>Actions</dt><dd>Edit updates the account record; Delete removes it from Fieldline. Neither action changes the toll provider account.</dd></div>
        </dl>
      </details>
      <p *ngIf="errorMessage" class="notice error" role="alert">{{ errorMessage }}</p>
      <details class="panel table-panel collapsible-panel" open>
        <summary class="section-summary"><strong>{{ definition.title }} records ({{ filteredRows.length }})</strong><span class="section-toggle-label"></span></summary>
        <fieldline-table-scroll>
          <table *ngIf="filteredRows.length; else emptyState" [class.contracts-table]="module === 'contracts'" [class.violations-table]="module === 'violations'">
            <thead><tr><th *ngFor="let column of definition.columns" [attr.title]="column.help || null">{{ column.label }}</th><th *ngIf="!definition.readOnly" class="actions-heading">Actions</th></tr></thead>
            <tbody><tr *ngFor="let row of filteredRows">
              <td *ngFor="let column of definition.columns" [class.table-nowrap]="isDateColumn(column.key)">
                <ng-container *ngIf="module === 'driver-assignments' && column.key === 'handover_notes'; else coveredVehicleCell">
                  <span class="assignment-note">{{ assignmentNote(row[column.key]) }}</span>
                </ng-container>
                <ng-template #coveredVehicleCell>
                  <button *ngIf="module === 'contracts' && column.key === 'contract_details'; else violationDetailsCell" class="text-button contract-details-button" type="button" (click)="openContractDetails(row)">View details</button>
                </ng-template>
                <ng-template #violationDetailsCell>
                  <button *ngIf="module === 'violations' && column.key === 'case_details'; else regularCell" class="text-button contract-details-button" type="button" (click)="openViolationDetails(row)">Review case</button>
                </ng-template>
                <ng-template #regularCell>{{ displayCell(row, column.key) }}</ng-template>
              </td>
              <td *ngIf="!definition.readOnly" class="actions-cell"><button class="text-button" type="button" (click)="openForm(row)">Edit</button><button *ngIf="definition.allowDelete !== false" class="text-button danger-text" type="button" (click)="remove(row)">Delete</button></td>
            </tr></tbody>
          </table>
        </fieldline-table-scroll>
        <ng-template #emptyState><div class="empty-state"><div class="empty-icon">{{ definition.readOnly ? "✓" : "＋" }}</div><h3>{{ apiState !== "API connected" ? definition.title + " data unavailable" : filterText ? "No matching records" : "No " + definition.title.toLowerCase() + " yet" }}</h3><p *ngIf="apiState !== 'API connected'">Resolve the API or database error above before managing these records.</p><p *ngIf="apiState === 'API connected' && !definition.readOnly">Create a record to start maintaining this part of your fleet operations.</p><p *ngIf="apiState === 'API connected' && definition.readOnly">Changes to vehicles and fleet records will appear here with their editor and before-and-after values.</p><button *ngIf="apiState === 'API connected' && !definition.readOnly" class="secondary" type="button" (click)="openForm()">Add {{ definition.singular }}</button></div></ng-template>
      </details>
      <div class="modal-backdrop" *ngIf="formOpen" (click)="closeForm()">
        <form class="modal fleet-modal" (ngSubmit)="save()" (click)="$event.stopPropagation()">
          <div class="modal-head"><div><p class="eyebrow">{{ editing ? "UPDATE RECORD" : "NEW RECORD" }}</p><h2>{{ editing ? "Edit " + definition.singular : "Add " + definition.singular }}</h2></div><button type="button" class="icon-button" aria-label="Close dialog" (click)="closeForm()">×</button></div>
          <div class="fleet-form-grid"><div *ngFor="let field of definition.fields" class="fleet-form-field">
            <label [for]="'fleet-field-' + field.key">{{ field.label }}</label>
            <div *ngIf="field.multiple && field.lookup; else singleValueField" class="fleet-multi-select">
              <input class="fleet-multi-search" type="search" [ngModel]="lookupSearch[field.key]" (ngModelChange)="lookupSearch[field.key] = $event" [name]="field.key + '_search'" [attr.aria-label]="'Search ' + field.label.toLowerCase()" placeholder="Search vehicles">
              <p class="fleet-multi-count">{{ selectedLookupCount(field.key) }} selected</p>
              <div class="fleet-multi-options" *ngIf="filteredLookupOptions(field).length; else noVehicleOptions">
                <label *ngFor="let option of filteredLookupOptions(field)" class="fleet-multi-option">
                  <input type="checkbox" [checked]="isLookupSelected(field.key, option.id)" (change)="toggleLookupOption(field.key, option.id, $event)">
                  <span>{{ option.label }}</span>
                </label>
              </div>
              <ng-template #noVehicleOptions><p class="fleet-multi-empty">{{ lookups[field.lookup]?.length ? "No vehicles match your search." : "No vehicles are available." }}</p></ng-template>
            </div>
            <ng-template #singleValueField>
              <select *ngIf="field.options || field.lookup; else textField" [id]="'fleet-field-' + field.key" [(ngModel)]="draft[field.key]" [name]="field.key" [required]="field.required ?? false">
                <option value="">Select…</option><option *ngFor="let option of optionsFor(field)" [value]="option.id">{{ option.label }}</option>
              </select>
              <ng-template #textField><textarea *ngIf="field.type === 'textarea'; else inputField" [id]="'fleet-field-' + field.key" [(ngModel)]="draft[field.key]" [name]="field.key" rows="3" [required]="field.required ?? false"></textarea>
                <ng-template #inputField><input [id]="'fleet-field-' + field.key" [type]="field.type ?? 'text'" [(ngModel)]="draft[field.key]" [name]="field.key" [required]="field.required ?? false" [min]="field.min ?? (field.type === 'number' ? 0 : null)"></ng-template>
              </ng-template>
            </ng-template>
          </div></div>
          <p *ngIf="errorMessage" class="notice error" role="alert">{{ errorMessage }}</p>
          <div class="modal-actions"><button type="button" class="secondary" (click)="closeForm()">Cancel</button><button type="submit" class="primary" [disabled]="saving">{{ saving ? "Saving…" : "Save record" }}</button></div>
        </form>
      </div>
      <div class="modal-backdrop" *ngIf="contractDetails as contract" (click)="closeContractDetails()">
        <section class="modal contract-details-modal" role="dialog" aria-modal="true" [attr.aria-label]="'Contract details for ' + contract['contract_number']" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div><p class="eyebrow">CONTRACT DETAILS</p><h2>{{ contract["contract_number"] }}</h2><p class="contract-customer">{{ contract["customer_name"] }}</p></div>
            <button type="button" class="icon-button" aria-label="Close contract details" (click)="closeContractDetails()">×</button>
          </div>
          <p class="contract-period-summary">{{ contractPeriod(contract) }}</p>
          <div class="contract-detail-grid">
            <section class="contract-detail-section">
              <h3>Covered vehicles <span>{{ coveredVehicleList(contract).length }}</span></h3>
              <p *ngIf="!coveredVehicleList(contract).length" class="muted-cell">No vehicles linked to this contract.</p>
              <ul *ngIf="coveredVehicleList(contract).length" class="contract-vehicle-list">
                <li *ngFor="let vehicle of coveredVehicleList(contract)">{{ vehicle }}</li>
              </ul>
            </section>
            <section class="contract-detail-section">
              <h3>Who pays</h3>
              <dl class="contract-payers">
                <div><dt>Tolls</dt><dd>{{ contract["toll_payer"] }}</dd></div>
                <div><dt>Violations</dt><dd>{{ contract["violation_payer"] }}</dd></div>
                <div><dt>Maintenance</dt><dd>{{ contract["maintenance_payer"] }}</dd></div>
                <div><dt>Other charges</dt><dd>{{ contract["other_charge_payer"] }}</dd></div>
              </dl>
            </section>
          </div>
          <div class="modal-actions"><button type="button" class="secondary" (click)="closeContractDetails()">Close</button><button type="button" class="primary" (click)="editContract(contract)">Edit contract</button></div>
        </section>
      </div>
      <div class="modal-backdrop" *ngIf="violationDetails as violation" (click)="closeViolationDetails()">
        <section class="modal contract-details-modal" role="dialog" aria-modal="true" [attr.aria-label]="'Violation case details for ' + violation['notice_number']" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div><p class="eyebrow">CASE REVIEW</p><h2>{{ displayCell(violation, "notice_number") }}</h2><p class="contract-customer">{{ displayCell(violation, "source_case_id") }} · {{ displayCell(violation, "vehicle_name") }}</p></div>
            <button type="button" class="icon-button" aria-label="Close case details" (click)="closeViolationDetails()">×</button>
          </div>
          <dl class="case-detail-list">
            <div><dt>Authority</dt><dd>{{ displayCell(violation, "authority") }}</dd></div>
            <div><dt>Related toll transaction</dt><dd>{{ displayCell(violation, "transaction_reference") }}</dd></div>
            <div><dt>Payment record</dt><dd>{{ displayCell(violation, "payment_reference") }}</dd></div>
            <div><dt>Amount</dt><dd>{{ displayCell(violation, "amount") }}</dd></div>
            <div><dt>Response deadline</dt><dd>{{ displayCell(violation, "deadline") }}</dd></div>
            <div><dt>Plate shown</dt><dd>{{ displayCell(violation, "plate_shown") }}</dd></div>
            <div><dt>Event details</dt><dd>{{ displayCell(violation, "event_details") }}</dd></div>
            <div><dt>Verification</dt><dd>{{ displayCell(violation, "verification_status") }}</dd></div>
            <div><dt>Approval</dt><dd>{{ displayCell(violation, "approval_status") }}</dd></div>
            <div><dt>Authority outcome</dt><dd>{{ displayCell(violation, "authority_outcome") }}</dd></div>
            <div><dt>Opened</dt><dd>{{ displayCell(violation, "case_opened_at") }}</dd></div>
            <div><dt>Case owner</dt><dd>{{ displayCell(violation, "case_owner") }}</dd></div>
            <div><dt>Next action</dt><dd>{{ displayCell(violation, "next_action") }}</dd></div>
            <div><dt>Recommendation</dt><dd>{{ displayCell(violation, "recommendation") }}</dd></div>
            <div><dt>Evidence reference</dt><dd>{{ displayCell(violation, "evidence_reference") }}</dd></div>
          </dl>
          <div class="modal-actions"><button type="button" class="secondary" (click)="closeViolationDetails()">Close</button><button type="button" class="primary" (click)="editViolationCase(violation)">Edit case</button></div>
        </section>
      </div>
    </section>
  `,
})
export class FleetModulePageComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  module!: FleetModule;
  definition!: FleetPageDefinition;
  rows: FleetRow[] = [];
  lookups: Record<string, { id: string; label: string }[]> = {};
  lookupSearch: Record<string, string> = {};
  filterText = "";
  apiState = "Checking API";
  errorMessage = "";
  saving = false;
  formOpen = false;
  editing: FleetRow | null = null;
  contractDetails: FleetRow | null = null;
  violationDetails: FleetRow | null = null;
  draft: Record<string, string | string[]> = {};

  ngOnInit(): void {
    const module = this.route.snapshot.data["fleetModule"] as FleetModule;
    this.module = module;
    this.definition = PAGES[module];
    this.load();
    for (const resource of new Set(this.definition.fields.map((field) => field.lookup).filter((value): value is string => Boolean(value)))) {
      this.http.get<{ id: string; label: string }[]>(`/api/fleet-options/${resource}`).subscribe({
        next: (options) => { this.lookups[resource] = options; },
        error: () => { this.lookups[resource] = []; },
      });
    }
  }

  get filteredRows(): FleetRow[] {
    const filter = this.filterText.trim().toLowerCase();
    return filter ? this.rows.filter((row) => Object.values(row).some((value) => this.asText(value).toLowerCase().includes(filter))) : this.rows;
  }

  displayCell(row: FleetRow, key: string): string {
    if (this.module === "contracts" && key === "contract_period") return this.contractPeriod(row);
    if (this.module === "toll-accounts" && key === "customer_name") {
      const customerName = row["customer_name"];
      if (customerName != null && customerName !== "") return this.asText(customerName);
      const customerId = this.asText(row["customer_id"]);
      return this.lookups["customers"]?.find((customer) => customer.id === customerId)?.label ?? "—";
    }
    const value = row[key];
    if (key === "change_data") return this.changeSummary(value);
    if (this.module === "drivers" && key === "assigned_vehicle_names") {
      const vehicles = this.stringArray(value);
      return vehicles.length ? vehicles.join(", ") : "Unassigned";
    }
    if (value == null || value === "") return "—";
    if (typeof value === "object") return this.asText(value);
    const fieldType = this.definition.fields.find((field) => field.key === key)?.type;
    if (fieldType === "date" || key.endsWith("_date")) return formatDateOnly(value);
    if (fieldType === "datetime-local" || key.endsWith("_at") || key === "balance_as_of") return formatTimestamp(value);
    if ((this.module === "drivers" && key === "name")
      || (this.module === "driver-assignments" && key === "driver_name")) {
      return this.cleanDriverName(this.asText(value));
    }
    return this.asText(value);
  }

  isDateColumn(key: string): boolean {
    const fieldType = this.definition.fields.find((field) => field.key === key)?.type;
    return fieldType === "date" || fieldType === "datetime-local" || key.endsWith("_at") || key.endsWith("_date") || key === "balance_as_of";
  }

  coveredVehicleList(row: FleetRow): string[] {
    return this.stringArray(row["covered_vehicle_names"]);
  }

  openContractDetails(row: FleetRow): void {
    this.contractDetails = row;
  }

  closeContractDetails(): void { this.contractDetails = null; }

  openViolationDetails(row: FleetRow): void { this.violationDetails = row; }

  closeViolationDetails(): void { this.violationDetails = null; }

  editViolationCase(row: FleetRow): void {
    this.closeViolationDetails();
    this.openForm(row);
  }

  editContract(row: FleetRow): void {
    this.closeContractDetails();
    this.openForm(row);
  }

  contractPeriod(row: FleetRow): string {
    const start = this.displayCell(row, "start_date");
    const end = this.displayCell(row, "end_date");
    if (start === "—" && end === "—") return "Not specified";
    return `${start} – ${end}`;
  }

  assignmentNote(value: unknown): string {
    if (value == null || value === "") return "—";
    if (typeof value !== "string") return this.assignmentNote(this.asText(value));

    try {
      const parsed: unknown = JSON.parse(value);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const note = (parsed as Record<string, unknown>)["notes"];
        return typeof note === "string" && note.trim() ? this.formatAssignmentNote(note.trim()) : "—";
      }
    } catch {
      return this.formatAssignmentNote(value);
    }

    return this.formatAssignmentNote(value);
  }

  private formatAssignmentNote(note: string): string {
    if (/^current customer and driver assignment\.?$/i.test(note)) return "—";

    const tollMatch = note.match(
      /^MATCHES NOTICE ([A-Z0-9-]+); assigned during toll passage (\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}) ([A-Z]{2,5})$/i,
    );
    if (tollMatch) {
      const [, notice, year, month, day, rawHour, minute, timezone] = tollMatch;
      const hour = Number(rawHour);
      const displayHour = hour % 12 || 12;
      const meridiem = hour < 12 ? "AM" : "PM";
      const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
        .toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
      return `Assignment active at toll passage · ${date}, ${displayHour}:${minute} ${meridiem} ${timezone} · Notice ${notice}`;
    }

    return note;
  }

  optionsFor(field: FleetField): { id: string; label: string }[] {
    if (field.lookup) {
      const options = this.lookups[field.lookup] ?? [];
      return field.lookup === "drivers"
        ? options.map((option) => ({ ...option, label: this.cleanDriverName(option.label) }))
        : options;
    }
    return (field.options ?? []).map((value) => ({ id: value, label: value || "Not recorded" }));
  }

  filteredLookupOptions(field: FleetField): { id: string; label: string }[] {
    const query = (this.lookupSearch[field.key] ?? "").trim().toLowerCase();
    return this.optionsFor(field).filter((option) => option.label.toLowerCase().includes(query));
  }

  isLookupSelected(fieldKey: string, optionId: string): boolean {
    const selected = this.draft[fieldKey];
    return Array.isArray(selected) && selected.includes(optionId);
  }

  selectedLookupCount(fieldKey: string): number {
    const selected = this.draft[fieldKey];
    return Array.isArray(selected) ? selected.length : 0;
  }

  toggleLookupOption(fieldKey: string, optionId: string, event: Event): void {
    const selected = this.draft[fieldKey];
    const current = Array.isArray(selected) ? selected : [];
    const checked = (event.target as HTMLInputElement).checked;
    this.draft[fieldKey] = checked
      ? [...current, optionId]
      : current.filter((value) => value !== optionId);
  }

  openForm(row: FleetRow | null = null): void {
    this.editing = row;
    this.draft = {};
    this.lookupSearch = {};
    for (const field of this.definition.fields) this.draft[field.key] = this.formValue(field.key, row?.[field.key]);
    if (this.module === "drivers" && typeof this.draft["name"] === "string" && this.draft["name"]) {
      this.draft["name"] = this.cleanDriverName(this.draft["name"]);
    }
    if (!row) this.setDefaults();
    this.errorMessage = "";
    this.formOpen = true;
  }

  closeForm(): void { this.formOpen = false; this.errorMessage = ""; }

  save(): void {
    this.saving = true;
    this.errorMessage = "";
    const path = `/api/fleet/${this.definition.endpoint}`;
    const id = this.editing?.["id"];
    const request = id
      ? this.http.put(`${path}/${id}`, this.draft)
      : this.http.post(path, this.draft);
    request.subscribe({
      next: () => { this.saving = false; this.closeForm(); this.load(); },
      error: (error: { error?: { error?: string } }) => {
        this.saving = false;
        this.errorMessage = error.error?.error ?? `Could not save this ${this.definition.singular}.`;
      },
    });
  }

  remove(row: FleetRow): void {
    if (!window.confirm(`Delete this ${this.definition.singular}? This cannot be undone.`)) return;
    this.http.delete(`/api/fleet/${this.definition.endpoint}/${row["id"]}`).subscribe({
      next: () => this.load(),
      error: (error: { error?: { error?: string } }) => { this.errorMessage = error.error?.error ?? "Could not delete this record."; },
    });
  }

  private load(): void {
    const path = this.definition.endpoint === "activity" ? "/api/fleet/activity" : `/api/fleet/${this.definition.endpoint}`;
    this.http.get<FleetRow[]>(path).subscribe({
      next: (rows) => { this.rows = rows; this.apiState = "API connected"; },
      error: (error: { status?: number; error?: { error?: string } }) => {
        this.apiState = error.status === 503 ? "Database update required" : "API offline";
        this.errorMessage = error.error?.error ?? "Could not load these fleet records.";
      },
    });
  }

  private setDefaults(): void {
    const defaults: Record<string, string> = {
      toll_payer: "Customer",
      violation_payer: "Customer",
      maintenance_payer: "Customer",
      other_charge_payer: "Customer",
      posting_status: "Posted",
      verification_status: "Pending",
      approval_status: "Pending",
      case_status: "Open",
      payment_type: "Authority payment",
      mileage_unit: "km",
      distance_unit: "km",
      currency: "USD",
      inspection_result: "",
      decision: "Pending",
    };
    for (const [key, value] of Object.entries(defaults)) if (this.definition.fields.some((field) => field.key === key)) this.draft[key] = value;
    const statusDefaults: Partial<Record<FleetModule, string>> = {
      customers: "Active",
      drivers: "Active",
      "toll-accounts": "Active",
      transponders: "Active",
      "driver-assignments": "Assigned",
      contracts: "Active",
      transactions: "Posted",
      violations: "Open",
      payments: "Pending",
      maintenance: "Scheduled",
      tasks: "Open",
    };
    const status = statusDefaults[this.module];
    if (status && this.definition.fields.some((field) => field.key === "status")) this.draft["status"] = status;
  }

  private formValue(key: string, value: unknown): string | string[] {
    if (key === "covered_vehicle_ids") return this.stringArray(value);
    if (value == null) return "";
    const text = this.asText(value);
    const type = this.definition.fields.find((field) => field.key === key)?.type;
    if (type === "datetime-local" || key.endsWith("_at") || key.endsWith("_start") || key.endsWith("_end")) return formatTimestampInput(value);
    if (type === "date" || key.endsWith("_date")) return formatDateInput(value);
    return text;
  }

  private stringArray(value: unknown): string[] {
    if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
    if (typeof value !== "string" || !value) return [];
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
    } catch {
      return [];
    }
  }

  private changeSummary(value: unknown): string {
    let changes: unknown = value;
    if (typeof value === "string") {
      try { changes = JSON.parse(value); } catch { return value; }
    }
    if (!changes || typeof changes !== "object") return "—";
    const record = changes as Record<string, unknown>;
    if ("record" in record) {
      const recordChange = record["record"] as { after?: unknown } | undefined;
      const after = recordChange?.after;
      return after && typeof after === "object" ? `Added ${Object.keys(after).filter((key) => !["id", "created_at", "updated_at"].includes(key)).join(", ")}` : "Record deleted";
    }
    return Object.entries(record).map(([field, change]) => {
      const pair = change as { before?: unknown; after?: unknown };
      return `${field}: ${this.activityValue(field, pair.before)} → ${this.activityValue(field, pair.after)}`;
    }).join("; ") || "No field changes";
  }

  private activityValue(field: string, value: unknown): string {
    if (value == null || value === "") return "—";
    const type = this.definition.fields.find((item) => item.key === field)?.type;
    if (type === "date" || /^effective_(?:start|end)$/i.test(field)) return formatDateOnly(value);
    if (type === "datetime-local") return formatTimestamp(value);
    if (/(?:date|deadline|expiration)$/i.test(field)) return formatDateOnly(value);
    if (/(?:_at|_start|_end|balance_as_of)$/i.test(field)) return formatTimestamp(value);
    return this.asText(value);
  }

  private asText(value: unknown): string {
    return typeof value === "string" ? value : String(value ?? "");
  }

  private cleanDriverName(value: string): string {
    return value.replace(/\s+\d+$/, "");
  }
}
