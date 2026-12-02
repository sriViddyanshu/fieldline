import { CommonModule } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { ChangeDetectorRef, Component, ElementRef, OnInit, QueryList, ViewChildren, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { GlobalWorkerOptions, getDocument, type PDFDocumentLoadingTask } from "pdfjs-dist";
import { SECTIONS } from "../../navigation";
import { TableScrollComponent } from "../../shared/table-scroll.component";
import { formatDateInput, formatDateOnly, formatTimestamp } from "../../shared/date-display";

GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

interface Summary {
  vehicles: number;
  sites: number;
}

interface ViolationNotice extends Record<string, string | null> {
  id: string;
  Notice_Number: string | null;
  Owner: string | null;
  License_Plate: string | null;
  Vehicle: string | null;
  Notice_date: string | null;
  Notice_Reason: string | null;
  Amount: string | null;
  Feedback: string | null;
  Recommendation: string | null;
  Violation_Type: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  created_at: string | null;
}

interface NoticeCategory {
  violationType: string | null;
  label: string;
  count: number;
}

interface NoticeSummary {
  totalCount: number;
  categories: NoticeCategory[];
}

interface FleetActivity {
  id: string;
  entity_type: string;
  action: string;
  actor_name: string;
  vehicle_name: string | null;
  change_data: Record<string, unknown> | string | null;
  created_at: string;
}

interface ActivityFieldChange {
  key: string;
  label: string;
  before: unknown;
  after: unknown;
}

const ACTIVITY_SYSTEM_FIELDS = new Set(["created_at", "updated_at"]);

type PaymentMethod = "Card" | "Bank transfer" | "Toll account";

interface NoticeField {
  key: string;
  label: string;
  maxLength: number;
  type?: "date";
}

const NOTICE_FIELDS: NoticeField[] = [
  { key: "Notice_Number", label: "Notice number", maxLength: 180 },
  { key: "Owner", label: "Owner", maxLength: 60 },
  { key: "License_Plate", label: "License plate", maxLength: 500 },
  { key: "Vehicle", label: "Vehicle", maxLength: 40 },
  { key: "Notice_date", label: "Notice date", maxLength: 60, type: "date" },
  { key: "Notice_Reason", label: "Notice reason", maxLength: 60 },
  { key: "Amount", label: "Amount", maxLength: 60 },
  { key: "Feedback", label: "Feedback", maxLength: 65535 },
  { key: "Recommendation", label: "Recommendation", maxLength: 180 },
  { key: "Violation_Type", label: "Violation type", maxLength: 180 },
];

const NOTICE_DETAILS = [
  ...NOTICE_FIELDS,
  { key: "created_at", label: "Created at", maxLength: 0 },
];

@Component({
  selector: "fieldline-overview-page",
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TableScrollComponent],
  template: `
    <section class="page">
      <header class="page-head">
        <div><p class="eyebrow">WORKSPACE</p><h1>Overview</h1><p class="lede">{{ description }}</p></div>
        <span class="live-pill"><span class="status-dot"></span>{{ apiState }}</span>
      </header>
      <div class="stat-grid summary-tiles">
        <a class="stat-card" routerLink="/vehicles"><span>Vehicles</span><strong>{{ summary.vehicles }}</strong><small>In the managed fleet</small></a>
        <a class="stat-card" routerLink="/sites"><span>Sites</span><strong>{{ summary.sites }}</strong><small>Operating locations</small></a>
      </div>
      <details class="notice-overview collapsible-section" open>
        <summary class="section-summary notice-section-summary"><span><small class="eyebrow">TOLL OPERATIONS</small><strong id="violation-notices-heading">Toll Violation Notices</strong><small class="lede">Review notice totals by violation type, filter the notice list, and open a record for full details.</small></span><span class="section-toggle-label"></span></summary>
        <button class="primary notice-add-button" type="button" (click)="openForm()">＋ Add notice</button>
        <p *ngIf="noticeError" class="notice error" role="alert">{{ noticeError }}</p>
        <div class="notice-category-grid" aria-label="Violation notice counts by type">
          <button class="notice-category-card" type="button" [class.selected]="!selectedFilter" [attr.aria-pressed]="!selectedFilter" (click)="selectFilter('')">
            <span>All notices</span><strong>{{ noticeSummary.totalCount }}</strong><small>Show every notice</small>
          </button>
          <button *ngFor="let category of noticeSummary.categories" class="notice-category-card" type="button"
            [class.selected]="selectedFilter === categoryFilterValue(category)" [attr.aria-pressed]="selectedFilter === categoryFilterValue(category)"
            (click)="selectFilter(categoryFilterValue(category))">
            <span>{{ category.label }}</span><strong>{{ category.count }}</strong><small>Show details →</small>
          </button>
        </div>

        <details class="panel table-panel notice-table-panel collapsible-panel" open>
          <summary class="section-summary"><strong>Notices ({{ notices.length }})</strong><span class="section-toggle-label"></span></summary>
          <div class="notice-list-head">
            <div><h3>Notices</h3><p>{{ notices.length }} {{ notices.length === 1 ? "notice" : "notices" }} shown</p></div>
            <label class="notice-filter">Filter by violation type
              <select [ngModel]="selectedFilter" (ngModelChange)="selectFilter($event)" aria-label="Filter notices by violation type">
                <option value="">All violation types</option>
                <option *ngFor="let category of noticeSummary.categories" [value]="categoryFilterValue(category)">{{ category.label }}</option>
              </select>
            </label>
          </div>
          <fieldline-table-scroll>
            <table *ngIf="notices.length; else noNotices">
              <thead><tr><th>Notice number</th><th>Owner</th><th>License plate</th><th>Notice reason</th><th>Comments</th><th>Amount</th><th>Actions</th></tr></thead>
              <tbody>
                <ng-container *ngFor="let notice of notices">
                  <tr>
                    <td>{{ displayValue(notice.Notice_Number) }}</td>
                    <td>{{ displayValue(notice.Owner) }}</td>
                    <td>{{ displayValue(notice.License_Plate) }}</td>
                    <td>{{ displayValue(notice.Notice_Reason) }}</td>
                    <td>{{ displayValue(notice.Violation_Type) }}</td>
                    <td>{{ displayValue(notice.Amount) }}</td>
                    <td class="actions-cell">
                      <button *ngIf="requiresPayment(notice)" class="text-button" type="button" (click)="openPayment(notice)">Make payment</button>
                      <button *ngIf="!requiresPayment(notice)" class="text-button" type="button" (click)="openNotification(notice)">Draft notification</button>
                      <button class="text-button" type="button" [attr.aria-expanded]="expandedId === notice.id" (click)="toggleDetails(notice.id)">{{ expandedId === notice.id ? "Hide details" : "Show details" }}</button>
                      <button class="text-button" type="button" (click)="openForm(notice)">Edit</button>
                    </td>
                  </tr>
                  <tr *ngIf="expandedId === notice.id">
                    <td colspan="7" class="notice-detail-cell">
                      <dl class="notice-detail-grid">
                        <div *ngFor="let field of detailFields" [class.wide]="field.key === 'Feedback' || field.key === 'Recommendation'">
                          <dt>{{ field.label }}</dt><dd>{{ displayNoticeField(field.key, notice[field.key]) }}</dd>
                        </div>
                      </dl>
                      <button *ngIf="notice.attachment_name" class="text-button notice-detail-attachment" type="button" (click)="openNoticeAttachment(notice)">View attached notice</button>
                    </td>
                  </tr>
                </ng-container>
              </tbody>
            </table>
            <ng-template #noNotices>
              <div class="empty-state">
                <div class="empty-icon">!</div>
                <h3>{{ selectedFilter ? "No notices in this category" : "No toll violation notices yet" }}</h3>
                <p>{{ selectedFilter ? "Choose another violation type or view all notices." : "Add a notice to start tracking toll violation records." }}</p>
                <button *ngIf="!selectedFilter" class="secondary" type="button" (click)="openForm()">Add notice</button>
              </div>
            </ng-template>
          </fieldline-table-scroll>
        </details>
      </details>

      <div class="modal-backdrop" *ngIf="noticeAttachmentNotice" (click)="closeNoticeAttachment()">
        <section class="modal notice-attachment-modal" role="dialog" aria-modal="true" aria-labelledby="notice-attachment-title" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div><p class="eyebrow">ATTACHED NOTICE</p><h2 id="notice-attachment-title">{{ displayValue(noticeAttachmentNotice.Notice_Number) }}</h2><p class="contract-customer">{{ noticeAttachmentNotice.attachment_name }}</p></div>
            <button type="button" class="icon-button" aria-label="Close notice preview" (click)="closeNoticeAttachment()">×</button>
          </div>
          <p *ngIf="attachmentLoading" class="empty-note" role="status">Loading attachment…</p>
          <p *ngIf="attachmentError" class="notice error" role="alert">{{ attachmentError }}</p>
          <img *ngIf="attachmentImageUrl" class="notice-attachment-image" [src]="attachmentImageUrl" [alt]="'Attached notice ' + displayValue(noticeAttachmentNotice.Notice_Number)">
          <div *ngIf="pdfPageNumbers.length" class="notice-attachment-toolbar" aria-label="PDF zoom controls">
            <button type="button" class="secondary" aria-label="Zoom out" [disabled]="pdfZoom <= 50" (click)="changePdfZoom(-25)">−</button>
            <span>{{ pdfZoom }}%</span>
            <button type="button" class="secondary" aria-label="Zoom in" [disabled]="pdfZoom >= 200" (click)="changePdfZoom(25)">+</button>
            <button type="button" class="text-button" [disabled]="pdfZoom === 100" (click)="pdfZoom = 100">Reset</button>
          </div>
          <div *ngIf="pdfPageNumbers.length" class="notice-attachment-pages">
            <canvas *ngFor="let page of pdfPageNumbers" #pdfPageCanvas [style.width.%]="pdfZoom" [attr.aria-label]="'PDF page ' + page"></canvas>
          </div>
          <div class="modal-actions"><button type="button" class="secondary" (click)="closeNoticeAttachment()">Close</button></div>
        </section>
      </div>

      <details class="panel collapsible-panel" open>
        <summary class="section-summary"><span><strong>Recent activity</strong><small>Latest updates from your operations workspace</small></span><span class="section-toggle-label"></span></summary>
        <p *ngIf="activityError" class="notice error" role="alert">{{ activityError }}</p>
        <p *ngIf="!activityError && activityLoading" class="empty-note">Loading recent activity…</p>
        <ol *ngIf="!activityError && !activityLoading && activities.length" class="recent-activity-list">
          <li *ngFor="let activity of activities.slice(0, 2)">
            <button type="button" class="recent-activity-item" (click)="openActivityDetails(activity)">
              <span class="recent-activity-heading"><strong>{{ activityAction(activity.action) }} {{ activityEntity(activity.entity_type) }}</strong><time>{{ formatActivityTimestamp(activity.created_at) }}</time></span>
              <span class="recent-activity-description">{{ activityChangeSummary(activity) }}<span *ngIf="activity.vehicle_name"> · {{ activity.vehicle_name }}</span></span>
              <small>By {{ activity.actor_name || "Fieldline" }}</small>
            </button>
          </li>
        </ol>
        <button *ngIf="!activityError && !activityLoading && activities.length > 2" class="text-button recent-activity-more" type="button" (click)="openActivityList()">View more</button>
        <p *ngIf="!activityError && !activityLoading && !activities.length" class="empty-note">No activity has been recorded yet.</p>
      </details>

      <div class="modal-backdrop" *ngIf="activityDialogOpen" (click)="activityDialogOpen = false">
        <section class="modal activity-modal" role="dialog" aria-modal="true" [attr.aria-label]="selectedActivity ? 'Activity details' : 'All recent activity'" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div><p class="eyebrow">WORKSPACE HISTORY</p><h2>{{ selectedActivity ? "Activity details" : "Recent activity" }}</h2></div>
            <button type="button" class="icon-button" aria-label="Close activity dialog" (click)="activityDialogOpen = false">×</button>
          </div>
          <ng-container *ngIf="selectedActivity as activity; else allActivity">
            <button *ngIf="activities.length > 2" type="button" class="text-button activity-back" (click)="selectedActivity = null">← Back to all activity</button>
            <dl class="activity-detail-list">
              <div><dt>Action</dt><dd>{{ activityAction(activity.action) }} {{ activityEntity(activity.entity_type) }}</dd></div>
              <div><dt>Date and time</dt><dd>{{ formatActivityTimestamp(activity.created_at) }}</dd></div>
              <div><dt>Changed by</dt><dd>{{ activity.actor_name || "Fieldline" }}</dd></div>
              <div *ngIf="activity.vehicle_name"><dt>Vehicle</dt><dd>{{ activity.vehicle_name }}</dd></div>
            </dl>
            <h3 class="activity-change-title">{{ activity.action === "update" ? "Changed fields" : "Details" }}</h3>
            <dl *ngIf="activity.action === 'update' && selectedActivityChanges.length; else noActivityChanges" class="activity-changes">
              <div *ngFor="let change of selectedActivityChanges">
                <dt>{{ change.label }}</dt>
                <dd><span>{{ activityValue(change.key, change.before) }}</span><span class="activity-change-arrow" aria-hidden="true">→</span><strong>{{ activityValue(change.key, change.after) }}</strong></dd>
              </div>
            </dl>
            <ng-template #noActivityChanges><p class="empty-note">{{ activity.action === "update" ? "No user-editable fields changed." : activity.action === "create" ? "A new record was added." : "The record was removed." }}</p></ng-template>
          </ng-container>
          <ng-template #allActivity>
            <ol class="recent-activity-list activity-modal-list">
              <li *ngFor="let activity of activities">
                <button type="button" class="recent-activity-item" (click)="openActivityDetails(activity)">
                  <span class="recent-activity-heading"><strong>{{ activityAction(activity.action) }} {{ activityEntity(activity.entity_type) }}</strong><time>{{ formatActivityTimestamp(activity.created_at) }}</time></span>
                  <span class="recent-activity-description">{{ activityChangeSummary(activity) }}<span *ngIf="activity.vehicle_name"> · {{ activity.vehicle_name }}</span></span>
                  <small>By {{ activity.actor_name || "Fieldline" }}</small>
                </button>
              </li>
            </ol>
          </ng-template>
          <div class="modal-actions"><button type="button" class="secondary" (click)="activityDialogOpen = false">Close</button></div>
        </section>
      </div>

      <div class="modal-backdrop" *ngIf="formOpen" (click)="closeForm()">
        <form class="modal notice-form" (ngSubmit)="saveNotice()" (click)="$event.stopPropagation()">
          <div class="modal-head"><div><p class="eyebrow">{{ editing ? "UPDATE NOTICE" : "NEW NOTICE" }}</p><h2>{{ editing ? "Edit toll violation notice" : "Add toll violation notice" }}</h2></div><button type="button" class="icon-button" aria-label="Close dialog" (click)="closeForm()">×</button></div>
          <div class="fleet-form-grid">
            <label *ngFor="let field of fields">{{ field.label }}
              <textarea *ngIf="field.key === 'Feedback'; else textField" [(ngModel)]="draft[field.key]" [name]="field.key" rows="3" [attr.maxlength]="field.maxLength"></textarea>
              <ng-template #textField><input [type]="field.type ?? 'text'" [(ngModel)]="draft[field.key]" [name]="field.key" [attr.maxlength]="field.maxLength"></ng-template>
            </label>
          </div>
          <p *ngIf="formError" class="notice error" role="alert">{{ formError }}</p>
          <div class="modal-actions"><button type="button" class="secondary" (click)="closeForm()">Cancel</button><button type="submit" class="primary" [disabled]="saving">{{ saving ? "Saving…" : "Save notice" }}</button></div>
        </form>
      </div>

      <div class="modal-backdrop" *ngIf="paymentNotice" (click)="closePayment()">
        <section class="modal action-modal" role="dialog" aria-modal="true" aria-labelledby="payment-title" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div><p class="eyebrow">DEMO PAYMENT</p><h2 id="payment-title">{{ paymentComplete ? "Payment confirmation" : "Pay toll notice" }}</h2></div>
            <button type="button" class="icon-button" aria-label="Close dialog" (click)="closePayment()">×</button>
          </div>
          <ng-container *ngIf="!paymentComplete; else paymentConfirmation">
            <dl class="action-summary">
              <div><dt>Notice</dt><dd>{{ displayValue(paymentNotice.Notice_Number) }}</dd></div>
              <div><dt>Owner</dt><dd>{{ displayValue(paymentNotice.Owner) }}</dd></div>
              <div><dt>Amount due</dt><dd class="action-amount">{{ paymentAmount(paymentNotice) }}</dd></div>
            </dl>
            <label class="action-field">Payment method
              <select [(ngModel)]="paymentMethod" (ngModelChange)="onPaymentMethodChange($event)" name="paymentMethod" required>
                <option value="">Choose a method</option>
                <option value="Card">Card</option>
                <option value="Bank transfer">Bank transfer</option>
                <option value="Toll account">Toll account</option>
              </select>
            </label>
            <div *ngIf="paymentMethod === 'Card'" class="demo-card-fields" aria-label="Sample card details preview">
              <label class="action-field">Card number
                <input type="text" placeholder="XXXX XXXX XXXX XXXX" readonly aria-label="Card number placeholder">
              </label>
              <div class="demo-card-secondary">
                <label class="action-field">Expiry date
                  <input type="text" placeholder="MM/YY" readonly aria-label="Expiry date placeholder">
                </label>
                <label class="action-field">CVV
                  <input type="text" placeholder="XXX" readonly aria-label="CVV placeholder">
                </label>
              </div>
              <p class="action-demo-note">Sample values for display only. Do not enter real card details; this demo does not process payments.</p>
            </div>
            <label *ngIf="paymentMethod === 'Bank transfer'" class="action-field">Transfer reference
              <input type="text" [(ngModel)]="paymentReference" name="transferReference" placeholder="Enter transfer reference" autocomplete="off" required>
            </label>
            <label *ngIf="paymentMethod === 'Toll account'" class="action-field">Toll account reference
              <input type="text" [(ngModel)]="paymentReference" name="tollAccountReference" placeholder="Enter toll account reference" autocomplete="off" required>
            </label>
            <div class="modal-actions"><button type="button" class="secondary" (click)="closePayment()">Cancel</button><button type="button" class="primary" [disabled]="!canSubmitPayment" (click)="submitDemoPayment()">Pay Now</button></div>
          </ng-container>
          <ng-template #paymentConfirmation>
            <p class="action-result" role="status">Demo payment confirmed for {{ paymentAmount(paymentNotice) }} by {{ paymentMethod }} ({{ paymentReference }}). No real payment was made.</p>
            <div class="modal-actions"><button type="button" class="primary" (click)="closePayment()">Return to Overview</button></div>
          </ng-template>
        </section>
      </div>

      <div class="modal-backdrop" *ngIf="notificationNotice" (click)="closeNotification()">
        <section class="modal action-modal notification-modal" role="dialog" aria-modal="true" aria-labelledby="notification-title" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <div><p class="eyebrow">CASE NOTIFICATION</p><h2 id="notification-title">Email draft</h2></div>
            <button type="button" class="icon-button" aria-label="Close dialog" (click)="closeNotification()">×</button>
          </div>
          <p class="action-demo-note">Review and edit this case-specific draft. Fieldline will not send it.</p>
          <label class="action-field">To
            <input type="email" [(ngModel)]="notificationTo" name="notificationTo" placeholder="Enter recipient email">
          </label>
          <label class="action-field">Subject
            <input type="text" [(ngModel)]="notificationSubject" name="notificationSubject">
          </label>
          <label class="action-field">Message
            <textarea [(ngModel)]="notificationBody" name="notificationBody" rows="9"></textarea>
          </label>
          <div class="modal-actions">
            <button type="button" class="secondary" (click)="closeNotification()">Close</button>
            <a class="primary action-email-link" [class.action-email-link--disabled]="!notificationTo.trim()" [attr.aria-disabled]="!notificationTo.trim()" [href]="notificationTo.trim() ? emailDraftHref() : null">Open email draft</a>
          </div>
        </section>
      </div>
    </section>
  `,
})
export class OverviewComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly changeDetector = inject(ChangeDetectorRef);
  @ViewChildren("pdfPageCanvas") private pdfPageCanvases!: QueryList<ElementRef<HTMLCanvasElement>>;
  readonly description = SECTIONS[0].description;
  readonly fields = NOTICE_FIELDS;
  readonly detailFields = NOTICE_DETAILS;
  summary: Summary = { vehicles: 0, sites: 0 };
  noticeSummary: NoticeSummary = { totalCount: 0, categories: [] };
  notices: ViolationNotice[] = [];
  selectedFilter = "";
  expandedId = "";
  apiState = "Checking API";
  noticeError = "";
  formError = "";
  formOpen = false;
  saving = false;
  editing: ViolationNotice | null = null;
  draft: Record<string, string> = {};
  paymentNotice: ViolationNotice | null = null;
  paymentMethod: PaymentMethod | "" = "";
  paymentReference = "";
  paymentComplete = false;
  notificationNotice: ViolationNotice | null = null;
  notificationTo = "";
  notificationSubject = "";
  notificationBody = "";
  noticeAttachmentNotice: ViolationNotice | null = null;
  attachmentImageUrl: string | null = null;
  attachmentLoading = false;
  attachmentError = "";
  pdfZoom = 100;
  pdfPageNumbers: number[] = [];
  private pdfLoadingTask: PDFDocumentLoadingTask | null = null;
  private attachmentRequestId = 0;
  activities: FleetActivity[] = [];
  activityLoading = true;
  activityError = "";
  activityDialogOpen = false;
  selectedActivity: FleetActivity | null = null;
  selectedActivityChanges: ActivityFieldChange[] = [];

  ngOnInit(): void {
    this.http.get<Summary>("/api/summary").subscribe({
      next: (summary) => { this.summary = summary; this.apiState = "API connected"; },
      error: () => { this.apiState = "API offline"; },
    });
    this.loadNoticeSummary();
    this.loadNotices();
    this.loadActivity();
  }

  activityAction(action: string): string {
    const labels: Record<string, string> = { create: "Created", update: "Updated", delete: "Deleted" };
    return labels[action] ?? action;
  }

  activityEntity(entityType: string): string {
    return entityType.replace(/^fleet_/, "").replace(/_/g, " ");
  }

  activityChangeSummary(activity: FleetActivity): string {
    if (activity.action !== "update") {
      const descriptions: Record<string, string> = { create: "A record was created.", delete: "A record was deleted." };
      return descriptions[activity.action] ?? "A record was changed.";
    }
    if (!activity.change_data) return "Record updated.";
    const fields = this.activityChanges(activity).map((change) => change.key);
    if (!fields.length) return "Record updated.";
    const labels = fields.slice(0, 4).map((field) => this.activityFieldLabel(field));
    return `Changed ${labels.join(", ")}${fields.length > labels.length ? " and more" : ""}.`;
  }

  openActivityList(): void {
    this.selectedActivity = null;
    this.selectedActivityChanges = [];
    this.activityDialogOpen = true;
  }

  openActivityDetails(activity: FleetActivity): void {
    this.selectedActivity = activity;
    this.selectedActivityChanges = this.activityChanges(activity);
    this.activityDialogOpen = true;
  }

  activityChanges(activity: FleetActivity): ActivityFieldChange[] {
    if (!activity.change_data) return [];
    const changes: unknown = typeof activity.change_data === "string"
      ? JSON.parse(activity.change_data)
      : activity.change_data;
    if (!changes || typeof changes !== "object" || Array.isArray(changes)) return [];
    return Object.entries(changes as Record<string, unknown>)
      .filter(([key, value]) => {
        if (ACTIVITY_SYSTEM_FIELDS.has(key) || !value || typeof value !== "object" || Array.isArray(value)) return false;
        const change = value as Record<string, unknown>;
        return Object.hasOwn(change, "before")
          && Object.hasOwn(change, "after")
          && JSON.stringify(change["before"] ?? null) !== JSON.stringify(change["after"] ?? null);
      })
      .map(([key, value]) => {
        const change = value as Record<string, unknown>;
        return { key, label: this.activityFieldLabel(key), before: change["before"], after: change["after"] };
      });
  }

  activityFieldLabel(field: string): string {
    return field.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  activityValue(field: string, value: unknown): string {
    if (value === null || value === undefined || value === "") return "Not set";
    if (typeof value !== "string") return typeof value === "object" ? JSON.stringify(value) : String(value);
    if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
    if (/^effective_(?:start|end)$/i.test(field)) return formatDateOnly(value);
    if (/(?:_at|_start|_end|created_at|updated_at)$/i.test(field)) return formatTimestamp(value);
    if (/(?:date|deadline|expiration)$/i.test(field)) return formatDateOnly(value);
    return value;
  }

  formatActivityTimestamp(value: string): string {
    return formatTimestamp(value);
  }

  displayNoticeField(key: string, value: unknown): string {
    if (key === "Notice_date") return formatDateOnly(value);
    if (key === "created_at") return formatTimestamp(value);
    return this.displayValue(value);
  }

  displayValue(value: unknown): string {
    if (value === null || value === undefined || value === "") return "—";
    return String(value);
  }

  requiresPayment(notice: ViolationNotice): boolean {
    const category = (notice.Violation_Type ?? "").toLowerCase();
    if (/already paid|payment already done|paid in full|settled/.test(category)) return false;
    const caseDetails = [
      notice.Violation_Type,
      notice.Notice_Reason,
      notice.Recommendation,
    ].filter(Boolean).join(" ").toLowerCase();
    return /unpaid|payment posting pending|payment review|payment pending|payment due|payment required|pay(?:ment)? required/.test(caseDetails);
  }

  openNoticeAttachment(notice: ViolationNotice): void {
    this.releaseNoticeAttachment();
    this.noticeAttachmentNotice = notice;
    this.pdfZoom = 100;
    this.attachmentLoading = true;
    const requestId = this.attachmentRequestId;
    this.http.get(`/api/violation-notices/${encodeURIComponent(notice.id)}/attachment`, { responseType: "arraybuffer" }).subscribe({
      next: (data) => {
        if (requestId !== this.attachmentRequestId) return;
        if (notice.attachment_type === "application/pdf") {
          void this.renderNoticePdf(data, requestId);
        } else if (notice.attachment_type === "image/jpeg" || notice.attachment_type === "image/png") {
          this.attachmentImageUrl = URL.createObjectURL(new Blob([data], { type: notice.attachment_type }));
          this.attachmentLoading = false;
        } else {
          this.attachmentError = "This attachment type cannot be previewed.";
          this.attachmentLoading = false;
        }
      },
      error: () => {
        if (requestId !== this.attachmentRequestId) return;
        this.attachmentError = "Could not load this notice attachment.";
        this.attachmentLoading = false;
      },
    });
  }

  closeNoticeAttachment(): void {
    this.noticeAttachmentNotice = null;
    this.releaseNoticeAttachment();
  }

  changePdfZoom(amount: number): void {
    this.pdfZoom = Math.min(200, Math.max(50, this.pdfZoom + amount));
  }

  private async renderNoticePdf(data: ArrayBuffer, requestId: number): Promise<void> {
    try {
      const loadingTask = getDocument({ data: new Uint8Array(data) });
      this.pdfLoadingTask = loadingTask;
      const document = await loadingTask.promise;
      if (requestId !== this.attachmentRequestId) {
        await loadingTask.destroy();
        return;
      }
      this.pdfPageNumbers = Array.from({ length: document.numPages }, (_, index) => index + 1);
      this.changeDetector.detectChanges();
      const canvases = this.pdfPageCanvases.toArray();
      for (const [index, canvasRef] of canvases.entries()) {
        if (requestId !== this.attachmentRequestId) return;
        const page = await document.getPage(index + 1);
        const initialViewport = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(1.5, 960 / initialViewport.width) });
        const canvas = canvasRef.nativeElement;
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Unable to create the PDF canvas context.");
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        context.scale(outputScale, outputScale);
        await page.render({ canvas, canvasContext: context, viewport }).promise;
      }
      if (requestId === this.attachmentRequestId) this.attachmentLoading = false;
    } catch (error) {
      if (requestId !== this.attachmentRequestId) return;
      this.attachmentError = error instanceof Error ? `Could not render this PDF: ${error.message}` : "Could not render this PDF.";
      this.attachmentLoading = false;
    }
  }

  private releaseNoticeAttachment(): void {
    this.attachmentRequestId += 1;
    if (this.attachmentImageUrl) URL.revokeObjectURL(this.attachmentImageUrl);
    this.attachmentImageUrl = null;
    this.attachmentLoading = false;
    this.attachmentError = "";
    this.pdfPageNumbers = [];
    if (this.pdfLoadingTask) {
      void this.pdfLoadingTask.destroy().catch((error: unknown) => {
        console.error("Could not release the PDF preview.", error);
      });
      this.pdfLoadingTask = null;
    }
  }

  paymentAmount(notice: ViolationNotice): string {
    const amount = Number(notice.Amount);
    return Number.isFinite(amount) ? amount.toLocaleString(undefined, { style: "currency", currency: "USD" }) : this.displayValue(notice.Amount);
  }

  openPayment(notice: ViolationNotice): void {
    this.paymentNotice = notice;
    this.paymentMethod = "";
    this.paymentReference = "";
    this.paymentComplete = false;
  }

  get canSubmitPayment(): boolean {
    return this.paymentMethod === "Card"
      || Boolean(this.paymentMethod && this.paymentReference.trim());
  }

  onPaymentMethodChange(method: PaymentMethod | ""): void {
    this.paymentMethod = method;
    this.paymentReference = "";
  }

  submitDemoPayment(): void {
    if (!this.paymentNotice || !this.canSubmitPayment) return;
    this.paymentComplete = true;
  }

  closePayment(): void {
    this.paymentNotice = null;
    this.paymentMethod = "";
    this.paymentReference = "";
    this.paymentComplete = false;
  }

  openNotification(notice: ViolationNotice): void {
    this.notificationNotice = notice;
    this.notificationTo = "";
    this.notificationSubject = this.notificationEmailSubject(notice);
    this.notificationBody = this.notificationEmailBody(notice);
  }

  closeNotification(): void {
    this.notificationNotice = null;
    this.notificationTo = "";
    this.notificationSubject = "";
    this.notificationBody = "";
  }

  emailDraftHref(): string {
    const params = new URLSearchParams({
      subject: this.notificationSubject,
      body: this.notificationBody,
    });
    return `mailto:${encodeURIComponent(this.notificationTo.trim())}?${params.toString()}`;
  }

  categoryFilterValue(category: NoticeCategory): string {
    return category.violationType === null ? "unclassified" : `type:${category.violationType}`;
  }

  selectFilter(value: string): void {
    this.selectedFilter = value;
    this.expandedId = "";
    this.loadNotices();
  }

  toggleDetails(id: string): void {
    this.expandedId = this.expandedId === id ? "" : id;
  }

  openForm(notice: ViolationNotice | null = null): void {
    this.editing = notice;
    this.draft = Object.fromEntries(this.fields.map((field) => [
      field.key,
      notice ? (field.type === "date" ? formatDateInput(notice[field.key]) : notice[field.key] ?? "") : "",
    ]));
    this.formError = "";
    this.formOpen = true;
  }

  closeForm(): void {
    this.formOpen = false;
    this.formError = "";
  }

  saveNotice(): void {
    this.saving = true;
    this.formError = "";
    const request = this.editing
      ? this.http.put(`/api/violation-notices/${encodeURIComponent(this.editing.id)}`, this.draft)
      : this.http.post("/api/violation-notices", this.draft);
    request.subscribe({
      next: () => {
        this.saving = false;
        this.closeForm();
        this.loadNoticeSummary();
        this.loadNotices();
      },
      error: (error: { error?: { error?: string } }) => {
        this.saving = false;
        this.formError = error.error?.error ?? "Could not save this notice.";
      },
    });
  }

  private notificationEmailSubject(notice: ViolationNotice): string {
    const caseType = notice.Violation_Type || notice.Notice_Reason || "toll notice";
    return `Follow-up required: ${caseType} — ${this.displayValue(notice.Notice_Number)}`;
  }

  private notificationEmailBody(notice: ViolationNotice): string {
    const owner = notice.Owner || "Customer";
    const plate = notice.License_Plate ? `License plate: ${notice.License_Plate}\n` : "";
    const amount = notice.Amount ? `Amount: ${this.paymentAmount(notice)}\n` : "";
    const reason = notice.Notice_Reason ? `Notice reason: ${notice.Notice_Reason}\n` : "";
    const caseType = (notice.Violation_Type || "").toLowerCase();
    let request = "Please review this notice and reply with the relevant information or supporting documents.";

    if (/vehicle sold|sold/.test(caseType)) {
      request = "Our records indicate this vehicle may have been sold. Please confirm the sale or transfer date and share any supporting documentation so we can review responsibility for this notice.";
    } else if (/already paid|payment already done/.test(caseType)) {
      request = "Please share the payment date or confirmation/reference so we can reconcile the notice with the payment record.";
    } else if (/registered.owner|owner match/.test((notice.Notice_Reason || "").toLowerCase())) {
      request = "Please confirm who owned or operated the vehicle on the notice date and provide any relevant supporting documentation.";
    }

    return `Hello ${owner},\n\nWe need your help reviewing toll notice ${this.displayValue(notice.Notice_Number)}.\n\n${plate}${reason}${amount}\n${request}\n\nThank you,\nFleet Operations`;
  }

  private loadNoticeSummary(): void {
    this.http.get<NoticeSummary>("/api/violation-notices/summary").subscribe({
      next: (summary) => {
        this.noticeSummary = summary;
        this.apiState = "API connected";
      },
      error: (error: { error?: { error?: string } }) => {
        this.noticeError = error.error?.error ?? "Could not load toll violation notice counts.";
        this.apiState = "API offline";
      },
    });
  }

  private loadActivity(): void {
    this.activityLoading = true;
    this.activityError = "";
    this.http.get<FleetActivity[]>("/api/fleet/activity").subscribe({
      next: (activities) => {
        this.activities = activities;
        this.activityLoading = false;
      },
      error: (error: { error?: { error?: string } }) => {
        this.activities = [];
        this.activityLoading = false;
        this.activityError = error.error?.error ?? "Could not load recent activity.";
      },
    });
  }

  private loadNotices(): void {
    this.noticeError = "";
    this.expandedId = "";
    const params = this.selectedFilter === "unclassified"
      ? "?unclassified=true"
      : this.selectedFilter.startsWith("type:")
        ? `?violationType=${encodeURIComponent(this.selectedFilter.slice(5))}`
        : "";
    this.http.get<ViolationNotice[]>(`/api/violation-notices${params}`).subscribe({
      next: (notices) => { this.notices = notices; },
      error: (error: { error?: { error?: string } }) => {
        this.noticeError = error.error?.error ?? "Could not load toll violation notices.";
        this.notices = [];
      },
    });
  }
}
